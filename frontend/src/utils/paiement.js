export const MODES_MOBILE_MONEY = [
  {
    id: "mvola",
    label: "MVola",
    operateur: "Telma / Yas Madagascar",
    prefixes: "034 / 038",
    couleur: "#16a34a",
    ussdMenu: "#111#",
    ussdRaccourci: "#111*1*2#",
    etapes: (numero, montantTexte) => [
      "Composez #111*1*2# (raccourci transfert) ou #111# puis sélectionnez « Transfert d'argent ».",
      "Choisissez « Vers un compte MVola » (ou vers un autre opérateur Mobile Money).",
      `Entrez le numéro bénéficiaire FCE : ${numero}.`,
      `Saisissez le montant exact de votre avance : ${montantTexte}.`,
      "Indiquez un motif (ex. Réservation FCE) puis confirmez avec votre code secret MVola.",
      "Relevez la référence de transaction dans le SMS de confirmation MVola et saisissez-la ci-dessous.",
    ],
  },
  {
    id: "orange_money",
    label: "Orange Money",
    operateur: "Orange Madagascar",
    prefixes: "032 / 037",
    couleur: "#ea580c",
    ussdMenu: "#144#",
    ussdRaccourci: "#144#1*1#",
    etapes: (numero, montantTexte) => [
      "Composez #144# puis choisissez l'option 1 « Transfert d'argent » (ou directement #144#1*1#).",
      "Sélectionnez « Vers un compte Orange Money » (Alefa samy tsika) ou autre opérateur.",
      `Entrez le numéro bénéficiaire FCE : ${numero}.`,
      `Saisissez le montant exact de votre avance : ${montantTexte}.`,
      "Validez l'envoi en saisissant votre code secret Orange Money à 4 chiffres.",
      "Copiez la référence de transaction reçue dans le SMS de confirmation Orange Money ci-dessous.",
    ],
  },
  {
    id: "airtel_money",
    label: "Airtel Money",
    operateur: "Airtel Madagascar",
    prefixes: "033",
    couleur: "#dc2626",
    ussdMenu: "*436#",
    ussdRaccourci: "*436#",
    etapes: (numero, montantTexte) => [
      "Composez *436# depuis votre téléphone Airtel et choisissez l'option 1 « Envoyer de l'argent ».",
      "Sélectionnez « Vers un compte Airtel Money » (ou transfert vers un autre opérateur Mobile Money).",
      `Saisissez le numéro bénéficiaire FCE : ${numero}.`,
      `Indiquez le montant exact de votre avance : ${montantTexte}.`,
      "Vérifiez le récapitulatif affiché et validez avec votre code secret (PIN) Airtel Money.",
      "Relevez la référence de transaction dans le SMS de confirmation Airtel Money et saisissez-la ci-dessous.",
    ],
  },
];

export const MODES_PAIEMENT = [
  { id: "especes", label: "Espèces", operateur: "Guichet", couleur: "#2563eb" },
  ...MODES_MOBILE_MONEY,
];

const LABELS = Object.fromEntries(MODES_PAIEMENT.map((m) => [m.id, m.label]));

export function libelleModePaiement(code) {
  return LABELS[String(code || "").toLowerCase()] || "Espèces";
}

export function estMobileMoney(code) {
  return MODES_MOBILE_MONEY.some((m) => m.id === String(code || "").toLowerCase());
}

export function infosModeMobileMoney(code) {
  return MODES_MOBILE_MONEY.find((m) => m.id === String(code || "").toLowerCase()) || null;
}

export function numeroPourOperateur(code, numeros) {
  if (!numeros) return "";
  const k = String(code || "").toLowerCase();
  return numeros[k] || "";
}

/**
 * Règle métier : l'avance minimale doit être strictement supérieure à 10% du total.
 */
export function calculSeuilsAvance(montantTotal) {
  const total = Number(montantTotal) || 0;
  if (!(total > 0)) {
    return { dixPourCent: 0, minStrict: 0, minSuggerer: 0 };
  }
  const dixPourCent = Math.floor(total * 0.10);
  const minStrict = dixPourCent + 1;
  const minSuggerer = Math.min(total, dixPourCent + 100);
  return { dixPourCent, minStrict, minSuggerer };
}

export function estAvanceSuperieure10PourCent(acompte, montantTotal) {
  const total = Number(montantTotal) || 0;
  const val = Number(acompte);
  if (!(total > 0) || !Number.isFinite(val)) return false;
  return val * 10 > total && val <= total;
}
