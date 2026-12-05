// Grille des marchandises : tarif par kg (en Ar) selon le type et la zone du trajet.
// Valeurs de départ, créées au démarrage s'il manquent ; l'admin les modifie ensuite dans « Paramètre Marchandise ».
const GRILLE = {
  1: { Divers: 100, PPN: 150, Encombrant: 180, Carburant: 190, "Éponge": 50 },
  2: { Divers: 250, PPN: 160, Encombrant: 300, Carburant: 350, "Éponge": 100 },
  3: { Divers: 350, PPN: 160, Encombrant: 400, Carburant: 500, "Éponge": 150 },
};

// Types de marchandise de départ (aucune TVA dans le module marchandises).
const TYPES = [
  { nom: "PPN" },
  { nom: "Carburant" },
  { nom: "Encombrant" },
  { nom: "Éponge" },
  { nom: "Divers" },
];

module.exports = { GRILLE, TYPES };
