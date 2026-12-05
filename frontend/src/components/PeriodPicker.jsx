import { MOIS, MODES_PERIODE, calculerPeriode } from "../utils/dates";

const ANNEE_COURANTE = new Date().getFullYear();

// Sélecteur de période commun au bilan et aux statistiques.
// value : objet renvoyé par calculerPeriode() ; onChange reçoit la nouvelle période.
export default function PeriodPicker({ value, onChange, modes }) {
  const { mode, valeurs } = value;
  const liste = MODES_PERIODE.filter((m) => !modes || modes.includes(m.key));
  const set = (patch) => onChange(calculerPeriode(mode, { ...valeurs, ...patch }));

  const annees = [];
  for (let y = 2020; y <= ANNEE_COURANTE + 1; y++) annees.push(y);
  if (!annees.includes(Number(valeurs.annee))) annees.unshift(Number(valeurs.annee));

  const champ = { marginBottom: 0 };
  const selectAnnee = (
    <div className="form-row" style={{ ...champ, minWidth: 110 }}>
      <label>Année</label>
      <select value={valeurs.annee} onChange={(e) => set({ annee: Number(e.target.value) })}>
        {annees.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );

  return (
    <>
      <div className="form-row" style={{ ...champ, minWidth: 180 }}>
        <label>Période</label>
        <select value={mode} onChange={(e) => onChange(calculerPeriode(e.target.value, valeurs))}>
          {liste.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </div>
      {mode === "jour" && (
        <div className="form-row" style={champ}>
          <label>Date</label>
          <input type="date" value={valeurs.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      )}
      {mode === "mois" && (
        <>
          <div className="form-row" style={{ ...champ, minWidth: 150 }}>
            <label>Mois</label>
            <select value={valeurs.mois} onChange={(e) => set({ mois: Number(e.target.value) })}>
              {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </div>
          {selectAnnee}
        </>
      )}
      {mode === "semestre" && (
        <>
          <div className="form-row" style={{ ...champ, minWidth: 190 }}>
            <label>Semestre</label>
            <select value={valeurs.semestre} onChange={(e) => set({ semestre: Number(e.target.value) })}>
              <option value={1}>1er semestre (janv. – juin)</option>
              <option value={2}>2e semestre (juil. – déc.)</option>
            </select>
          </div>
          {selectAnnee}
        </>
      )}
      {mode === "annee" && selectAnnee}
      {mode === "plage" && (
        <>
          <div className="form-row" style={champ}>
            <label>Du</label>
            <input type="date" value={valeurs.from} max={valeurs.to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </div>
          <div className="form-row" style={champ}>
            <label>Au</label>
            <input type="date" value={valeurs.to} min={valeurs.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </div>
        </>
      )}
    </>
  );
}
