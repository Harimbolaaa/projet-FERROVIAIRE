const { HttpError, toInt, texte } = require("./http");
const { prixParDefaut } = require("./prixDefaut");

function classeDeCategorie(categorie) {
  const c = String(categorie || "").toLowerCase();
  if (c.includes("2ème") || c.includes("2eme")) return "2eme";
  return "1ere";
}

async function lireConfigVoyageurs(db) {
  const rows = (await db.query("SELECT cle, valeur FROM parametres_voyageurs")).rows;
  const map = Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
  return {
    capacite_1ere_defaut: Number(map.capacite_1ere_defaut) || 32,
    capacite_2eme_defaut: Number(map.capacite_2eme_defaut) || 80,
    delai_expiration_heures: Number(map.delai_expiration_heures) || 24,
    numero_mvola: map.numero_mvola || "034 00 000 00",
    numero_orange_money: map.numero_orange_money || "032 00 000 00",
    numero_airtel_money: map.numero_airtel_money || "033 00 000 00",
  };
}

async function zoneDuTrajet(db, numDepart, numArrivee) {
  if (!numDepart || !numArrivee) return null;
  const numero = Math.abs(numDepart - numArrivee) + 1;
  const r = await db.query("SELECT id, numero FROM zones WHERE numero <= $1 ORDER BY numero DESC LIMIT 1", [numero]);
  return r.rows[0] ?? null;
}

async function calculerDisponibilite(db, date, tarifIdOrClasse, excludeResId = null) {
  const cfg = await lireConfigVoyageurs(db);
  const departs = (await db.query(
    "SELECT id, TO_CHAR(date,'YYYY-MM-DD') AS date, heure, sens, capacite_1ere, capacite_2eme, statut, notes FROM departs WHERE TO_CHAR(date,'YYYY-MM-DD')=$1 ORDER BY heure, id",
    [date]
  )).rows;
  const depart = departs[0] || null;

  let classe = "1ere";
  if (tarifIdOrClasse === "1ere" || tarifIdOrClasse === "2eme") {
    classe = tarifIdOrClasse;
  } else if (toInt(tarifIdOrClasse)) {
    const t = (await db.query("SELECT * FROM tarifs WHERE id=$1", [toInt(tarifIdOrClasse)])).rows[0];
    if (t) classe = classeDeCategorie(t.categorie);
  }

  const cap1 = depart ? Number(depart.capacite_1ere) : cfg.capacite_1ere_defaut;
  const cap2 = depart ? Number(depart.capacite_2eme) : cfg.capacite_2eme_defaut;

  const resRows = (await db.query(
    "SELECT r.id, r.depart_id, r.nombre_places, r.statut, t.categorie FROM reservations r LEFT JOIN tarifs t ON r.tarif_id=t.id WHERE TO_CHAR(r.date_voyage,'YYYY-MM-DD')=$1 AND r.statut IN ('en_attente','confirmee')",
    [date]
  )).rows;
  const passRows = (await db.query(
    "SELECT p.id, p.nombre, t.categorie FROM passagers p LEFT JOIN tarifs t ON p.tarif_id=t.id WHERE TO_CHAR(p.date,'YYYY-MM-DD')=$1",
    [date]
  )).rows;

  let occRes1 = 0;
  let occRes2 = 0;
  for (const r of resRows) {
    if (excludeResId && Number(r.id) === Number(excludeResId)) continue;
    if (classeDeCategorie(r.categorie) === "2eme") occRes2 += Number(r.nombre_places) || 0;
    else occRes1 += Number(r.nombre_places) || 0;
  }

  let occPass1 = 0;
  let occPass2 = 0;
  for (const p of passRows) {
    if (classeDeCategorie(p.categorie) === "2eme") occPass2 += Number(p.nombre) || 0;
    else occPass1 += Number(p.nombre) || 0;
  }

  const occ1 = occRes1 + occPass1;
  const occ2 = occRes2 + occPass2;
  const rest1 = Math.max(0, cap1 - occ1);
  const rest2 = Math.max(0, cap2 - occ2);

  return {
    date,
    depart,
    statut_depart: depart ? depart.statut : "ouvert",
    capacite_1ere: cap1,
    capacite_2eme: cap2,
    reservees_1ere: occRes1,
    reservees_2eme: occRes2,
    vendues_1ere: occPass1,
    vendues_2eme: occPass2,
    occupees_1ere: occ1,
    occupees_2eme: occ2,
    restantes_1ere: rest1,
    restantes_2eme: rest2,
    classe,
    capacite_classe: classe === "2eme" ? cap2 : cap1,
    restantes_classe: classe === "2eme" ? rest2 : rest1,
  };
}

async function trouverOuCreerClient(db, { nom, telephone, numero_cin, type_client }) {
  const tel = texte(telephone);
  const nomPropre = texte(nom);
  if (!nomPropre) return null;
  if (tel) {
    const exist = (await db.query(
      "SELECT id, nom, telephone, numero_cin, email, type_client FROM clients WHERE TRIM(telephone)=TRIM($1) ORDER BY id DESC LIMIT 1",
      [tel]
    )).rows[0];
    if (exist) return exist.id;
  }
  const typeVal = type_client === "non_resident" ? "non_resident" : "resident";
  const created = (await db.query(
    "INSERT INTO clients (nom, telephone, numero_cin, email, type_client, date_naissance, notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
    [nomPropre, tel, texte(numero_cin), null, typeVal, null, null]
  )).rows[0];
  return created?.id || null;
}

async function genererReference(db, dateVoyage) {
  const count = Number((await db.query(
    "SELECT COUNT(*)::int AS n FROM reservations WHERE TO_CHAR(date_voyage,'YYYY-MM-DD')=$1",
    [dateVoyage]
  )).rows[0]?.n || 0);
  const ymd = dateVoyage.replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `RES-${ymd}-${String(count + 1).padStart(3, "0")}-${suffix}`;
}

const MODES_PAIEMENT_MOBILE = ["mvola", "orange_money", "airtel_money"];
const MODES_PAIEMENT_TOUS = ["especes", ...MODES_PAIEMENT_MOBILE];

function normaliserModePaiement(v, defaut = "especes") {
  const s = String(v || "").trim().toLowerCase();
  if (!s) return defaut;
  if (MODES_PAIEMENT_TOUS.includes(s)) return s;
  return null;
}

async function verifierReferenceUnique(db, referencePaiement, excludeResId = null) {
  if (!referencePaiement) return;
  const dup = (await db.query(
    "SELECT id FROM reservations WHERE reference_paiement IS NOT NULL AND LOWER(TRIM(reference_paiement))=LOWER(TRIM($1)) AND statut NOT IN ('annulee','expiree') AND id <> $2 LIMIT 1",
    [referencePaiement, Number(excludeResId) || 0]
  )).rows[0];
  if (dup) {
    throw new HttpError(409, "Cette référence de transaction Mobile Money est déjà utilisée sur une autre réservation active.");
  }
}

async function preparerReservation(db, body, { source = "guichet", excludeResId = null, estModification = false } = {}) {
  const dateVoyage = String(body.date_voyage || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVoyage)) {
    throw new HttpError(400, "La date de voyage est obligatoire.");
  }
  const nomClient = texte(body.nom_client);
  if (!nomClient) throw new HttpError(400, "Le nom du client est obligatoire.");
  const telephone = texte(body.telephone);
  if (!telephone) throw new HttpError(400, "Le numéro de téléphone est obligatoire.");

  const departId = toInt(body.gare_depart_id);
  const arriveeId = toInt(body.gare_arrivee_id);
  if (!departId || !arriveeId) throw new HttpError(400, "Choisissez la gare de départ et la gare d'arrivée.");
  if (departId === arriveeId) throw new HttpError(400, "La gare de départ et la gare d'arrivée doivent être différentes.");

  const nombrePlaces = body.nombre_places === "" || body.nombre_places == null ? 1 : toInt(body.nombre_places);
  if (!nombrePlaces || nombrePlaces < 1) {
    throw new HttpError(400, "Le nombre de places doit être un entier d'au moins 1.");
  }

  const gares = (await db.query(
    "SELECT g.id, z.numero FROM gares g LEFT JOIN zones z ON g.zone_id=z.id WHERE g.id = ANY($1)",
    [[departId, arriveeId]]
  )).rows;
  const departGare = gares.find((g) => g.id === departId);
  const arriveeGare = gares.find((g) => g.id === arriveeId);
  if (!departGare || !arriveeGare) throw new HttpError(400, "Gare introuvable.");

  const zone = await zoneDuTrajet(db, departGare.numero, arriveeGare.numero);
  const zoneId = zone?.id ?? null;

  const tarifDemande = (await db.query("SELECT * FROM tarifs WHERE id=$1", [toInt(body.tarif_id)])).rows[0];
  if (!tarifDemande) throw new HttpError(400, "Choisissez une catégorie de billet.");

  const tarif = (await db.query(
    `SELECT * FROM tarifs
     WHERE LOWER(categorie)=LOWER($1) AND actif AND (zone_id=$2 OR zone_id IS NULL)
     ORDER BY (zone_id IS NULL), id LIMIT 1`,
    [tarifDemande.categorie, zoneId]
  )).rows[0] || tarifDemande;

  const prixUnitaire = Number(tarif.montant) > 0 ? Number(tarif.montant) : prixParDefaut(tarif.categorie, zone?.numero);
  if (!(prixUnitaire > 0)) {
    throw new HttpError(400, `Aucun prix défini pour « ${tarif.categorie} »${zone ? ` en zone ${zone.numero}` : ""}.`);
  }

  const montantTotal = prixUnitaire * nombrePlaces;
  const enLigneCreation = source === "en_ligne" && !estModification;

  let modePaiement = normaliserModePaiement(body.mode_paiement, enLigneCreation ? "" : "especes");
  if (enLigneCreation) {
    if (!MODES_PAIEMENT_MOBILE.includes(modePaiement)) {
      throw new HttpError(400, "Choisissez un mode de paiement Mobile Money (MVola, Orange Money ou Airtel Money).");
    }
  } else if (!modePaiement) {
    throw new HttpError(400, "Mode de paiement invalide.");
  }

  const acompteBrut = body.acompte === "" || body.acompte == null ? (enLigneCreation ? NaN : 0) : Number(body.acompte);
  if (!Number.isFinite(acompteBrut) || acompteBrut < 0 || acompteBrut > montantTotal) {
    throw new HttpError(400, "Le montant d'avance doit être compris entre 0 et le montant total.");
  }

  if (enLigneCreation) {
    const dixPourCent = Math.floor(montantTotal * 0.10);
    if (acompteBrut * 10 <= montantTotal) {
      throw new HttpError(
        400,
        `Le montant d'avance doit être strictement supérieur à 10% du total (plus de ${dixPourCent.toLocaleString("fr-FR")} Ar).`
      );
    }
  }

  const referencePaiement = texte(body.reference_paiement);
  if (enLigneCreation) {
    if (!referencePaiement || referencePaiement.length < 4 || referencePaiement.length > 80) {
      throw new HttpError(400, "La référence de transaction Mobile Money est obligatoire (4 à 80 caractères).");
    }
  } else if (referencePaiement && referencePaiement.length > 80) {
    throw new HttpError(400, "La référence de transaction ne doit pas dépasser 80 caractères.");
  }

  await verifierReferenceUnique(db, referencePaiement, excludeResId);

  let paiementVerifie = false;
  if (estModification) {
    paiementVerifie = body.paiement_verifie !== undefined
      ? Boolean(body.paiement_verifie)
      : (modePaiement === "especes" ? acompteBrut > 0 : false);
  } else if (source === "guichet") {
    paiementVerifie = modePaiement === "especes" ? acompteBrut > 0 : Boolean(body.paiement_verifie ?? (referencePaiement && acompteBrut > 0));
  }

  // Vérification de disponibilité des places sur le départ du jour
  const dispo = await calculerDisponibilite(db, dateVoyage, tarif.id, excludeResId);
  if (dispo.depart && ["annule", "parti", "complet"].includes(dispo.depart.statut)) {
    throw new HttpError(409, `Le départ du ${dateVoyage} est actuellement marqué « ${dispo.depart.statut} ».`);
  }
  if (nombrePlaces > dispo.restantes_classe) {
    throw new HttpError(
      409,
      `Capacité insuffisante pour cette classe (${dispo.restantes_classe} place(s) restante(s) sur ${dispo.capacite_classe} le ${dateVoyage}).`
    );
  }

  const cfg = await lireConfigVoyageurs(db);
  const heureDepart = texte(body.heure_depart) || dispo.depart?.heure?.slice(0, 5) || "07:00";
  const billet = ["FIXE", "PPS"].includes(body.billet) ? body.billet : "FIXE";
  const typeClient = String(tarif.categorie || "").toLowerCase().includes("non résident") ? "non_resident" : "resident";

  const clientId = toInt(body.client_id) || await trouverOuCreerClient(db, {
    nom: nomClient,
    telephone,
    numero_cin: body.numero_cin,
    type_client: typeClient,
  });

  const expDate = new Date(Date.now() + cfg.delai_expiration_heures * 3600 * 1000).toISOString();

  return {
    clientId,
    nomClient,
    telephone,
    numeroCin: texte(body.numero_cin),
    dateVoyage,
    heureDepart,
    departId: dispo.depart?.id ?? null,
    gareDepartId: departId,
    gareArriveeId: arriveeId,
    zoneId,
    tarifId: tarif.id,
    billet,
    nombrePlaces,
    prixUnitaire,
    montantTotal,
    acompte: acompteBrut,
    modePaiement,
    referencePaiement,
    paiementVerifie,
    statut: source === "guichet" && acompteBrut > 0 ? "confirmee" : (body.confirmee ? "confirmee" : "en_attente"),
    source,
    dateExpiration: expDate,
    notes: texte(body.notes),
  };
}

module.exports = {
  MODES_PAIEMENT_MOBILE,
  MODES_PAIEMENT_TOUS,
  normaliserModePaiement,
  verifierReferenceUnique,
  classeDeCategorie,
  lireConfigVoyageurs,
  calculerDisponibilite,
  trouverOuCreerClient,
  genererReference,
  preparerReservation,
};
