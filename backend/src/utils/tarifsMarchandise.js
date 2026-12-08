// Grille des marchandises : tarif par kg (en Ar) selon le type et la zone du trajet.
// Valeurs de départ, créées au démarrage s'il manquent ; l'admin les modifie ensuite dans « Paramètre Marchandise ».
const GRILLE = {
  1: { Divers: 100, PPN: 150, Encombrant: 180, Carburant: 190, "Éponge": 50 },
  2: { Divers: 250, PPN: 160, Encombrant: 300, Carburant: 350, "Éponge": 100 },
  3: { Divers: 350, PPN: 160, Encombrant: 400, Carburant: 500, "Éponge": 150 },
};

// Types de marchandise de départ avec leur taux de TVA (Carburant = 0%, PPN/Encombrant/Éponge = 20%).
const TYPES = [
  { nom: "PPN", tva_taux: 20 },
  { nom: "Carburant", tva_taux: 0 },
  { nom: "Encombrant", tva_taux: 20 },
  { nom: "Éponge", tva_taux: 20 },
  { nom: "Divers", tva_taux: 20 },
];

const PIQURE_DEFAUT = 1000;

// Désignations par défaut pour chaque type de marchandise (modèle initial).
const DESIGNATIONS_DEFAUT = {
  PPN: ["Vary", "Farine", "Savony", "katsaka", "Menaka"],
  Carburant: ["Gasoil", "Pétrol", "Essence"],
  Encombrant: ["Koveta", "Latabatra", "Garaba"],
  "Éponge": ["Kidoro", "Baoritra", "Hazo"],
};

module.exports = { GRILLE, TYPES, PIQURE_DEFAUT, DESIGNATIONS_DEFAUT };
