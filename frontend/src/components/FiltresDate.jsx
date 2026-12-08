import { MOIS } from "../utils/dates";
import { FilterIcon, XIcon } from "./Icons";

const ANNEE_COURANTE = new Date().getFullYear();
const ANNEES = [];
for (let y = ANNEE_COURANTE + 1; y >= 2020; y--) ANNEES.push(y);

// Filtres des listes d'expéditions : date précise, mois et année (utilisables séparément).
// filters : { date, mois, annee } ; onChange reçoit le morceau modifié.
export default function FiltresDate({ filters, onChange }) {
  const actifs = filters.date || filters.mois || filters.annee;
  return (
    <div className="card">
      <h3><FilterIcon size={17} /> Filtres</h3>
      <div className="grid grid-3">
        <div className="form-row"><label>Date</label><input type="date" value={filters.date} onChange={(e) => onChange({ date: e.target.value })} /></div>
        <div className="form-row">
          <label>Mois</label>
          <select value={filters.mois} onChange={(e) => onChange({ mois: e.target.value })}>
            <option value="">Tous</option>
            {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div className="form-row">
          <label>Année</label>
          <select value={filters.annee} onChange={(e) => onChange({ annee: e.target.value })}>
            <option value="">Toutes</option>
            {ANNEES.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>
      {actifs && <button className="btn sm secondary" type="button" onClick={() => onChange({ date: "", mois: "", annee: "" })}><XIcon size={14} /> Effacer les filtres</button>}
    </div>
  );
}
