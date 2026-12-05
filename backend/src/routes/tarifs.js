const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const { tableDefauts } = require("../utils/prixDefaut");
const router = express.Router();

// Billets voyageurs, tarifs et zones : réservés au caissier et à l'admin.
const ROLES_CAISSE = requireRole("caissier", "admin");
// Ajout, modification et suppression : admin seulement (le caissier lit les valeurs pour la saisie).
const ADMIN_SEUL = requireRole("admin");

// Prix par défaut { catégorie: { zone: prix } }, utilisés quand Paramètres n'a pas de prix.
router.get("/defaut", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  res.json(tableDefauts());
}));

// Un tarif = le prix unitaire d'une catégorie pour une zone de trajet.
// zone_id vide = prix "Global", utilisé quand la catégorie n'a pas de prix propre à la zone.
// ?actif=1 : uniquement les tarifs proposés à la vente.
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT t.*, z.numero AS zone_numero
     FROM tarifs t LEFT JOIN zones z ON t.zone_id=z.id
     ${req.query.actif ? "WHERE t.actif" : ""}
     ORDER BY t.id`
  );
  res.json(r.rows);
}));

async function lireTarif(body, saufId, verifierDoublon = true) {
  const categorie = texte(body.categorie);
  const zoneId = toInt(body.zone_id);
  const montant = body.montant === "" || body.montant == null ? 0 : Number(body.montant);
  if (!categorie) throw new HttpError(400, "La catégorie est obligatoire.");
  if (!Number.isFinite(montant) || montant < 0) throw new HttpError(400, "Le montant doit être un nombre positif.");
  // Un seul prix par catégorie et par zone, sinon le prix appliqué à la vente serait ambigu.
  const dup = verifierDoublon
    ? await pool.query(
        "SELECT id FROM tarifs WHERE LOWER(categorie)=LOWER($1) AND COALESCE(zone_id,0)=$2 AND id <> $3",
        [categorie, zoneId || 0, saufId || 0]
      )
    : { rows: [] };
  if (dup.rows.length) {
    throw new HttpError(409, `Un tarif « ${categorie} » existe déjà pour ${zoneId ? "cette zone" : "toutes les zones (Global)"} : modifiez-le au lieu d'en créer un autre.`);
  }
  const actif = body.actif === undefined ? true : Boolean(body.actif);
  return [categorie, texte(body.description), montant, zoneId, actif];
}

router.post("/", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const r = await pool.query("INSERT INTO tarifs (categorie,description,montant,zone_id,actif) VALUES ($1,$2,$3,$4,$5) RETURNING *", await lireTarif(req.body));
  res.json(r.rows[0]);
}));

// Mise à jour partielle : les champs absents de la requête gardent leur valeur.
router.put("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM tarifs WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Tarif introuvable.");
  const data = { ...cur, ...req.body };
  // Le doublon n'est recherché que si la catégorie ou la zone change.
  const cleChange =
    String(data.categorie || "").trim().toLowerCase() !== cur.categorie.toLowerCase() ||
    (toInt(data.zone_id) || 0) !== (cur.zone_id || 0);
  const valeurs = await lireTarif(data, id, cleChange);
  const r = await pool.query("UPDATE tarifs SET categorie=$1,description=$2,montant=$3,zone_id=$4,actif=$5 WHERE id=$6 RETURNING *", [...valeurs, id]);
  res.json(r.rows[0]);
}));

router.delete("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const n = (await pool.query("SELECT COUNT(*)::int AS n FROM passagers WHERE tarif_id=$1", [id])).rows[0].n;
  if (n > 0) {
    throw new HttpError(409, `Ce tarif figure dans ${n} enregistrement(s) : désactivez-le plutôt que de le supprimer, pour garder l'historique.`);
  }
  await pool.query("DELETE FROM tarifs WHERE id=$1", [id]);
  res.json({ ok: true });
}));

module.exports = router;
