import Liste from "./Liste";

// Historique : consultation, avec un bouton « Supprimer » qui purge tout l'historique (agent marchandises).
export default function Historique() {
  return <Liste titre="Historique des expéditions" purge />;
}
