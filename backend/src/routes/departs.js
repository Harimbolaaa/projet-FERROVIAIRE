const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const { calculerDisponibilite, lireConfigVoyageurs } = require("../utils/reservationService");
const router = express.Router();

const ROLES_CAISSE = requireRole("caissier", "admin");
const ADMIN_SEUL = requireRole("admin");
const STATUTS = ["ouvert", "complet", "annule", "parti"];

// Paramètres par défaut (capacités 1ère/2ème classe, délai d'expiration et numéros Mobile Money).
router.get("/config", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  res.json(await lireConfigVoyageurs(pool));
}));

function validerNumeroOperateur(val, label) {
  const s = texte(val);
  if (!s || s.length < 6 || s.length > 30 || !/^[0-9+\s.-]+$/.test(s)) {
    throw new HttpError(400, `Numéro ${label} invalide.`);
  }
  return s;
}

router.put("/config", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const actuel = await lireConfigVoyageurs(pool);
  const cap1 = toInt(req.body.capacite_1ere_defaut ?? actuel.capacite_1ere_defaut);
  const cap2 = toInt(req.body.capacite_2eme_defaut ?? actuel.capacite_2eme_defaut);
  const delai = toInt(req.body.delai_expiration_heures ?? actuel.delai_expiration_heures);
  if (!cap1 || cap1 < 1) throw new HttpError(400, "Capacité 1ère classe invalide.");
  if (!cap2 || cap2 < 1) throw new HttpError(400, "Capacité 2ème classe invalide.");
  if (!delai || delai < 1) throw new HttpError(400, "Délai d'expiration invalide.");

  const numMvola = validerNumeroOperateur(req.body.numero_mvola ?? actuel.numero_mvola, "MVola");
  const numOrange = validerNumeroOperateur(req.body.numero_orange_money ?? actuel.numero_orange_money, "Orange Money");
  const numAirtel = validerNumeroOperateur(req.body.numero_airtel_money ?? actuel.numero_airtel_money, "Airtel Money");

  for (const [cle, val] of [
    ["capacite_1ere_defaut", String(cap1)],
    ["capacite_2eme_defaut", String(cap2)],
    ["delai_expiration_heures", String(delai)],
    ["numero_mvola", numMvola],
    ["numero_orange_money", numOrange],
    ["numero_airtel_money", numAirtel],
  ]) {
    await pool.query(
      "INSERT INTO parametres_voyageurs (cle, valeur) VALUES ($1,$2) ON CONFLICT (cle) DO UPDATE SET valeur=EXCLUDED.valeur",
      [cle, val]
    );
  }
  res.json({
    capacite_1ere_defaut: cap1,
    capacite_2eme_defaut: cap2,
    delai_expiration_heures: delai,
    numero_mvola: numMvola,
    numero_orange_money: numOrange,
    numero_airtel_money: numAirtel,
    message: "Configuration Mobile Money et places enregistrée",
  });
}));

// Disponibilité en temps réel pour une date et une catégorie/tarif.
router.get("/disponibilite", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const date = String(req.query.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "Date invalide.");
  const dispo = await calculerDisponibilite(pool, date, req.query.tarif_id || "1ere", req.query.exclude_id);
  res.json(dispo);
}));

// Liste des départs configurés, enrichis avec le remplissage en temps réel.
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const params = [];
  const cond = [];
  if (req.query.from) { params.push(req.query.from); cond.push(`date >= $${params.length}`); }
  if (req.query.to) { params.push(req.query.to); cond.push(`date <= $${params.length}`); }
  if (req.query.date) { params.push(req.query.date); cond.push(`TO_CHAR(date,'YYYY-MM-DD')=$${params.length}`); }
  const where = cond.length ? " WHERE " + cond.join(" AND ") : "";
  const rows = (await pool.query(
    `SELECT id, TO_CHAR(date,'YYYY-MM-DD') AS date, heure, sens, capacite_1ere, capacite_2eme, statut, notes, created_at FROM departs${where} ORDER BY date ASC, heure ASC`,
    params
  )).rows;

  const enriched = await Promise.all(
    rows.map(async (d) => {
      const dispo = await calculerDisponibilite(pool, d.date, "1ere");
      return {
        ...d,
        reservees_1ere: dispo.reservees_1ere,
        reservees_2eme: dispo.reservees_2eme,
        vendues_1ere: dispo.vendues_1ere,
        vendues_2eme: dispo.vendues_2eme,
        occupees_1ere: dispo.occupees_1ere,
        occupees_2eme: dispo.occupees_2eme,
        restantes_1ere: Math.max(0, Number(d.capacite_1ere) - dispo.occupees_1ere),
        restantes_2eme: Math.max(0, Number(d.capacite_2eme) - dispo.occupees_2eme),
      };
    })
  );
  res.json(enriched);
}));

function lireDepart(body) {
  const date = String(body.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "La date du départ est obligatoire.");
  const heure = texte(body.heure) || "07:00";
  const sens = texte(body.sens) || "Fianarantsoa → Manakara";
  const cap1 = toInt(body.capacite_1ere);
  const cap2 = toInt(body.capacite_2eme);
  if (!cap1 || cap1 < 1) throw new HttpError(400, "Capacité 1ère classe invalide.");
  if (!cap2 || cap2 < 1) throw new HttpError(400, "Capacité 2ème classe invalide.");
  const statut = STATUTS.includes(body.statut) ? body.statut : "ouvert";
  return [date, heure, sens, cap1, cap2, statut, texte(body.notes)];
}

router.post("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const vals = lireDepart(req.body);
  const r = await pool.query(
    "INSERT INTO departs (date, heure, sens, capacite_1ere, capacite_2eme, statut, notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
    vals
  );
  res.json({ ...r.rows[0], message: "Départ ajouté" });
}));

router.put("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM departs WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Départ introuvable.");
  const vals = lireDepart({ ...cur, ...req.body });
  const r = await pool.query(
    "UPDATE departs SET date=$1, heure=$2, sens=$3, capacite_1ere=$4, capacite_2eme=$5, statut=$6, notes=$7 WHERE id=$8 RETURNING *",
    [...vals, id]
  );
  res.json({ ...r.rows[0], message: "Départ modifié" });
}));

router.delete("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const n = Number((await pool.query(
    "SELECT COUNT(*)::int AS n FROM reservations WHERE depart_id=$1 AND statut IN ('en_attente','confirmee')",
    [id]
  )).rows[0]?.n || 0);
  if (n > 0) {
    throw new HttpError(409, `${n} réservation(s) active(s) liée(s) à ce départ : annulez-les ou marquez le départ annulé.`);
  }
  await pool.query("DELETE FROM departs WHERE id=$1", [id]);
  res.json({ ok: true, message: "Départ supprimé" });
}));

module.exports = router;
