const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

// Lecture ouverte aux trois profils (le module marchandises en a besoin) ; écriture : admin seulement (page Paramètres).
const ROLES_ECRITURE = requireRole("admin");

// ?actif=1 : uniquement les gares proposées à la vente.
router.get("/", authMiddleware, wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT g.*, z.numero AS zone_numero, z.nom AS zone_nom
     FROM gares g LEFT JOIN zones z ON g.zone_id=z.id
     ${req.query.actif ? "WHERE g.actif" : ""}
     ORDER BY CASE WHEN g.nom = 'Fianarantsoa' THEN 0 ELSE 1 END, g.id`
  );
  res.json(r.rows);
}));

async function lireGare(body, saufId, zoneObligatoire = true) {
  const nom = texte(body.nom);
  const code = (texte(body.code) || "").toUpperCase();
  const zoneId = toInt(body.zone_id);
  if (!nom) throw new HttpError(400, "Le nom de la gare est obligatoire.");
  if (!code) throw new HttpError(400, "Le code de la gare est obligatoire.");
  // La zone sert à calculer la zone du trajet et donc le prix : elle est obligatoire.
  if (!zoneId && zoneObligatoire) throw new HttpError(400, "Choisissez la zone de la gare.");
  const dup = await pool.query("SELECT nom FROM gares WHERE UPPER(code)=$1 AND id <> $2", [code, saufId || 0]);
  if (dup.rows.length) throw new HttpError(409, `Le code ${code} est déjà utilisé par la gare ${dup.rows[0].nom}.`);
  const actif = body.actif === undefined ? true : Boolean(body.actif);
  return [nom, code, zoneId, actif];
}

// L'agent marchandises choisit la zone par son numéro (1 à 3) : on la convertit en zone_id.
async function resoudreZone(body) {
  if (!toInt(body.zone_id) && toInt(body.zone_numero)) {
    const z = await pool.query("SELECT id FROM zones WHERE numero=$1 ORDER BY id LIMIT 1", [toInt(body.zone_numero)]);
    if (!z.rows.length) throw new HttpError(400, "Zone introuvable.");
    body.zone_id = z.rows[0].id;
  }
}

router.post("/", authMiddleware, ROLES_ECRITURE, wrap(async (req, res) => {
  await resoudreZone(req.body);
  const r = await pool.query("INSERT INTO gares (nom,code,zone_id,actif) VALUES ($1,$2,$3,$4) RETURNING *", await lireGare(req.body));
  res.json(r.rows[0]);
}));

// Mise à jour partielle : les champs absents de la requête gardent leur valeur
// (permet par exemple d'envoyer seulement { actif: false } pour désactiver).
router.put("/:id", authMiddleware, ROLES_ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM gares WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Gare introuvable.");
  await resoudreZone(req.body);
  const valeurs = await lireGare({ ...cur, ...req.body }, id, "zone_id" in req.body);
  const r = await pool.query("UPDATE gares SET nom=$1,code=$2,zone_id=$3,actif=$4 WHERE id=$5 RETURNING *", [...valeurs, id]);
  res.json(r.rows[0]);
}));

router.delete("/:id", authMiddleware, ROLES_ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const n = Number((await pool.query(
    `SELECT (SELECT COUNT(*) FROM passagers WHERE gare_depart_id=$1 OR gare_arrivee_id=$1)
          + (SELECT COUNT(*) FROM marchandises WHERE gare_depart_id=$1 OR gare_arrivee_id=$1) AS n`,
    [id]
  )).rows[0].n);
  if (n > 0) {
    throw new HttpError(409, `Cette gare figure dans ${n} enregistrement(s) : désactivez-la plutôt que de la supprimer, pour garder l'historique.`);
  }
  await pool.query("DELETE FROM gares WHERE id=$1", [id]);
  res.json({ ok: true });
}));

module.exports = router;
