// Poids en kg, avec une décimale au plus ("-" quand il n'est pas renseigné).
export const formatPoids = (kg) => (kg === null || kg === undefined ? "-" : Number(kg).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " kg");

// Paramètres d'URL des filtres date / mois / année des listes d'expéditions.
export function paramsFiltres(filters) {
  const p = {};
  if (filters.date) p.date = filters.date;
  if (filters.mois) p.mois = filters.mois;
  if (filters.annee) p.annee = filters.annee;
  return p;
}
