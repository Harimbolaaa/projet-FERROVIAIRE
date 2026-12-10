const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const { prixParDefaut } = require("../utils/prixDefaut");
const router = express.Router();

// Billets voyageurs, tarifs et zones : réservés au caissier et à l'admin.
const ROLES_CAISSE = requireRole("caissier", "admin");

const SELECT_LISTE = `SELECT p.id, TO_CHAR(p.date,'YYYY-MM-DD') AS date, p.heure,
    p.nom_passager, p.telephone, p.billet,
    p.gare_depart_id, p.gare_arrivee_id, p.zone_id, p.tarif_id,
    p.nombre, p.montant, p.caissier_id, p.created_at,
    gd.nom AS gare_depart_nom, gd.code AS gare_depart_code,
    ga.nom AS gare_arrivee_nom, ga.code AS gare_arrivee_code,
    z.numero AS zone_numero, t.categorie AS tarif_categorie,
    COALESCE(u.nom, u.username) AS caissier_nom
    FROM passagers p
    LEFT JOIN gares gd ON p.gare_depart_id=gd.id
    LEFT JOIN gares ga ON p.gare_arrivee_id=ga.id
    LEFT JOIN zones z ON p.zone_id=z.id
    LEFT JOIN tarifs t ON p.tarif_id=t.id
    LEFT JOIN users u ON p.caissier_id=u.id`;

// Filtres communs à la liste et à ses totaux.
function filtres(q) {
  const cond = [];
  const params = [];
  const add = (sql, v) => { params.push(v); cond.push(sql.replace("?", "$" + params.length)); };
  if (q.from) add("p.date >= ?", q.from);
  if (q.to) add("p.date <= ?", q.to);
  if (q.date) add("p.date = ?", q.date);
  if (toInt(q.zone)) add("p.zone_id = ?", toInt(q.zone));
  if (toInt(q.caissier)) add("p.caissier_id = ?", toInt(q.caissier));
  // Recherche sur le nom du passager ou sur son numéro de téléphone.
  if (texte(q.nom)) {
    params.push("%" + texte(q.nom) + "%");
    cond.push(`(p.nom_passager ILIKE $${params.length} OR p.telephone ILIKE $${params.length})`);
  }
  return { where: cond.length ? " WHERE " + cond.join(" AND ") : "", params };
}

// Sans "limit" : toute la liste (ancien format, un simple tableau).
// Avec "limit" (et "page") : une page de résultats + les totaux de toute la sélection.
router.get("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const { where, params } = filtres(req.query);
  const ordre = " ORDER BY p.date DESC, p.id DESC";
  if (req.query.limit === undefined) {
    const r = await pool.query(SELECT_LISTE + where + ordre, params);
    return res.json(r.rows);
  }
  const limit = Math.min(Math.max(toInt(req.query.limit) || 50, 1), 500);
  const page = Math.max(toInt(req.query.page) || 1, 1);
  const [liste, totaux] = await Promise.all([
    pool.query(`${SELECT_LISTE}${where}${ordre} LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params),
    pool.query(
      `SELECT COUNT(*)::int AS total, COALESCE(SUM(p.nombre),0)::int AS passagers, COALESCE(SUM(p.montant),0)::float8 AS montant
       FROM passagers p${where}`,
      params
    ),
  ]);
  const t = totaux.rows[0];
  res.json({ rows: liste.rows, page, limit, total: t.total, totalPassagers: t.passagers, totalMontant: t.montant });
}));

// Historique unifié pour le caissier :
// - "ajout"    : billets insérés directement depuis le menu Ajout (passagers sans réservation liée)
// - "en_ligne" : clients ayant réservé en ligne (table reservations, source='en_ligne')
// - "guichet"  : clients ayant réservé au guichet (table reservations, source='guichet')
// - "tous"     : ensemble des trois origines sans doublon sur les réservations converties
router.get("/historique", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const origine = ["tous", "en_ligne", "ajout", "guichet"].includes(req.query.origine)
    ? req.query.origine
    : "tous";
  const statutFilter = ["en_attente", "confirmee", "convertie", "annulee", "expiree"].includes(req.query.statut)
    ? req.query.statut
    : "";
  const caissierId = toInt(req.query.caissier);
  const limit = Math.min(Math.max(toInt(req.query.limit) || 15, 1), 500);
  const page = Math.max(toInt(req.query.page) || 1, 1);

  const passFiltres = filtres({
    from: req.query.from,
    to: req.query.to,
    nom: req.query.nom,
  });

  const resCond = [];
  const resParams = [];
  const addRes = (sql, v) => {
    resParams.push(v);
    resCond.push(sql.replace(/\?/g, "$" + resParams.length));
  };
  if (req.query.from) addRes("r.date_voyage >= ?", req.query.from);
  if (req.query.to) addRes("r.date_voyage <= ?", req.query.to);
  if (statutFilter) addRes("r.statut = ?", statutFilter);
  if (texte(req.query.nom)) {
    addRes(
      "(r.nom_client ILIKE ? OR r.telephone ILIKE ? OR r.reference ILIKE ? OR r.reference_paiement ILIKE ?)",
      "%" + texte(req.query.nom) + "%"
    );
  }
  const resWhere = resCond.length ? " WHERE " + resCond.join(" AND ") : "";

  const SELECT_RES = `SELECT r.id, r.reference, r.client_id, r.nom_client, r.telephone, r.numero_cin,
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

  const [passRes, resRes, linkedRes] = await Promise.all([
    pool.query(`${SELECT_LISTE}${passFiltres.where} ORDER BY p.date DESC, p.id DESC`, passFiltres.params),
    pool.query(`${SELECT_RES}${resWhere} ORDER BY r.date_voyage DESC, r.id DESC`, resParams),
    pool.query("SELECT passager_id FROM reservations WHERE passager_id IS NOT NULL"),
  ]);

  const linkedPassagerIds = new Set(linkedRes.rows.map((x) => Number(x.passager_id)));
  const passagerById = new Map(passRes.rows.map((p) => [Number(p.id), p]));

  let allItems = [];

  if (!statutFilter) {
    for (const p of passRes.rows) {
      if (linkedPassagerIds.has(Number(p.id))) continue;
      allItems.push({
        uid: `ajout-${p.id}`,
        id: p.id,
        origine: "ajout",
        reference: null,
        date: p.date ? String(p.date).slice(0, 10) : "",
        heure: p.heure ? String(p.heure).slice(0, 5) : "",
        nom_client: p.nom_passager || "-",
        telephone: p.telephone || "",
        numero_cin: null,
        gare_depart_nom: p.gare_depart_nom,
        gare_arrivee_nom: p.gare_arrivee_nom,
        zone_numero: p.zone_numero,
        tarif_categorie: p.tarif_categorie,
        billet: p.billet || "FIXE",
        nombre: Number(p.nombre) || 1,
        montant: Number(p.montant) || 0,
        acompte: Number(p.montant) || 0,
        prix_unitaire: (Number(p.montant) || 0) / Math.max(1, Number(p.nombre) || 1),
        mode_paiement: "especes",
        reference_paiement: null,
        paiement_verifie: true,
        statut: "billet_direct",
        caissier_id: p.caissier_id,
        caissier_nom: p.caissier_nom || null,
        created_at: p.created_at,
        raw_passager: p,
      });
    }
  }

  for (const r of resRes.rows) {
    const linkedP = r.passager_id ? passagerById.get(Number(r.passager_id)) : null;
    const effectiveCaissierId = r.agent_id || linkedP?.caissier_id || null;
    const effectiveCaissierNom = r.agent_nom || linkedP?.caissier_nom || null;
    allItems.push({
      uid: `res-${r.id}`,
      id: r.id,
      passager_id: r.passager_id || null,
      origine: r.source === "en_ligne" ? "en_ligne" : "guichet",
      reference: r.reference,
      date: r.date_voyage ? String(r.date_voyage).slice(0, 10) : "",
      heure: r.heure_depart ? String(r.heure_depart).slice(0, 5) : "",
      nom_client: r.nom_client || "-",
      telephone: r.telephone || "",
      numero_cin: r.numero_cin || null,
      gare_depart_nom: r.gare_depart_nom,
      gare_arrivee_nom: r.gare_arrivee_nom,
      zone_numero: r.zone_numero,
      tarif_categorie: r.tarif_categorie,
      billet: r.billet || "FIXE",
      nombre: Number(r.nombre_places) || 1,
      montant: Number(r.montant_total) || 0,
      acompte: Number(r.acompte) || 0,
      prix_unitaire: Number(r.prix_unitaire) || 0,
      mode_paiement: r.mode_paiement || "especes",
      reference_paiement: r.reference_paiement || null,
      paiement_verifie: Boolean(r.paiement_verifie),
      statut: r.statut,
      caissier_id: effectiveCaissierId,
      caissier_nom: effectiveCaissierNom,
      notes: r.notes || null,
      created_at: r.created_at,
      raw_reservation: r,
    });
  }

  if (caissierId) {
    allItems = allItems.filter((item) => Number(item.caissier_id) === caissierId);
  }

  const counts = {
    tous: allItems.length,
    en_ligne: allItems.filter((x) => x.origine === "en_ligne").length,
    ajout: allItems.filter((x) => x.origine === "ajout").length,
    guichet: allItems.filter((x) => x.origine === "guichet").length,
  };

  const filtered = origine === "tous" ? allItems : allItems.filter((x) => x.origine === origine);

  filtered.sort((a, b) => {
    const cmpDate = String(b.date || "").localeCompare(String(a.date || ""));
    if (cmpDate !== 0) return cmpDate;
    const cmpHeure = String(b.heure || "").localeCompare(String(a.heure || ""));
    if (cmpHeure !== 0) return cmpHeure;
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });

  const inclureAnnulees = statutFilter === "annulee" || statutFilter === "expiree";
  let totalPassagers = 0;
  let totalMontant = 0;
  let totalEncaisse = 0;
  for (const item of filtered) {
    if (!inclureAnnulees && (item.statut === "annulee" || item.statut === "expiree")) continue;
    totalPassagers += Number(item.nombre) || 0;
    totalMontant += Number(item.montant) || 0;
    totalEncaisse += Number(item.acompte) || 0;
  }

  const rows = filtered.slice((page - 1) * limit, page * limit);
  res.json({
    rows,
    page,
    limit,
    total: filtered.length,
    totalPassagers,
    totalMontant,
    totalEncaisse,
    counts,
  });
}));

// Dernier nom enregistré pour un numéro de téléphone (sert à pré-remplir le nom à la saisie).
router.get("/telephone/:tel", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const r = await pool.query(
    "SELECT nom_passager FROM passagers WHERE telephone=$1 AND nom_passager IS NOT NULL ORDER BY id DESC LIMIT 1",
    [req.params.tel.trim()]
  );
  res.json({ nom_passager: r.rows[0]?.nom_passager || null });
}));

// Zone tarifaire d'un trajet = nombre de zones traversées : |zone départ − zone arrivée| + 1.
// Si aucune zone ne porte ce numéro, on prend la plus haute zone existante en dessous.
// (La même règle est appliquée côté frontend, dans utils/tarifs.js, pour l'affichage.)
async function zoneDuTrajet(numDepart, numArrivee) {
  if (!numDepart || !numArrivee) return null;
  const numero = Math.abs(numDepart - numArrivee) + 1;
  const r = await pool.query("SELECT id, numero FROM zones WHERE numero <= $1 ORDER BY numero DESC LIMIT 1", [numero]);
  return r.rows[0] ?? null;
}

// Contrôle une vente reçue et renvoie les valeurs à enregistrer.
async function lireVente(body) {
  const date = String(body.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "La date est obligatoire.");

  const departId = toInt(body.gare_depart_id);
  const arriveeId = toInt(body.gare_arrivee_id);
  if (!departId || !arriveeId) throw new HttpError(400, "Choisissez la gare de départ et la gare d'arrivée.");
  if (departId === arriveeId) throw new HttpError(400, "La gare de départ et la gare d'arrivée doivent être différentes.");

  const nombre = body.nombre === "" || body.nombre == null ? 1 : toInt(body.nombre);
  if (!nombre || nombre < 1) throw new HttpError(400, "Le nombre de passagers doit être un entier d'au moins 1.");

  const gares = (await pool.query(
    "SELECT g.id, z.numero FROM gares g LEFT JOIN zones z ON g.zone_id=z.id WHERE g.id = ANY($1)",
    [[departId, arriveeId]]
  )).rows;
  const depart = gares.find((g) => g.id === departId);
  const arrivee = gares.find((g) => g.id === arriveeId);
  if (!depart || !arrivee) throw new HttpError(400, "Gare introuvable.");

  // La zone est toujours recalculée ici à partir des gares. Si une gare n'a pas de zone,
  // la vente est quand même enregistrée, sans zone (au lieu d'échouer comme avant).
  const zone = await zoneDuTrajet(depart.numero, arrivee.numero);
  const zoneId = zone?.id ?? null;

  const tarifDemande = (await pool.query("SELECT * FROM tarifs WHERE id=$1", [toInt(body.tarif_id)])).rows[0];
  if (!tarifDemande) throw new HttpError(400, "Choisissez une catégorie.");
  // Tarif réellement appliqué : celui de la catégorie pour la zone du trajet, sinon le tarif "Global".
  const tarif = (await pool.query(
    `SELECT * FROM tarifs
     WHERE LOWER(categorie)=LOWER($1) AND actif AND (zone_id=$2 OR zone_id IS NULL)
     ORDER BY (zone_id IS NULL), id LIMIT 1`,
    [tarifDemande.categorie, zoneId]
  )).rows[0] || tarifDemande;

  // Le montant n'est jamais saisi : il est calculé à partir de la catégorie et de la zone du trajet,
  // soit prix unitaire × nombre de passagers. Prix unitaire : celui de Paramètres (renseigné par l'admin),
  // sinon le prix de la grille FCE pour la catégorie et la zone.
  const prixUnitaire = Number(tarif.montant) > 0 ? Number(tarif.montant) : prixParDefaut(tarif.categorie, zone?.numero);
  if (!(prixUnitaire > 0)) {
    throw new HttpError(400, `Aucun prix défini pour « ${tarif.categorie} »${zone ? ` en zone ${zone.numero}` : " (zone du trajet inconnue)"} : contactez l'administrateur.`);
  }
  const montant = prixUnitaire * nombre;

  return [
    date, texte(body.heure), texte(body.nom_passager), texte(body.telephone),
    departId, arriveeId, zoneId, tarif.id, texte(body.billet), nombre, montant,
  ];
}

router.post("/", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const vals = await lireVente(req.body);
  const { trouverOuCreerClient } = require("../utils/reservationService");
  const clientId = toInt(req.body.client_id) || (vals[2] && vals[3]
    ? await trouverOuCreerClient(pool, { nom: vals[2], telephone: vals[3] })
    : null);
  const r = await pool.query(
    `INSERT INTO passagers (date,heure,nom_passager,telephone,gare_depart_id,gare_arrivee_id,zone_id,tarif_id,billet,nombre,montant,caissier_id,client_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [...vals, req.user.id, clientId]
  );
  res.json({ ...r.rows[0], message: "Ajout réussi" });
}));

router.put("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const r = await pool.query(
    `UPDATE passagers SET date=$1,heure=$2,nom_passager=$3,telephone=$4,gare_depart_id=$5,gare_arrivee_id=$6,zone_id=$7,tarif_id=$8,billet=$9,nombre=$10,montant=$11 WHERE id=$12 RETURNING *`,
    [...(await lireVente(req.body)), toInt(req.params.id)]
  );
  if (!r.rows.length) throw new HttpError(404, "Enregistrement introuvable.");
  res.json({ ...r.rows[0], message: "Modification réussie" });
}));

router.delete("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const r = await pool.query("DELETE FROM passagers WHERE id=$1", [toInt(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, "Enregistrement introuvable.");
  res.json({ ok: true, message: "Suppression réussie" });
}));

module.exports = router;
