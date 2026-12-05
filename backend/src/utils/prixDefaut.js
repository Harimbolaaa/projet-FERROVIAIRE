// Grille tarifaire FCE : prix unitaire (en Ar) par catégorie et par zone du trajet.
// Elle sert de valeur de départ pour les tarifs de Paramètres (voir initSchema dans db.js) et de
// prix par défaut tant qu'aucun prix n'est renseigné dans Paramètres. Seul l'admin modifie les prix.
const PRIX_DEFAUT = {
  "1ère classe":              { 1: 12500, 2: 20000, 3: 30000 },
  "Réservation Résident":     { 1: 20000, 2: 30000, 3: 50000 },
  "Réservation Non Résident": { 1: 70000, 2: 80000, 3: 90000 },
};

// La 2ème classe n'a pas de prix propre : 1ère classe moins 5 000 Ar, dans la même zone.
const CATEGORIE_2EME = "2ème classe";
const REDUCTION_2EME = 5000;

const cle = (categorie) => String(categorie || "").trim().toLowerCase();

// Prix unitaire par défaut d'une catégorie pour un numéro de zone (0 si inconnu).
function prixParDefaut(categorie, zoneNumero) {
  const c = cle(categorie);
  const entree = Object.entries(PRIX_DEFAUT).find(([nom]) => cle(nom) === c);
  if (entree) return Number(entree[1][zoneNumero]) || 0;
  if (c === cle(CATEGORIE_2EME)) {
    const premiere = prixParDefaut("1ère classe", zoneNumero);
    return premiere > 0 ? Math.max(premiere - REDUCTION_2EME, 0) : 0;
  }
  return 0;
}

// Table complète { catégorie: { zone: prix } }, envoyée au frontend pour l'écran de saisie.
function tableDefauts() {
  const table = {};
  Object.keys(PRIX_DEFAUT).forEach((nom) => {
    table[nom] = {};
    Object.keys(PRIX_DEFAUT[nom]).forEach((z) => { table[nom][z] = prixParDefaut(nom, z); });
  });
  table[CATEGORIE_2EME] = {};
  Object.keys(PRIX_DEFAUT["1ère classe"]).forEach((z) => { table[CATEGORIE_2EME][z] = prixParDefaut(CATEGORIE_2EME, z); });
  return table;
}

module.exports = { prixParDefaut, tableDefauts, PRIX_DEFAUT };
