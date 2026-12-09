import { MOIS, MODES_PERIODE, calculerPeriode } from "../utils/dates";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

const ANNEE_COURANTE = new Date().getFullYear();

// Sélecteur de période commun au bilan et aux statistiques.
export default function PeriodPicker({ value, onChange, modes }) {
  const { mode, valeurs } = value;
  const liste = MODES_PERIODE.filter((m) => !modes || modes.includes(m.key));
  const set = (patch) => onChange(calculerPeriode(mode, { ...valeurs, ...patch }));

  const annees = [];
  for (let y = 2020; y <= ANNEE_COURANTE + 1; y++) annees.push(y);
  if (!annees.includes(Number(valeurs.annee))) annees.unshift(Number(valeurs.annee));

  const selectAnnee = (
    <div className="min-w-[110px]">
      <Label>Année</Label>
      <Select value={valeurs.annee} onChange={(e) => set({ annee: Number(e.target.value) })}>
        {annees.map((y) => <option key={y} value={y}>{y}</option>)}
      </Select>
    </div>
  );

  return (
    <>
      <div className="min-w-[180px]">
        <Label>Période</Label>
        <Select value={mode} onChange={(e) => onChange(calculerPeriode(e.target.value, valeurs))}>
          {liste.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </Select>
      </div>
      {mode === "jour" && (
        <div>
          <Label>Date</Label>
          <Input type="date" value={valeurs.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      )}
      {mode === "mois" && (
        <>
          <div className="min-w-[150px]">
            <Label>Mois</Label>
            <Select value={valeurs.mois} onChange={(e) => set({ mois: Number(e.target.value) })}>
              {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </div>
          {selectAnnee}
        </>
      )}
      {mode === "semestre" && (
        <>
          <div className="min-w-[190px]">
            <Label>Semestre</Label>
            <Select value={valeurs.semestre} onChange={(e) => set({ semestre: Number(e.target.value) })}>
              <option value={1}>1er semestre (janv. – juin)</option>
              <option value={2}>2e semestre (juil. – déc.)</option>
            </Select>
          </div>
          {selectAnnee}
        </>
      )}
      {mode === "annee" && selectAnnee}
      {mode === "plage" && (
        <>
          <div>
            <Label>Du</Label>
            <Input type="date" value={valeurs.from} max={valeurs.to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </div>
          <div>
            <Label>Au</Label>
            <Input type="date" value={valeurs.to} min={valeurs.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </div>
        </>
      )}
    </>
  );
}
