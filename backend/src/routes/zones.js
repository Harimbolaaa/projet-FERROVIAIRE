const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

// Billets voyageurs, tarifs et zones : réservés au caissier et à l'admin.
const ROLES_CAISSE = requireRole("caissier", "admin");
// Ajout, modification et suppression : admin seulement (le caissier lit les valeurs pour la saisie).
const ADMIN_SEUL = requireRole("admin");

// ?actif=1 : uniquement les zones actives (listes déroulantes et grille des tarifs).
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const r = await pool.query(`SELECT * FROM zones ${req.query.actif ? "WHERE actif" : ""} ORDER BY numero`);
  res.json(r.rows);
}));

async function lireZone(body, saufId) {
  const numero = toInt(body.numero);
  if (!numero || numero < 1) throw new HttpError(400, "Le numéro de zone doit être un entier supérieur à 0.");
  const dup = await pool.query("SELECT id FROM zones WHERE numero=$1 AND id <> $2", [numero, saufId || 0]);
  if (dup.rows.length) throw new HttpError(409, `La zone ${numero} existe déjà.`);
  const actif = body.actif === undefined ? true : Boolean(body.actif);
  return [numero, texte(body.nom) || "Zone " + numero, actif];
}

router.post("/", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const r = await pool.query("INSERT INTO zones (numero,nom,actif) VALUES ($1,$2,$3) RETURNING *", await lireZone(req.body));
  res.json(r.rows[0]);
}));

// Mise à jour partielle : { actif: false } désactive la zone sans toucher à son numéro ni à son nom.
router.put("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM zones WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Zone introuvable.");
  const valeurs = await lireZone({ ...cur, ...req.body }, id);
  // Changer le numéro d'une zone déjà utilisée par des expéditions fausserait leur historique.
  if (valeurs[0] !== cur.numero) {
    const n = Number((await pool.query("SELECT COUNT(*) AS n FROM marchandises WHERE zone=$1", [cur.numero])).rows[0].n);
    if (n > 0) throw new HttpError(409, `La zone ${cur.numero} est utilisée par ${n} ligne(s) de marchandises : son numéro ne peut plus changer (le nom, oui).`);
    await pool.query("UPDATE tarifs_marchandise SET zone=$2 WHERE zone=$1", [cur.numero, valeurs[0]]);
  }
  const r = await pool.query("UPDATE zones SET numero=$1,nom=$2,actif=$3 WHERE id=$4 RETURNING *", [...valeurs, id]);
  res.json(r.rows[0]);
}));

router.delete("/:id", authMiddleware, ADMIN_SEUL, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  // Une zone encore utilisée n'est pas supprimée : cela viderait la zone des gares,
  // des tarifs et des ventes déjà enregistrées.
  const zone = (await pool.query("SELECT numero FROM zones WHERE id=$1", [id])).rows[0];
  if (!zone) throw new HttpError(404, "Zone introuvable.");
  const u = (await pool.query(`
    SELECT (SELECT COUNT(*) FROM gares WHERE zone_id=$1)::int AS gares,
           (SELECT COUNT(*) FROM tarifs WHERE zone_id=$1)::int AS tarifs,
           (SELECT COUNT(*) FROM passagers WHERE zone_id=$1)::int AS ventes,
           (SELECT COUNT(*) FROM marchandises WHERE zone=$2)::int AS marchandises`, [id, zone.numero])).rows[0];
  if (u.gares || u.tarifs || u.ventes || u.marchandises) {
    throw new HttpError(409, `Zone utilisée par ${u.gares} gare(s), ${u.tarifs} tarif(s) et ${u.ventes + u.marchandises} enregistrement(s) : désactivez-la plutôt que de la supprimer.`);
  }
  // Les tarifs par kg des marchandises de cette zone partent avec elle.
  await pool.query("DELETE FROM tarifs_marchandise WHERE zone=$1", [zone.numero]);
  await pool.query("DELETE FROM zones WHERE id=$1", [id]);
  res.json({ ok: true });
}));

module.exports = router;
