const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt } = require("../utils/http");
const router = express.Router();

// « Paramètres Marchandises » : tarifs par kg (type × zone) et piqûre (montant fixe en Ar). Admin seulement.
const ADMIN = requireRole("admin");

router.get("/tarifs", authMiddleware, ADMIN, wrap(async (req, res) => {
  res.json((await pool.query("SELECT type, zone, tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise ORDER BY zone, type")).rows);
}));

// Crée ou met à jour le tarif par kg d'un type pour une zone.
router.put("/tarifs", authMiddleware, ADMIN, wrap(async (req, res) => {
  const type = String(req.body.type || "").trim();
  const zone = toInt(req.body.zone);
  const tarif = Number(req.body.tarif_kg);
  if (!(await pool.query("SELECT 1 FROM types_marchandise WHERE nom=$1", [type])).rows.length) throw new HttpError(400, "Type inconnu.");
  if (!zone || !(await pool.query("SELECT 1 FROM zones WHERE numero=$1", [zone])).rows.length) throw new HttpError(400, "Zone inconnue : créez-la d'abord dans les zones.");
  if (!Number.isFinite(tarif) || tarif < 0) throw new HttpError(400, "Le tarif par kg doit être un nombre positif.");
  const r = await pool.query(
    `INSERT INTO tarifs_marchandise (type, zone, tarif_kg) VALUES ($1,$2,$3)
     ON CONFLICT (type, zone) DO UPDATE SET tarif_kg=EXCLUDED.tarif_kg RETURNING type, zone, tarif_kg::float8 AS tarif_kg`,
    [type, zone, tarif]
  );
  res.json(r.rows[0]);
}));

// La piqûre n'est plus un pourcentage : c'est une valeur fixe (Ar) saisie par l'admin et ajoutée à chaque facture.
// Clé 'piqure_montant', distincte de l'ancien 'piqure_taux' pour qu'un ancien pourcentage ne soit pas lu comme un montant.
router.get("/piqure", authMiddleware, ADMIN, wrap(async (req, res) => {
  const r = await pool.query("SELECT valeur FROM parametres_marchandise WHERE cle='piqure_montant'");
  res.json({ montant: Number(r.rows[0]?.valeur ?? 1000) || 0 });
}));

router.put("/piqure", authMiddleware, ADMIN, wrap(async (req, res) => {
  const montant = Number(req.body.montant);
  if (!Number.isFinite(montant) || montant < 0) throw new HttpError(400, "La piqûre doit être un montant supérieur ou égal à 0.");
  await pool.query(
    "INSERT INTO parametres_marchandise (cle, valeur) VALUES ('piqure_montant',$1) ON CONFLICT (cle) DO UPDATE SET valeur=EXCLUDED.valeur", [String(montant)]
  );
  res.json({ montant });
}));

module.exports = router;
