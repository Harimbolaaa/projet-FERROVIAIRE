// Dates en heure locale. (new Date().toISOString() donne la date UTC : entre minuit
// et 3 h à Madagascar, elle renvoyait la veille.)

const pad = (n) => String(n).padStart(2, "0");

export const MOIS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const aujourdhui = () => isoDate(new Date());
export const heureActuelle = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const formatDateFR = (iso) => {
  if (!iso) return "-";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

export const formatNombre = (n) => Number(n || 0).toLocaleString("fr-FR");

// "AAAA-MM-JJ" -> Date locale à midi (évite tout glissement de jour).
const parse = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
const decale = (iso, jours) => {
  const d = parse(iso);
  d.setDate(d.getDate() + jours);
  return isoDate(d);
};
const bornesMois = (annee, mois) => ({
  from: `${annee}-${pad(mois)}-01`,
  to: `${annee}-${pad(mois)}-${pad(new Date(annee, mois, 0).getDate())}`,
});

export const MODES_PERIODE = [
  { key: "tout", label: "Toutes les dates" },
  { key: "jour", label: "Par jour" },
  { key: "mois", label: "Par mois" },
  { key: "semestre", label: "Par semestre" },
  { key: "annee", label: "Par année" },
  { key: "plage", label: "Plage de dates" },
];

export function valeursParDefaut() {
  const now = new Date();
  return {
    date: aujourdhui(),
    annee: now.getFullYear(),
    mois: now.getMonth() + 1,
    semestre: now.getMonth() < 6 ? 1 : 2,
    from: "",
    to: "",
  };
}

// Calcule une période : bornes (from / to incluses), période précédente pour la
// comparaison (prevFrom / prevTo) et libellé. "incomplet" = il manque une valeur.
export function calculerPeriode(mode, valeurs = valeursParDefaut()) {
  const base = { mode, valeurs };
  const annee = Number(valeurs.annee);
  if (mode === "jour") {
    if (!valeurs.date) return { ...base, incomplet: true, label: "Par jour" };
    const veille = decale(valeurs.date, -1);
    return { ...base, from: valeurs.date, to: valeurs.date, prevFrom: veille, prevTo: veille, label: `Journée du ${formatDateFR(valeurs.date)}`, comparaison: "la veille" };
  }
  if (mode === "mois") {
    const m = Number(valeurs.mois);
    const prec = m === 1 ? bornesMois(annee - 1, 12) : bornesMois(annee, m - 1);
    return { ...base, ...bornesMois(annee, m), prevFrom: prec.from, prevTo: prec.to, label: `Mois de ${MOIS[m - 1]} ${annee}`, comparaison: "le mois précédent" };
  }
  if (mode === "semestre") {
    const s1 = Number(valeurs.semestre) === 1;
    const bornes = (a, premier) => (premier ? { from: `${a}-01-01`, to: `${a}-06-30` } : { from: `${a}-07-01`, to: `${a}-12-31` });
    const prec = s1 ? bornes(annee - 1, false) : bornes(annee, true);
    return { ...base, ...bornes(annee, s1), prevFrom: prec.from, prevTo: prec.to, label: `${s1 ? "1er" : "2e"} semestre ${annee}`, comparaison: "le semestre précédent" };
  }
  if (mode === "annee") {
    if (!annee) return { ...base, incomplet: true, label: "Par année" };
    return { ...base, from: `${annee}-01-01`, to: `${annee}-12-31`, prevFrom: `${annee - 1}-01-01`, prevTo: `${annee - 1}-12-31`, label: `Année ${annee}`, comparaison: "l'année précédente" };
  }
  if (mode === "plage") {
    const { from, to } = valeurs;
    if (!from && !to) return { ...base, incomplet: true, label: "Plage de dates" };
    if (from && to && from > to) return { ...base, incomplet: true, label: "Plage de dates", erreur: "La date de début est après la date de fin." };
    if (from && to) {
      // Comparaison avec la plage de même durée qui précède.
      const duree = Math.round((parse(to) - parse(from)) / 86400000) + 1;
      return { ...base, from, to, prevFrom: decale(from, -duree), prevTo: decale(from, -1), label: `Du ${formatDateFR(from)} au ${formatDateFR(to)}`, comparaison: `les ${duree} jour(s) précédents` };
    }
    return { ...base, from: from || undefined, to: to || undefined, label: from ? `À partir du ${formatDateFR(from)}` : `Jusqu'au ${formatDateFR(to)}` };
  }
  return { ...base, label: "Toutes les dates" };
}

// Paramètres d'URL d'une période pour les routes /stats.
export function paramsPeriode(periode, avecComparaison = false) {
  const p = {};
  if (periode.from) p.from = periode.from;
  if (periode.to) p.to = periode.to;
  if (avecComparaison && periode.prevFrom) {
    p.prevFrom = periode.prevFrom;
    p.prevTo = periode.prevTo;
  }
  return p;
}
