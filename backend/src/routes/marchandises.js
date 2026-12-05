const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

// Lecture seule : agent marchandises et admin.
const LECTURE = requireRole("marchandise", "admin");

const STATUTS = ["enregistre", "expedie", "arrive", "livre"];

const SELECT_LISTE = `SELECT m.id, TO_CHAR(m.date,'YYYY-MM-DD') AS date, m.heure,
    m.gare_depart_id, m.gare_arrivee_id,
    m.expediteur_nom, m.expediteur_tel, m.destinataire_nom, m.destinataire_tel,
    m.facture_id, m.client, m.tel, m.sigle, m.tarif_kg::float8 AS tarif_kg,
    m.type_marchandise, m.nature, m.nombre_colis, m.town::float8 AS town, m.zone, m.poids_kg::float8 AS poids_kg, m.montant::float8 AS montant,
    m.statut, m.agent_id, m.created_at,
    gd.nom AS gare_depart_nom, gd.code AS gare_depart_code,
    ga.nom AS gare_arrivee_nom, ga.code AS gare_arrivee_code,
    COALESCE(u.nom, u.username) AS agent_nom
    FROM marchandises m
    LEFT JOIN gares gd ON m.gare_depart_id=gd.id
    LEFT JOIN gares ga ON m.gare_arrivee_id=ga.id
    LEFT JOIN users u ON m.agent_id=u.id`;

// Filtres communs à la liste et au bilan : période, statut, gare, agent, recherche par nom.
function filtres(q) {
  const cond = [];
  const params = [];
  const add = (sql, v) => { params.push(v); cond.push(sql.replace(/\?/g, "$" + params.length)); };
  if (q.from) add("m.date >= ?", q.from);
  if (q.to) add("m.date <= ?", q.to);
  if (q.date) add("m.date = ?", q.date);
  // Mois (1-12) et année : filtres de la page d'ajout, utilisables séparément.
  if (toInt(q.mois)) add("EXTRACT(MONTH FROM m.date) = ?", toInt(q.mois));
  if (toInt(q.annee)) add("EXTRACT(YEAR FROM m.date) = ?", toInt(q.annee));
  if (STATUTS.includes(q.statut)) add("m.statut = ?", q.statut);
  // La gare filtre aussi bien les départs que les arrivées.
  if (toInt(q.gare)) add("(m.gare_depart_id = ? OR m.gare_arrivee_id = ?)", toInt(q.gare));
  if (toInt(q.agent)) add("m.agent_id = ?", toInt(q.agent));
  // Recherche sur le client (ou l'expéditeur / destinataire des anciennes expéditions).
  if (texte(q.nom)) add("(m.expediteur_nom ILIKE ? OR m.destinataire_nom ILIKE ? OR m.client ILIKE ?)", "%" + texte(q.nom) + "%");
  return { where: cond.length ? " WHERE " + cond.join(" AND ") : "", params };
}

// Sans "limit" : toute la liste (simple tableau). Avec "limit" (et "page") : une page
// de résultats + les totaux de toute la sélection, comme pour les passagers.
router.get("/", authMiddleware, LECTURE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const ordre = " ORDER BY m.date DESC, m.id DESC";
  if (req.query.limit === undefined) {
    const r = await pool.query(SELECT_LISTE + where + ordre, params);
    return res.json(r.rows);
  }
  const limit = Math.min(Math.max(toInt(req.query.limit) || 50, 1), 500);
  const page = Math.max(toInt(req.query.page) || 1, 1);
  const [liste, totaux] = await Promise.all([
    pool.query(`${SELECT_LISTE}${where}${ordre} LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params),
    pool.query(
      `SELECT COUNT(*)::int AS total, COALESCE(SUM(m.nombre_colis),0)::int AS colis,
         COALESCE(SUM(m.town),0)::float8 AS town, COALESCE(SUM(m.poids_kg),0)::float8 AS poids, COALESCE(SUM(m.montant),0)::float8 AS montant
       FROM marchandises m${where}`,
      params
    ),
  ]);
  const t = totaux.rows[0];
  res.json({ rows: liste.rows, page, limit, total: t.total, totalColis: t.colis, totalTown: t.town, totalPoids: t.poids, totalMontant: t.montant });
}));

// Bilan d'une période : totaux et répartition par désignation, par zone et par type de marchandise.
// prevFrom / prevTo (optionnels) : période de comparaison, dont on renvoie seulement les totaux.
router.get("/bilan", authMiddleware, LECTURE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const MESURES = `COUNT(*)::int AS expeditions, COALESCE(SUM(m.nombre_colis),0)::int AS colis,
    COALESCE(SUM(m.town),0)::float8 AS town, COALESCE(SUM(m.poids_kg),0)::float8 AS poids, COALESCE(SUM(m.montant),0)::float8 AS montant`;
  const jours = (debut, fin) => Math.round((new Date(fin) - new Date(debut)) / 86400000);

  const totaux = (await pool.query(`SELECT ${MESURES}, MIN(m.date) AS debut, MAX(m.date) AS fin FROM marchandises m${where}`, params)).rows[0];

  // Évolution : par jour, ou par mois dès que la période dépasse deux mois.
  const parMois = totaux.debut && jours(totaux.debut, totaux.fin) > 62;
  // Granularité : choisie par l'admin (?granularite=jour|mois|annee), sinon automatique (jour, ou mois au-delà de deux mois).
  const choix = ["jour", "mois", "annee"].includes(req.query.granularite) ? req.query.granularite : null;
  const granularite = choix || (parMois ? "mois" : "jour");
  const formatDate = { jour: "YYYY-MM-DD", mois: "YYYY-MM", annee: "YYYY" }[granularite];

  // Graphique unique : une ligne par période, gares, zone, type et désignation (le frontend regroupe et filtre).
  const lignes = (await pool.query(
    `SELECT TO_CHAR(m.date,'${formatDate}') AS periode,
       COALESCE(NULLIF(TRIM(m.client),''),'Sans client') AS client,
       COALESCE(gd.nom,'Inconnu') AS depart, COALESCE(ga.nom,'Inconnu') AS arrivee,
       CASE WHEN m.zone IS NULL THEN 'Sans zone' ELSE 'Zone ' || m.zone END AS zone,
       COALESCE(NULLIF(TRIM(m.type_marchandise),''),'Non précisé') AS type,
       COALESCE(NULLIF(TRIM(m.nature),''),'Non précisée') AS designation,
       ${MESURES}
     FROM marchandises m
       LEFT JOIN gares gd ON m.gare_depart_id=gd.id
       LEFT JOIN gares ga ON m.gare_arrivee_id=ga.id${where} GROUP BY 1,2,3,4,5,6,7 ORDER BY 1,2,3,4,5,6,7`, params
  )).rows;

  let precedent = null;
  if (req.query.prevFrom && req.query.prevTo) {
    const f = filtres({ ...req.query, from: req.query.prevFrom, to: req.query.prevTo, date: undefined });
    precedent = (await pool.query(`SELECT ${MESURES} FROM marchandises m${f.where}`, f.params)).rows[0];
  }

  res.json({
    totaux: { expeditions: totaux.expeditions, colis: totaux.colis, town: totaux.town, poids: totaux.poids, montant: totaux.montant },
    precedent,
    lignes,
    granularite,
  });
}));

// Tableau des statistiques (page admin) : une ligne par date, trajet, zone et type de marchandise.
// Le frontend regroupe ensuite les types en colonnes.
router.get("/tableau", authMiddleware, LECTURE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const [lignes, total] = await Promise.all([
    pool.query(
      `SELECT TO_CHAR(m.date,'YYYY-MM-DD') AS date,
         COALESCE(gd.nom,'Inconnu') AS depart, COALESCE(ga.nom,'Inconnu') AS arrivee,
         m.zone, COALESCE(m.type_marchandise,'Non précisé') AS type,
         COALESCE(SUM(m.nombre_colis),0)::int AS colis, COALESCE(SUM(m.town),0)::float8 AS town,
         COALESCE(SUM(m.poids_kg),0)::float8 AS poids, COALESCE(SUM(m.montant),0)::float8 AS montant
       FROM marchandises m
       LEFT JOIN gares gd ON m.gare_depart_id=gd.id
       LEFT JOIN gares ga ON m.gare_arrivee_id=ga.id${where}
       GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`,
      params
    ),
    pool.query(`SELECT COUNT(*)::int AS n, COUNT(DISTINCT m.gare_depart_id)::int AS gares FROM marchandises m${where}`, params),
  ]);
  const types = (await pool.query("SELECT nom FROM types_marchandise WHERE actif ORDER BY id")).rows.map((t) => t.nom);
  res.json({ lignes: lignes.rows, types, enregistrements: total.rows[0].n, gares: total.rows[0].gares });
}));

// L'ajout, la modification et la suppression passent par les factures (routes/factures.js).

module.exports = router;
