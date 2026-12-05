const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { wrap, toInt } = require("../utils/http");
const router = express.Router();

// Billets voyageurs, tarifs et zones : réservés au caissier et à l'admin.
const ROLES_CAISSE = requireRole("caissier", "admin");

// Les agrégations sont faites par PostgreSQL : le navigateur ne reçoit que les
// totaux, même quand la période couvre des milliers d'enregistrements.

const JOINTURES = `FROM passagers p
    LEFT JOIN gares gd ON p.gare_depart_id=gd.id
    LEFT JOIN gares ga ON p.gare_arrivee_id=ga.id
    LEFT JOIN zones z ON p.zone_id=z.id
    LEFT JOIN tarifs t ON p.tarif_id=t.id
    LEFT JOIN users u ON p.caissier_id=u.id`;

const MESURES = `COALESCE(SUM(p.nombre),0)::int AS passagers,
    COALESCE(SUM(p.montant),0)::float8 AS montant,
    COUNT(*)::int AS reservations`;

// Filtres communs : période (from / to, inclus) et caissier.
function filtres({ from, to, caissier }) {
  const cond = [];
  const params = [];
  if (from) { params.push(from); cond.push(`p.date >= $${params.length}`); }
  if (to) { params.push(to); cond.push(`p.date <= $${params.length}`); }
  if (toInt(caissier)) { params.push(toInt(caissier)); cond.push(`p.caissier_id = $${params.length}`); }
  return { where: cond.length ? " WHERE " + cond.join(" AND ") : "", params };
}

const jours = (debut, fin) => Math.round((new Date(fin) - new Date(debut)) / 86400000);

// Bilan d'une période : totaux, répartitions et évolution dans le temps.
// prevFrom / prevTo (optionnels) : période de comparaison, dont on renvoie seulement les totaux.
router.get("/bilan", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const groupe = (expr, ordre = "1") =>
    pool.query(`SELECT ${expr} AS name, ${MESURES} ${JOINTURES}${where} GROUP BY 1 ORDER BY ${ordre}`, params).then((r) => r.rows);

  const totaux = (await pool.query(
    `SELECT ${MESURES}, COUNT(DISTINCT p.gare_depart_id)::int AS gares, MIN(p.date) AS debut, MAX(p.date) AS fin
     FROM passagers p${where}`,
    params
  )).rows[0];

  // Évolution : par jour, ou par mois dès que la période dépasse deux mois.
  const parMois = totaux.debut && jours(totaux.debut, totaux.fin) > 62;
  // Granularité : choisie par l'admin (?granularite=jour|mois|annee), sinon automatique (jour, ou mois au-delà de deux mois).
  const choix = ["jour", "mois", "annee"].includes(req.query.granularite) ? req.query.granularite : null;
  const granularite = choix || (parMois ? "mois" : "jour");
  const formatDate = { jour: "YYYY-MM-DD", mois: "YYYY-MM", annee: "YYYY" }[granularite];

  const [parGareDepart, parGareArrivee, parZone, parCategorie, parCaissier, evolution] = await Promise.all([
    groupe("COALESCE(gd.nom,'Inconnu')"),
    groupe("COALESCE(ga.nom,'Inconnu')"),
    pool.query(
      `SELECT CASE WHEN z.numero IS NULL THEN 'Sans zone' ELSE 'Zone ' || z.numero END AS name, ${MESURES}
       ${JOINTURES}${where} GROUP BY z.numero ORDER BY z.numero NULLS LAST`,
      params
    ).then((r) => r.rows),
    groupe("COALESCE(t.categorie,'Sans catégorie')"),
    groupe("COALESCE(u.nom, u.username, 'Inconnu')"),
    groupe(`TO_CHAR(p.date,'${formatDate}')`),
  ]);

  // Graphique unifié de l'admin (?detail=1) : une ligne par période, gares, zone et catégorie.
  // Le frontend regroupe et filtre ensuite ces lignes.
  let lignes;
  if (req.query.detail) {
    lignes = (await pool.query(
      `SELECT TO_CHAR(p.date,'${formatDate}') AS periode,
         COALESCE(gd.nom,'Inconnu') AS depart, COALESCE(ga.nom,'Inconnu') AS arrivee,
         CASE WHEN z.numero IS NULL THEN 'Sans zone' ELSE 'Zone ' || z.numero END AS zone,
         COALESCE(t.categorie,'Sans catégorie') AS categorie,
         ${MESURES}
       ${JOINTURES}${where} GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`,
      params
    )).rows;
  }

  let precedent = null;
  if (req.query.prevFrom && req.query.prevTo) {
    const f = filtres({ from: req.query.prevFrom, to: req.query.prevTo, caissier: req.query.caissier });
    precedent = (await pool.query(`SELECT ${MESURES} FROM passagers p${f.where}`, f.params)).rows[0];
  }

  res.json({
    totaux: { reservations: totaux.reservations, passagers: totaux.passagers, montant: totaux.montant, gares: totaux.gares },
    precedent,
    parGareDepart, parGareArrivee, parZone, parCategorie, parCaissier,
    evolution,
    lignes,
    granularite,
  });
}));

// Tableau des statistiques (page admin) : une ligne par date, trajet, billet et catégorie.
// Le frontend regroupe ensuite les catégories en colonnes.
router.get("/tableau", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const [lignes, categories, total] = await Promise.all([
    pool.query(
      `SELECT TO_CHAR(p.date,'YYYY-MM-DD') AS date,
         COALESCE(gd.nom,'Inconnu') AS depart, COALESCE(ga.nom,'Inconnu') AS arrivee,
         MAX(z.numero) AS zone_numero,
         CASE WHEN p.billet='PPS' THEN 'PPS' ELSE 'FIXE' END AS billet,
         COALESCE(t.categorie,'Sans catégorie') AS categorie,
         COALESCE(SUM(p.nombre),0)::int AS nombre, COALESCE(SUM(p.montant),0)::float8 AS montant
       ${JOINTURES}${where}
       GROUP BY 1,2,3,5,6 ORDER BY 1,2,3,5`,
      params
    ),
    // Colonnes du tableau : les catégories en vente, dans l'ordre de leur création.
    pool.query("SELECT categorie FROM tarifs WHERE actif GROUP BY categorie ORDER BY MIN(id)"),
    pool.query(`SELECT COUNT(*)::int AS n, COUNT(DISTINCT p.gare_depart_id)::int AS gares FROM passagers p${where}`, params),
  ]);
  res.json({
    lignes: lignes.rows,
    categories: categories.rows.map((c) => c.categorie),
    enregistrements: total.rows[0].n,
    gares: total.rows[0].gares,
  });
}));

module.exports = router;
