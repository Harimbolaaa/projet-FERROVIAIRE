// Règles de tarification utilisées par l'écran de saisie.
// Le backend applique les mêmes règles à l'enregistrement (backend/src/routes/passagers.js).

// Zone tarifaire d'un trajet = nombre de zones traversées : |zone départ − zone arrivée| + 1.
// Si aucune zone ne porte ce numéro, on prend la plus haute zone existante en dessous.
// Renvoie null si l'une des deux gares n'a pas de zone.
export function zoneDuTrajet(gareDepart, gareArrivee, zones) {
  if (!gareDepart?.zone_numero || !gareArrivee?.zone_numero) return null;
  const numero = Math.abs(gareDepart.zone_numero - gareArrivee.zone_numero) + 1;
  return zones
    .filter((z) => Number(z.numero) <= numero)
    .sort((a, b) => b.numero - a.numero)[0] || null;
}

const cle = (categorie) => String(categorie || "").trim().toLowerCase();

// Tarifs proposés pour une zone : une seule ligne par catégorie.
// Le prix propre à la zone passe avant le prix "Global" (tarif sans zone).
// "garder" = id d'un tarif à proposer même s'il est désactivé (modification d'une ancienne vente).
export function tarifsPourZone(tarifs, zoneId, garder) {
  const parCategorie = new Map();
  tarifs.forEach((t) => {
    if (t.actif === false && String(t.id) !== String(garder)) return;
    if (t.zone_id && String(t.zone_id) !== String(zoneId || "")) return;
    const actuel = parCategorie.get(cle(t.categorie));
    if (!actuel || (!actuel.zone_id && t.zone_id)) parCategorie.set(cle(t.categorie), t);
  });
  return [...parCategorie.values()];
}

// Retrouve, dans la liste d'une zone, le tarif de la même catégorie qu'un tarif déjà choisi.
export function memeCategorie(tarifs, disponibles, tarifId) {
  const choisi = tarifs.find((t) => String(t.id) === String(tarifId));
  if (!choisi) return null;
  return disponibles.find((t) => cle(t.categorie) === cle(choisi.categorie)) || null;
}

// Prix unitaire d'un tarif pour un trajet : le prix de Paramètres s'il existe,
// sinon le prix par défaut de la catégorie pour la zone (table reçue de /tarifs/defaut).
// Renvoie 0 si aucun prix n'est connu.
export function prixUnitaire(tarif, zone, defauts) {
  if (!tarif) return 0;
  if (Number(tarif.montant) > 0) return Number(tarif.montant);
  const parZone = Object.entries(defauts || {}).find(([nom]) => cle(nom) === cle(tarif.categorie))?.[1];
  return Number(parZone?.[zone?.numero]) || 0;
}
