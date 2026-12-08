const express = require("express");
const { pool } = require("../db");
const { HttpError, wrap } = require("../utils/http");
const { tableDefauts } = require("../utils/prixDefaut");
const { calculerDisponibilite, genererReference, lireConfigVoyageurs, preparerReservation } = require("../utils/reservationService");
const { broadcastBadges, emitToStaff } = require("../realtime");
const router = express.Router();

const SELECT_PUBLIC = `SELECT r.id, r.reference, r.nom_client, r.telephone,
  TO_CHAR(r.date_voyage,'YYYY-MM-DD') AS date_voyage, r.heure_depart,
  r.gare_depart_id, r.gare_arrivee_id, r.zone_id, r.tarif_id, r.billet,
  r.nombre_places, r.prix_unitaire::float8 AS prix_unitaire, r.montant_total::float8 AS montant_total,
  r.acompte::float8 AS acompte, r.mode_paiement, r.reference_paiement, r.paiement_verifie,
  r.statut, r.source, r.date_expiration, r.notes, r.created_at,
  gd.nom AS gare_depart_nom, gd.code AS gare_depart_code,
  ga.nom AS gare_arrivee_nom, ga.code AS gare_arrivee_code,
  z.numero AS zone_numero, t.categorie AS tarif_categorie
  FROM reservations r
  LEFT JOIN gares gd ON r.gare_depart_id=gd.id
  LEFT JOIN gares ga ON r.gare_arrivee_id=ga.id
  LEFT JOIN zones z ON r.zone_id=z.id
  LEFT JOIN tarifs t ON r.tarif_id=t.id`;

// Données publiques nécessaires au formulaire client (gares, zones, tarifs actifs, numéros Mobile Money).
router.get("/infos", wrap(async (req, res) => {
  const [gares, zones, tarifs, cfg] = await Promise.all([
    pool.query(
      `SELECT g.*, z.numero AS zone_numero, z.nom AS zone_nom
       FROM gares g LEFT JOIN zones z ON g.zone_id=z.id
       WHERE g.actif
       ORDER BY CASE WHEN g.nom = 'Fianarantsoa' THEN 0 ELSE 1 END, g.id`
    ),
    pool.query("SELECT * FROM zones WHERE actif ORDER BY numero"),
    pool.query("SELECT t.*, z.numero AS zone_numero FROM tarifs t LEFT JOIN zones z ON t.zone_id=z.id WHERE t.actif ORDER BY t.id"),
    lireConfigVoyageurs(pool),
  ]);
  res.json({
    gares: gares.rows,
    zones: zones.rows,
    tarifs: tarifs.rows,
    defauts: tableDefauts(),
    paiement_numeros: {
      mvola: cfg.numero_mvola,
      orange_money: cfg.numero_orange_money,
      airtel_money: cfg.numero_airtel_money,
    },
    capacites: {
      capacite_1ere_defaut: cfg.capacite_1ere_defaut,
      capacite_2eme_defaut: cfg.capacite_2eme_defaut,
    },
  });
}));

// Disponibilité en temps réel pour une date et une catégorie.
router.get("/disponibilite", wrap(async (req, res) => {
  const date = String(req.query.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "Date invalide.");
  const dispo = await calculerDisponibilite(pool, date, req.query.tarif_id || "1ere");
  res.json(dispo);
}));

// Soumission d'une demande de réservation en ligne par un client externe.
router.post("/", wrap(async (req, res) => {
  const p = await preparerReservation(pool, req.body, { source: "en_ligne" });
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
      "en_attente", "en_ligne", p.dateExpiration, null, p.notes,
    ]
  )).rows[0];
  const full = (await pool.query(`${SELECT_PUBLIC} WHERE r.id=$1`, [inserted.id])).rows[0];
  await broadcastBadges(pool);
  emitToStaff("reservations:changed", { id: full.id, statut: full.statut });
  res.json({ ...full, message: "Demande de réservation enregistrée" });
}));

// Suivi d'une réservation par référence + vérification par numéro de téléphone.
router.get("/suivi/:reference", wrap(async (req, res) => {
  const ref = String(req.params.reference || "").trim();
  const tel = String(req.query.telephone || "").trim();
  if (!ref || !tel) throw new HttpError(400, "Indiquez la référence et le numéro de téléphone.");

  const row = (await pool.query(`${SELECT_PUBLIC} WHERE UPPER(r.reference)=UPPER($1)`, [ref])).rows[0];
  if (!row || String(row.telephone || "").replace(/\s+/g, "") !== tel.replace(/\s+/g, "")) {
    throw new HttpError(404, "Aucune réservation trouvée pour cette référence et ce numéro de téléphone.");
  }
  res.json(row);
}));

module.exports = router;
