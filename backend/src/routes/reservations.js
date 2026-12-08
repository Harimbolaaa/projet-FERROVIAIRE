const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const {
  MODES_PAIEMENT_MOBILE,
  normaliserModePaiement,
  verifierReferenceUnique,
  genererReference,
  preparerReservation,
} = require("../utils/reservationService");
const { broadcastBadges, emitToStaff } = require("../realtime");
const router = express.Router();

const ROLES_CAISSE = requireRole("caissier", "admin");
const STATUTS = ["en_attente", "confirmee", "convertie", "annulee", "expiree"];

const SELECT_RESERVATION = `SELECT r.id, r.reference, r.client_id, r.nom_client, r.telephone, r.numero_cin,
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
  LEFT JOIN users u ON r.agent_id=u.id`;

function filtres(q) {
  const cond = [];
  const params = [];
  const add = (sql, v) => { params.push(v); cond.push(sql.replace(/\?/g, "$" + params.length)); };
  if (q.from) add("r.date_voyage >= ?", q.from);
  if (q.to) add("r.date_voyage <= ?", q.to);
  if (q.date) add("r.date_voyage = ?", q.date);
  if (STATUTS.includes(q.statut)) add("r.statut = ?", q.statut);
  if (["guichet", "en_ligne"].includes(q.source)) add("r.source = ?", q.source);
  if (texte(q.nom)) add("(r.nom_client ILIKE ? OR r.telephone ILIKE ? OR r.reference ILIKE ? OR r.reference_paiement ILIKE ?)", "%" + texte(q.nom) + "%");
  return { where: cond.length ? " WHERE " + cond.join(" AND ") : "", params };
}

// Liste paginée des réservations + totaux et compteurs par statut.
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const allRows = (await pool.query(`${SELECT_RESERVATION}${where} ORDER BY r.date_voyage DESC, r.id DESC`, params)).rows;

  const limit = Math.min(Math.max(toInt(req.query.limit) || 50, 1), 500);
  const page = Math.max(toInt(req.query.page) || 1, 1);
  const rows = req.query.limit === undefined ? allRows : allRows.slice((page - 1) * limit, page * limit);

  const compteurs = { en_attente: 0, confirmee: 0, convertie: 0, annulee: 0, expiree: 0, en_ligne: 0 };
  let totalPlaces = 0;
  let totalMontant = 0;
  let totalAcompte = 0;
  for (const r of allRows) {
    if (compteurs[r.statut] !== undefined) compteurs[r.statut] += 1;
    if (r.source === "en_ligne" && r.statut === "en_attente") compteurs.en_ligne += 1;
    totalPlaces += Number(r.nombre_places) || 0;
    totalMontant += Number(r.montant_total) || 0;
    totalAcompte += Number(r.acompte) || 0;
  }

  res.json({
    rows,
    page,
    limit,
    total: allRows.length,
    totalPlaces,
    totalMontant,
    totalAcompte,
    totalReste: Math.max(0, totalMontant - totalAcompte),
    compteurs,
  });
}));

// Statistiques prévisionnelles des réservations (toutes ou sur une période).
router.get("/stats", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const allRows = (await pool.query(`${SELECT_RESERVATION}${where}`, params)).rows;
  const actives = allRows.filter((r) => ["en_attente", "confirmee"].includes(r.statut));
  const converties = allRows.filter((r) => r.statut === "convertie");
  const annulees = allRows.filter((r) => ["annulee", "expiree"].includes(r.statut));

  const placesActives = actives.reduce((s, r) => s + (Number(r.nombre_places) || 0), 0);
  const montantActif = actives.reduce((s, r) => s + (Number(r.montant_total) || 0), 0);
  const acompteActif = actives.reduce((s, r) => s + (Number(r.acompte) || 0), 0);

  res.json({
    total: allRows.length,
    actives: actives.length,
    en_attente: allRows.filter((r) => r.statut === "en_attente").length,
    confirmees: allRows.filter((r) => r.statut === "confirmee").length,
    converties: converties.length,
    annulees: annulees.length,
    taux_conversion: allRows.length ? Math.round((converties.length / allRows.length) * 100) : 0,
    places_actives: placesActives,
    montant_actif: montantActif,
    acompte_actif: acompteActif,
    reste_a_encaisser: Math.max(0, montantActif - acompteActif),
  });
}));

// Création d'une réservation au guichet.
router.post("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const p = await preparerReservation(pool, req.body, { source: "guichet" });
  const reference = await genererReference(pool, p.dateVoyage);
  const inserted = (await pool.query(
    `INSERT INTO reservations (
      reference, client_id, nom_client, telephone, numero_cin,
      date_voyage, heure_depart, depart_id, gare_depart_id, gare_arrivee_id,
      zone_id, tarif_id, billet, nombre_places, prix_unitaire, montant_total,
      acompte, mode_paiement, reference_paiement, paiement_verifie,
      statut, source, date_expiration, agent_id, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) RETURNING *`,
    [
      reference, p.clientId, p.nomClient, p.telephone, p.numeroCin,
      p.dateVoyage, p.heureDepart, p.departId, p.gareDepartId, p.gareArriveeId,
      p.zoneId, p.tarifId, p.billet, p.nombrePlaces, p.prixUnitaire, p.montantTotal,
      p.acompte, p.modePaiement, p.referencePaiement, p.paiementVerifie,
      p.statut, p.source, p.dateExpiration, req.user.id, p.notes,
    ]
  )).rows[0];
  const full = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [inserted.id])).rows[0];
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id: full.id, statut: full.statut });
  res.json({ ...full, message: "Réservation enregistrée" });
}));

// Modification d'une réservation active.
router.put("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM reservations WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Réservation introuvable.");
  if (!["en_attente", "confirmee"].includes(cur.statut)) {
    throw new HttpError(409, "Impossible de modifier une réservation déjà convertie, annulée ou expirée.");
  }

  const p = await preparerReservation(pool, { ...cur, ...req.body }, {
    source: cur.source,
    excludeResId: id,
    estModification: true,
  });
  await pool.query(
    `UPDATE reservations SET nom_client=$1, telephone=$2, numero_cin=$3, date_voyage=$4, heure_depart=$5,
       depart_id=$6, gare_depart_id=$7, gare_arrivee_id=$8, zone_id=$9, tarif_id=$10, billet=$11,
       nombre_places=$12, prix_unitaire=$13, montant_total=$14, acompte=$16, notes=$17,
       mode_paiement=$18, reference_paiement=$19, paiement_verifie=$20
     WHERE id=$15`,
    [
      p.nomClient, p.telephone, p.numeroCin, p.dateVoyage, p.heureDepart,
      p.departId, p.gareDepartId, p.gareArriveeId, p.zoneId, p.tarifId, p.billet,
      p.nombrePlaces, p.prixUnitaire, p.montantTotal, id, p.acompte, p.notes,
      p.modePaiement, p.referencePaiement, p.paiementVerifie,
    ]
  );
  const full = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [id])).rows[0];
  res.json({ ...full, message: "Réservation modifiée" });
}));

// Confirmer une réservation en attente et valider la transaction Mobile Money le cas échéant.
router.post("/:id/confirmer", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM reservations WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Réservation introuvable.");
  if (cur.statut !== "en_attente") {
    throw new HttpError(409, "Seule une réservation en attente peut être confirmée.");
  }

  const acompte = req.body.acompte === undefined ? Number(cur.acompte) : Number(req.body.acompte);
  if (!Number.isFinite(acompte) || acompte < 0 || acompte > Number(cur.montant_total)) {
    throw new HttpError(400, "L'acompte doit être compris entre 0 et le montant total.");
  }

  const modePaiement = normaliserModePaiement(req.body.mode_paiement, cur.mode_paiement || "especes");
  if (!modePaiement) throw new HttpError(400, "Mode de paiement invalide.");

  const referencePaiement = req.body.reference_paiement !== undefined
    ? texte(req.body.reference_paiement)
    : texte(cur.reference_paiement);

  if (referencePaiement && referencePaiement.length > 80) {
    throw new HttpError(400, "La référence de transaction ne doit pas dépasser 80 caractères.");
  }
  await verifierReferenceUnique(pool, referencePaiement, id);

  const estMobile = MODES_PAIEMENT_MOBILE.includes(modePaiement);
  const paiementVerifie = req.body.paiement_verifie !== undefined
    ? Boolean(req.body.paiement_verifie)
    : (estMobile ? Boolean(cur.paiement_verifie) : true);

  if (estMobile) {
    if (!referencePaiement || referencePaiement.length < 4) {
      throw new HttpError(400, "La référence de transaction Mobile Money est requise pour valider ce paiement.");
    }
    if (!paiementVerifie) {
      throw new HttpError(400, "Cochez la vérification de la référence de transaction Mobile Money avant de confirmer.");
    }
  }

  await pool.query(
    "UPDATE reservations SET statut='confirmee', acompte=$1, mode_paiement=$2, reference_paiement=$3, paiement_verifie=$4 WHERE id=$5",
    [acompte, modePaiement, referencePaiement, paiementVerifie, id]
  );
  const full = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [id])).rows[0];
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id: full.id, statut: full.statut });
  res.json({ ...full, message: estMobile ? "Transaction Mobile Money validée et réservation confirmée" : "Réservation confirmée" });
}));

// Encaisser le solde et émettre le billet officiel (insère dans passagers + passe à convertie).
router.post("/:id/convertir", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [id])).rows[0];
  if (!cur) throw new HttpError(404, "Réservation introuvable.");
  if (!["en_attente", "confirmee"].includes(cur.statut)) {
    throw new HttpError(409, "Cette réservation ne peut plus être convertie en billet.");
  }

  const passager = (await pool.query(
    `INSERT INTO passagers (date,heure,nom_passager,telephone,gare_depart_id,gare_arrivee_id,zone_id,tarif_id,billet,nombre,montant,caissier_id,client_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [
      cur.date_voyage,
      cur.heure_depart,
      cur.nom_client,
      cur.telephone,
      cur.gare_depart_id,
      cur.gare_arrivee_id,
      cur.zone_id,
      cur.tarif_id,
      cur.billet,
      cur.nombre_places,
      cur.montant_total,
      req.user.id,
      cur.client_id,
    ]
  )).rows[0];

  await pool.query("UPDATE reservations SET statut='convertie', acompte=montant_total, paiement_verifie=TRUE, passager_id=$1 WHERE id=$2", [passager.id, id]);
  const updated = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [id])).rows[0];
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id: updated.id, statut: updated.statut });

  res.json({
    reservation: updated,
    passager,
    message: "Billet émis et encaissé",
  });
}));

// Annuler une réservation (libère les places).
router.post("/:id/annuler", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM reservations WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Réservation introuvable.");
  if (!["en_attente", "confirmee"].includes(cur.statut)) {
    throw new HttpError(409, "Cette réservation est déjà clôturée.");
  }
  await pool.query("UPDATE reservations SET statut='annulee' WHERE id=$1", [id]);
  const updated = (await pool.query(`${SELECT_RESERVATION} WHERE r.id=$1`, [id])).rows[0];
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id: updated.id, statut: updated.statut });
  res.json({ ...updated, message: "Réservation annulée" });
}));

// Expirer les réservations en attente échues.
router.post("/expirer", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const r = await pool.query(
    "UPDATE reservations SET statut='expiree' WHERE statut='en_attente' AND ((date_expiration IS NOT NULL AND date_expiration < NOW()) OR TO_CHAR(date_voyage,'YYYY-MM-DD') < $1)",
    [today]
  );
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { expirees: r.rowCount || 0 });
  res.json({ expirees: r.rowCount || 0, message: `${r.rowCount || 0} réservation(s) expirée(s)` });
}));

router.delete("/:id", authMiddleware, requireRole("admin"), wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const r = await pool.query("DELETE FROM reservations WHERE id=$1", [id]);
  if (!r.rowCount) throw new HttpError(404, "Réservation introuvable.");
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id, deleted: true });
  res.json({ ok: true, message: "Réservation supprimée" });
}));

module.exports = router;
