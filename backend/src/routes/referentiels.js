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
  const r = await pool.query(
    `SELECT id, nom, actif, COALESCE(tva_taux,20)::float8 AS tva_taux FROM types_marchandise ${req.query.actif ? "WHERE actif " : ""}ORDER BY id`
  );
  res.json(r.rows);
}));

const normTexte = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

router.get("/designations", authMiddleware, LECTURE, wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT id, type, nom, actif FROM designations_marchandise ${req.query.all ? "" : "WHERE actif "}ORDER BY id`
  );
  res.json(r.rows);
}));

router.post("/designations", authMiddleware, LECTURE, wrap(async (req, res) => {
  const rawType = texte(req.body.type);
  const rawNom = texte(req.body.nom);
  if (!rawType) throw new HttpError(400, "Le type de marchandise est obligatoire.");
  if (!rawNom) throw new HttpError(400, "Le nom de la désignation est obligatoire.");
  if (rawNom.length > 120) throw new HttpError(400, "La désignation est trop longue (120 caractères max).");

  const types = (await pool.query("SELECT id, nom, actif FROM types_marchandise ORDER BY id")).rows;
  const matchedType = types.find((t) => normTexte(t.nom) === normTexte(rawType));
  if (!matchedType) throw new HttpError(404, "Type de marchandise introuvable.");

  const existing = (
    await pool.query(
      "SELECT id, type, nom, actif FROM designations_marchandise WHERE type=$1 AND LOWER(nom)=LOWER($2)",
      [matchedType.nom, rawNom]
    )
  ).rows[0];

  if (existing) {
    if (!existing.actif) {
      const reactivated = (
        await pool.query(
          "UPDATE designations_marchandise SET nom=$1, actif=TRUE WHERE id=$2 RETURNING id, type, nom, actif",
          [rawNom, existing.id]
        )
      ).rows[0];
      return res.json({ ...reactivated, message: `Désignation « ${reactivated.nom} » ajoutée à ${matchedType.nom}` });
    }
    throw new HttpError(409, `« ${existing.nom} » existe déjà dans ${matchedType.nom}.`);
  }

  const inserted = (
    await pool.query(
      "INSERT INTO designations_marchandise (type, nom, actif) VALUES ($1,$2,$3) RETURNING id, type, nom, actif",
      [matchedType.nom, rawNom, true]
    )
  ).rows[0];
  res.json({ ...inserted, message: `Désignation « ${inserted.nom} » ajoutée à ${matchedType.nom}` });
}));

router.delete("/designations/:id", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Désignation invalide.");
  const r = await pool.query("DELETE FROM designations_marchandise WHERE id=$1", [id]);
  if (!r.rowCount) throw new HttpError(404, "Désignation introuvable.");
  res.json({ ok: true });
}));

const verifierNom = async (nom, saufId) => {
  if (!nom) throw new HttpError(400, "Le nom du type est obligatoire.");
  const dup = await pool.query("SELECT 1 FROM types_marchandise WHERE LOWER(nom)=LOWER($1) AND id <> $2", [nom, saufId || 0]);
  if (dup.rows.length) throw new HttpError(409, "Cette valeur existe déjà.");
};

const parserTva = (raw, nom) => {
  if (raw === undefined || raw === null || raw === "") {
    return normTexte(nom) === "carburant" ? 0 : 20;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    throw new HttpError(400, "Le taux de TVA doit être compris entre 0 et 100%.");
  }
  return Math.round(n * 100) / 100;
};

router.post("/", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const nom = texte(req.body.nom);
  await verifierNom(nom);
  const actif = req.body.actif === undefined ? true : Boolean(req.body.actif);
  const tvaTaux = parserTva(req.body.tva_taux, nom);
  const r = await pool.query(
    "INSERT INTO types_marchandise (nom, actif, tva_taux) VALUES ($1,$2,$3) RETURNING id, nom, actif, tva_taux::float8 AS tva_taux",
    [nom, actif, tvaTaux]
  );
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
  const tvaTaux = req.body.tva_taux === undefined ? Number(cur.tva_taux ?? 20) : parserTva(req.body.tva_taux, nom);
  const r = await pool.query(
    "UPDATE types_marchandise SET nom=$1, actif=$2, tva_taux=$3 WHERE id=$4 RETURNING id, nom, actif, tva_taux::float8 AS tva_taux",
    [nom, actif, tvaTaux, id]
  );
  // Un type renommé est renommé aussi dans les expéditions, les désignations et dans la grille des tarifs.
  if (nom !== cur.nom) {
    await pool.query("UPDATE marchandises SET type_marchandise=$2 WHERE type_marchandise=$1", [cur.nom, nom]);
    await pool.query("UPDATE tarifs_marchandise SET type=$2 WHERE type=$1", [cur.nom, nom]);
    await pool.query("UPDATE designations_marchandise SET type=$2 WHERE type=$1", [cur.nom, nom]);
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
