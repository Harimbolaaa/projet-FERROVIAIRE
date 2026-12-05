const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");

// Référentiel du module marchandises (menu « Paramètres Marchandises ») : les types de marchandise.
// Lecture : agent marchandises et admin. Écriture : admin seulement.
// ?actif=1 : uniquement les types actifs (liste déroulante du formulaire d'ajout).
// Aucune TVA dans le module marchandises.
const router = express.Router();
const LECTURE = requireRole("marchandise", "admin");
const ECRITURE = requireRole("admin");

router.get("/", authMiddleware, LECTURE, wrap(async (req, res) => {
  const r = await pool.query(`SELECT id, nom, actif FROM types_marchandise ${req.query.actif ? "WHERE actif" : ""} ORDER BY id`);
  res.json(r.rows);
}));

const verifierNom = async (nom, saufId) => {
  if (!nom) throw new HttpError(400, "Le nom du type est obligatoire.");
  const dup = await pool.query("SELECT 1 FROM types_marchandise WHERE LOWER(nom)=LOWER($1) AND id <> $2", [nom, saufId || 0]);
  if (dup.rows.length) throw new HttpError(409, "Cette valeur existe déjà.");
};

router.post("/", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const nom = texte(req.body.nom);
  await verifierNom(nom);
  const actif = req.body.actif === undefined ? true : Boolean(req.body.actif);
  const r = await pool.query("INSERT INTO types_marchandise (nom, actif) VALUES ($1,$2) RETURNING id, nom, actif", [nom, actif]);
  res.json(r.rows[0]);
}));

// Mise à jour partielle : { actif: false } désactive sans toucher au nom.
router.put("/:id", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM types_marchandise WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Valeur introuvable.");
  const nom = req.body.nom === undefined ? cur.nom : texte(req.body.nom);
  await verifierNom(nom, id);
  const actif = req.body.actif === undefined ? cur.actif : Boolean(req.body.actif);
  const r = await pool.query("UPDATE types_marchandise SET nom=$1, actif=$2 WHERE id=$3 RETURNING id, nom, actif", [nom, actif, id]);
  // Un type renommé est renommé aussi dans les expéditions et dans la grille des tarifs.
  if (nom !== cur.nom) {
    await pool.query("UPDATE marchandises SET type_marchandise=$2 WHERE type_marchandise=$1", [cur.nom, nom]);
    await pool.query("UPDATE tarifs_marchandise SET type=$2 WHERE type=$1", [cur.nom, nom]);
  }
  res.json(r.rows[0]);
}));

router.delete("/:id", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT nom FROM types_marchandise WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Valeur introuvable.");
  const n = Number((await pool.query("SELECT COUNT(*) AS n FROM marchandises WHERE type_marchandise=$1", [cur.nom])).rows[0].n);
  if (n > 0) throw new HttpError(409, `Utilisé dans ${n} expédition(s) : désactivez-le plutôt que de le supprimer, pour garder l'historique.`);
  await pool.query("DELETE FROM types_marchandise WHERE id=$1", [id]);
  res.json({ ok: true });
}));

module.exports = router;
