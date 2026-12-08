const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

const ROLES_CAISSE = requireRole("caissier", "admin");
const ADMIN_SEUL = requireRole("admin");

// Liste des clients avec statistiques (réservations, voyages, montant dépensé).
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const q = texte(req.query.q);
  const params = [];
  let where = "";
  if (q) {
    params.push("%" + q + "%");
    where = " WHERE (c.nom ILIKE $1 OR c.telephone ILIKE $1 OR c.numero_cin ILIKE $1)";
  }
  const r = await pool.query(
    `SELECT c.id, c.nom, c.telephone, c.numero_cin, c.email, c.type_client,
       TO_CHAR(c.date_naissance,'YYYY-MM-DD') AS date_naissance, c.notes, c.created_at,
       (SELECT COUNT(*)::int FROM reservations r WHERE r.client_id=c.id) AS nb_reservations,
       (SELECT COUNT(*)::int FROM passagers p WHERE p.client_id=c.id) AS nb_voyages,
       (SELECT COALESCE(SUM(p.montant),0)::float8 FROM passagers p WHERE p.client_id=c.id) AS total_depense
     FROM clients c${where}
     ORDER BY c.nom, c.id DESC`,
    params
  );
  res.json(r.rows);
}));

// Retrouve un client à partir de son numéro de téléphone (auto-complétion).
router.get("/by-tel/:tel", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const tel = String(req.params.tel || "").trim();
  if (!tel) return res.json(null);
  const r = await pool.query(
    "SELECT id, nom, telephone, numero_cin, email, type_client FROM clients WHERE TRIM(telephone)=TRIM($1) ORDER BY id DESC LIMIT 1",
    [tel]
  );
  res.json(r.rows[0] || null);
}));

// Dossier complet d'un client : fiche + ses réservations + ses voyages.
router.get("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const client = (await pool.query(
    "SELECT id, nom, telephone, numero_cin, email, type_client, TO_CHAR(date_naissance,'YYYY-MM-DD') AS date_naissance, notes, created_at FROM clients WHERE id=$1",
    [id]
  )).rows[0];
  if (!client) throw new HttpError(404, "Client introuvable.");

  const [reservations, voyages] = await Promise.all([
    pool.query(
      `SELECT r.id, r.reference, r.client_id, r.nom_client, r.telephone, r.numero_cin,
         TO_CHAR(r.date_voyage,'YYYY-MM-DD') AS date_voyage, r.heure_depart, r.depart_id,
         r.gare_depart_id, r.gare_arrivee_id, r.zone_id, r.tarif_id, r.billet,
         r.nombre_places, r.prix_unitaire::float8 AS prix_unitaire, r.montant_total::float8 AS montant_total,
         r.acompte::float8 AS acompte, r.mode_paiement, r.reference_paiement, r.paiement_verifie,
         r.statut, r.source, r.date_expiration, r.passager_id, r.agent_id, r.notes, r.created_at,
         gd.nom AS gare_depart_nom, gd.code AS gare_depart_code,
         ga.nom AS gare_arrivee_nom, ga.code AS gare_arrivee_code,
         z.numero AS zone_numero, t.categorie AS tarif_categorie,
         COALESCE(u.nom, u.username) AS agent_nom
       FROM reservations r
       LEFT JOIN gares gd ON r.gare_depart_id=gd.id
       LEFT JOIN gares ga ON r.gare_arrivee_id=ga.id
       LEFT JOIN zones z ON r.zone_id=z.id
       LEFT JOIN tarifs t ON r.tarif_id=t.id
       LEFT JOIN users u ON r.agent_id=u.id
       WHERE r.client_id=$1
       ORDER BY r.date_voyage DESC, r.id DESC`,
      [id]
    ),
    pool.query(
      `SELECT p.id, TO_CHAR(p.date,'YYYY-MM-DD') AS date, p.heure, p.billet, p.nombre, p.montant,
         gd.nom AS gare_depart_nom, ga.nom AS gare_arrivee_nom, t.categorie AS tarif_categorie
       FROM passagers p
       LEFT JOIN gares gd ON p.gare_depart_id=gd.id
       LEFT JOIN gares ga ON p.gare_arrivee_id=ga.id
       LEFT JOIN tarifs t ON p.tarif_id=t.id
       WHERE p.client_id=$1
       ORDER BY p.date DESC, p.id DESC`,
      [id]
    ),
  ]);

  res.json({ client, reservations: reservations.rows, voyages: voyages.rows });
}));

function lireClient(body) {
  const nom = texte(body.nom);
  if (!nom) throw new HttpError(400, "Le nom du client est obligatoire.");
  const type = body.type_client === "non_resident" ? "non_resident" : "resident";
  const dateNaiss = body.date_naissance ? String(body.date_naissance).slice(0, 10) : null;
  return [
    nom,
    texte(body.telephone),
    texte(body.numero_cin),
    texte(body.email),
    type,
    dateNaiss,
    texte(body.notes),
  ];
}

router.post("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const vals = lireClient(req.body);
  const r = await pool.query(
    "INSERT INTO clients (nom, telephone, numero_cin, email, type_client, date_naissance, notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
    vals
  );
  res.json({ ...r.rows[0], message: "Client ajouté" });
}));

router.put("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const vals = lireClient(req.body);
  const r = await pool.query(
    "UPDATE clients SET nom=$1, telephone=$2, numero_cin=$3, email=$4, type_client=$5, date_naissance=$6, notes=$7 WHERE id=$8 RETURNING *",
    [...vals, id]
  );
  if (!r.rows.length) throw new HttpError(404, "Client introuvable.");
  res.json({ ...r.rows[0], message: "Client modifié" });
}));

router.delete("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const n = Number((await pool.query(
    "SELECT ((SELECT COUNT(*) FROM reservations WHERE client_id=$1) + (SELECT COUNT(*) FROM passagers WHERE client_id=$1))::int AS n",
    [id]
  )).rows[0]?.n || 0);
  if (n > 0) {
    throw new HttpError(409, `Ce client possède ${n} réservation(s) ou voyage(s) : il ne peut pas être supprimé pour préserver l'historique.`);
  }
  await pool.query("DELETE FROM clients WHERE id=$1", [id]);
  res.json({ ok: true, message: "Client supprimé" });
}));

module.exports = router;