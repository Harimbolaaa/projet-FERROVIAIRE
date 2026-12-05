const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

// Factures de marchandises : un client, un trajet, plusieurs articles (les lignes sont dans la table marchandises).
// Lecture : agent marchandises et admin. Écriture : agent marchandises.
const LECTURE = requireRole("marchandise", "admin");
const ECRITURE = requireRole("marchandise");

const arrondi = (n) => Math.round(n * 100) / 100;

// Tout ce dont le formulaire a besoin pour afficher l'aperçu : types actifs,
// tarifs par kg (type × zone) et piqûre (montant fixe saisi par l'admin). Le serveur recalcule tout à l'enregistrement.
router.get("/config", authMiddleware, LECTURE, wrap(async (req, res) => {
  const [types, tarifs, piqure] = await Promise.all([
    pool.query("SELECT nom FROM types_marchandise WHERE actif ORDER BY id"),
    pool.query("SELECT type, zone, tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise"),
    pool.query("SELECT valeur FROM parametres_marchandise WHERE cle='piqure_montant'"),
  ]);
  res.json({ types: types.rows, tarifs: tarifs.rows, piqure: Number(piqure.rows[0]?.valeur) || 0 });
}));

const SELECT_FACTURE = `SELECT f.id, TO_CHAR(f.date,'YYYY-MM-DD') AS date, f.heure, f.client, f.tel, f.zone,
    f.gare_depart_id, f.gare_arrivee_id, gd.nom AS gare_depart_nom, ga.nom AS gare_arrivee_nom,
    f.total_ht::float8 AS total_ht,
    f.piqure::float8 AS piqure, f.net::float8 AS net, f.agent_id, COALESCE(u.nom, u.username) AS agent_nom,
    (SELECT COUNT(*)::int FROM marchandises m WHERE m.facture_id=f.id) AS nb_lignes,
    (SELECT COALESCE(SUM(m.nombre_colis),0)::int FROM marchandises m WHERE m.facture_id=f.id) AS total_colis
    FROM factures f
    LEFT JOIN gares gd ON f.gare_depart_id=gd.id
    LEFT JOIN gares ga ON f.gare_arrivee_id=ga.id
    LEFT JOIN users u ON f.agent_id=u.id`;

async function lignesDe(id) {
  return (await pool.query(
    `SELECT id, nature AS designation, type_marchandise AS type, sigle, nombre_colis, poids_kg::float8 AS poids_kg,
       tarif_kg::float8 AS tarif_kg, montant::float8 AS montant_ht
     FROM marchandises WHERE facture_id=$1 ORDER BY id`, [id]
  )).rows;
}

// Liste des factures (?date=AAAA-MM-JJ pour celles d'un jour).
router.get("/", authMiddleware, LECTURE, wrap(async (req, res) => {
  const params = [];
  let where = "";
  if (req.query.date) { params.push(req.query.date); where = " WHERE f.date = $1"; }
  const r = await pool.query(`${SELECT_FACTURE}${where} ORDER BY f.date DESC, f.id DESC LIMIT 200`, params);
  res.json(r.rows);
}));

// Une facture avec toutes ses lignes (pour l'impression et la modification).
router.get("/:id", authMiddleware, LECTURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const f = (await pool.query(`${SELECT_FACTURE} WHERE f.id=$1`, [id])).rows[0];
  if (!f) throw new HttpError(404, "Facture introuvable.");
  res.json({ ...f, lignes: await lignesDe(id) });
}));

// Zone du trajet = nombre de zones traversées : |zone départ − zone arrivée| + 1 (comme pour les billets voyageurs).
async function zoneDuTrajet(departId, arriveeId) {
  const gares = (await pool.query(
    "SELECT g.id, g.nom, z.numero FROM gares g LEFT JOIN zones z ON g.zone_id=z.id WHERE g.id = ANY($1)", [[departId, arriveeId]]
  )).rows;
  const depart = gares.find((g) => g.id === departId);
  const arrivee = gares.find((g) => g.id === arriveeId);
  if (!depart || !arrivee) throw new HttpError(400, "Gare introuvable.");
  for (const g of [depart, arrivee]) {
    if (!g.numero) throw new HttpError(400, `La gare ${g.nom} n'a pas de zone : contactez l'administrateur.`);
  }
  return Math.abs(depart.numero - arrivee.numero) + 1;
}

// Contrôle la facture reçue et calcule les lignes et les totaux (le serveur fait foi).
async function calculer(body) {
  const date = String(body.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "La date est obligatoire.");
  const client = texte(body.client);
  if (!client) throw new HttpError(400, "Le nom du client est obligatoire.");

  const departId = toInt(body.gare_depart_id);
  const arriveeId = toInt(body.gare_arrivee_id);
  if (!departId || !arriveeId) throw new HttpError(400, "Choisissez la gare de départ et la gare d'arrivée.");
  if (departId === arriveeId) throw new HttpError(400, "La gare de départ et la gare d'arrivée doivent être différentes.");
  const zone = await zoneDuTrajet(departId, arriveeId);

  const saisies = Array.isArray(body.lignes) ? body.lignes : [];
  if (saisies.length === 0) throw new HttpError(400, "Ajoutez au moins une marchandise.");

  const types = (await pool.query("SELECT nom, actif FROM types_marchandise")).rows;
  const tarifs = (await pool.query("SELECT type, tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise WHERE zone=$1", [zone])).rows;
  const piqure = arrondi(Number((await pool.query("SELECT valeur FROM parametres_marchandise WHERE cle='piqure_montant'")).rows[0]?.valeur) || 0);

  const lignes = saisies.map((l, i) => {
    const n = i + 1;
    const designation = texte(l.designation);
    if (!designation) throw new HttpError(400, `Ligne ${n} : la désignation est obligatoire.`);
    const type = types.find((t) => t.nom === texte(l.type));
    if (!type) throw new HttpError(400, `Ligne ${n} : choisissez le type de marchandise.`);
    const colis = l.nombre_colis === undefined || l.nombre_colis === "" ? 1 : Number(l.nombre_colis);
    if (!Number.isInteger(colis) || colis < 1) throw new HttpError(400, `Ligne ${n} : le nombre de colis doit être un entier supérieur ou égal à 1.`);
    const poids = Number(l.poids_kg);
    if (!Number.isFinite(poids) || poids <= 0) throw new HttpError(400, `Ligne ${n} : le poids (kg) doit être supérieur à 0.`);
    const tarif = tarifs.find((t) => t.type === type.nom)?.tarif_kg || 0;
    if (!(tarif > 0)) throw new HttpError(400, `Ligne ${n} : aucun tarif par kg pour « ${type.nom} » en zone ${zone} : contactez l'administrateur.`);
    const ht = arrondi(poids * tarif);
    return { designation, type: type.nom, sigle: texte(l.sigle), colis, poids, tarif, ht };
  });

  const totalHt = arrondi(lignes.reduce((s, l) => s + l.ht, 0));
  // NET À PAYER = TOTAL HT + piqûre (valeur fixe saisie par l'admin).
  return {
    date, heure: texte(body.heure), client, tel: texte(body.tel), departId, arriveeId, zone, lignes,
    totalHt, piqure, net: arrondi(totalHt + piqure),
  };
}

// Écrit les lignes d'une facture (dans la même transaction que l'en-tête).
async function ecrireLignes(db, id, f, agentId) {
  for (const l of f.lignes) {
    await db.query(
      `INSERT INTO marchandises (facture_id,date,heure,gare_depart_id,gare_arrivee_id,client,tel,nature,type_marchandise,sigle,
         nombre_colis,poids_kg,zone,tarif_kg,tva_taux,tva,montant,statut,agent_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,0,0,$15,'enregistre',$16)`,
      [id, f.date, f.heure, f.departId, f.arriveeId, f.client, f.tel, l.designation, l.type, l.sigle, l.colis, l.poids, f.zone, l.tarif, l.ht, agentId]
    );
  }
}

async function enTransaction(fn) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const r = await fn(db);
    await db.query("COMMIT");
    return r;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}

router.post("/", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const f = await calculer(req.body);
  const id = await enTransaction(async (db) => {
    const r = await db.query(
      `INSERT INTO factures (date,heure,client,tel,gare_depart_id,gare_arrivee_id,zone,total_ht,total_tva,piqure_taux,piqure,net,agent_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,0,$9,$10,$11) RETURNING id`,
      [f.date, f.heure, f.client, f.tel, f.departId, f.arriveeId, f.zone, f.totalHt, f.piqure, f.net, req.user.id]
    );
    await ecrireLignes(db, r.rows[0].id, f, req.user.id);
    return r.rows[0].id;
  });
  const facture = (await pool.query(`${SELECT_FACTURE} WHERE f.id=$1`, [id])).rows[0];
  res.json({ ...facture, lignes: await lignesDe(id), message: "Ajout réussi" });
}));

// Modification : les lignes sont réécrites, les totaux recalculés avec les tarifs et la piqûre du moment.
router.put("/:id", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT agent_id FROM factures WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Facture introuvable.");
  const f = await calculer(req.body);
  await enTransaction(async (db) => {
    await db.query(
      `UPDATE factures SET date=$1,heure=$2,client=$3,tel=$4,gare_depart_id=$5,gare_arrivee_id=$6,zone=$7,
         total_ht=$8,total_tva=0,piqure_taux=0,piqure=$9,net=$10 WHERE id=$11`,
      [f.date, f.heure, f.client, f.tel, f.departId, f.arriveeId, f.zone, f.totalHt, f.piqure, f.net, id]
    );
    await db.query("DELETE FROM marchandises WHERE facture_id=$1", [id]);
    await ecrireLignes(db, id, f, cur.agent_id);
  });
  const facture = (await pool.query(`${SELECT_FACTURE} WHERE f.id=$1`, [id])).rows[0];
  res.json({ ...facture, lignes: await lignesDe(id), message: "Modification réussie" });
}));

// Purge globale de l'historique : supprime TOUTES les factures et toutes les expéditions, d'un seul coup.
// Réservée à l'agent marchandises (l'admin reste en lecture seule). Irréversible.
router.delete("/", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const n = (await pool.query(
    "SELECT (SELECT COUNT(*) FROM factures)::int AS factures, (SELECT COUNT(*) FROM marchandises)::int AS lignes"
  )).rows[0];
  await pool.query("WITH l AS (DELETE FROM marchandises RETURNING 1) DELETE FROM factures");
  res.json({ ok: true, factures: n.factures, lignes: n.lignes, message: "Historique supprimé" });
}));

router.delete("/:id", authMiddleware, ECRITURE, wrap(async (req, res) => {
  const r = await pool.query("DELETE FROM factures WHERE id=$1", [toInt(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, "Facture introuvable.");
  res.json({ ok: true, message: "Suppression réussie" });
}));

module.exports = router;
