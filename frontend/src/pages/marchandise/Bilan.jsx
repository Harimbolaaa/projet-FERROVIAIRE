import { useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatNombre, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import { useTheme } from "../../ThemeContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { BarChartIcon, ClipboardListIcon, PackageIcon, ScaleIcon, WalletIcon } from "../../components/Icons";
import { CHART_PALETTE, formatAxisCompact } from "../../components/ChartPrimitives";
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

const DIMENSIONS = [
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["designation", "Désignation"],
  ["type", "Type"],
];
const DIMENSIONS_CAISSIER = [
  ["client", "Client"],
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["type", "Type"],
  ["designation", "Désignation"],
];
const FILTRES_VIDES = { client: "", depart: "", arrivee: "", zone: "", type: "", designation: "" };
const MAX_SERIES = 8;
const GRANULARITES = [["jour", "Jour"], ["mois", "Mois"], ["annee", "Année"]];
const libellePeriode = (v, gran, long) =>
  gran === "annee" ? v : gran === "mois" ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : long ? formatDateFR(v) : formatDateFR(v).slice(0, 5);

function Ecart({ actuel, precedent, comparaison }) {
  if (precedent === undefined || precedent === null) return null;
  if (!precedent) {
    return <div className="stat-delta">{actuel ? `Aucune expédition sur ${comparaison}` : ""}</div>;
  }
  const pct = ((actuel - precedent) / precedent) * 100;
  const sens = pct > 0 ? "up" : pct < 0 ? "down" : "";
  return (
    <div className={"stat-delta tabular-nums " + sens} title={`${formatNombre(precedent)} sur ${comparaison}`}>
      {pct > 0 ? "▲ +" : pct < 0 ? "▼ −" : "= "}{Math.abs(pct).toFixed(1).replace(".", ",")} % vs {comparaison}
    </div>
  );
}

function InfoBulle({ active, payload, dateLong, complet }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const liste = (obj, n = 4) => Object.entries(obj || {}).sort((a, b) => b[1].poids - a[1].poids).slice(0, n);
  const bloc = (titre, obj) => {
    const entries = liste(obj);
    if (!entries.length) return null;
    return (
      <div className="mt-1.5 pt-1 border-t border-slate-900/8 dark:border-white/[0.07]">
        <div className="font-semibold text-foreground mb-0.5">{titre}</div>
        {entries.map(([nom, v]) => (
          <div key={nom} className="text-muted-foreground tabular-nums flex justify-between gap-3">
            <span className="truncate max-w-[140px]">{nom}</span>
            <span>
              {formatNombre(v.poids)} kg
              {complet && <> · {formatNombre(v.montant)} Ar</>}
            </span>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="rounded-xl border border-slate-900/12 dark:border-white/[0.12] bg-white/95 dark:bg-[#0b0a18]/95 backdrop-blur-2xl p-2.5 text-[11.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] min-w-[210px] max-w-[320px]">
      <div className="font-semibold text-foreground">{dateLong(d.name)}</div>
      <div className="mt-0.5 tabular-nums text-muted-foreground">
        Poids : <b className="text-foreground">{formatNombre(d.poids)} kg</b>
        {complet && <> · Montant : <b className="text-foreground">{formatNombre(d.montant)} Ar</b></>}
      </div>
      {complet && bloc("Gare de départ", d.depart)}
      {complet && bloc("Gare d'arrivée", d.arrivee)}
      {bloc("Zone", d.zones || d.zone)}
      {bloc("Type", d.types || d.type)}
      {complet && bloc("Désignation", d.designation)}
    </div>
  );
}

function InfoBulleCaissier({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-900/12 dark:border-white/[0.12] bg-white/95 dark:bg-[#0b0a18]/95 backdrop-blur-2xl p-2.5 text-[11.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] min-w-[210px] max-w-[320px]">
      <div className="font-semibold text-foreground">{dateLong(d.name)}</div>
      <div className="mt-0.5 tabular-nums text-muted-foreground">
        Poids : <b className="text-foreground">{formatNombre(d.poids)} kg</b>
      </div>
      {DIMENSIONS_CAISSIER.map(([dim, label]) => {
        const entries = Object.entries(d[dim] || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
        if (!entries.length) return null;
        return (
          <div key={dim} className="mt-1.5 pt-1 border-t border-slate-900/8 dark:border-white/[0.07]">
            <div className="font-semibold text-foreground mb-0.5">{label}</div>
            {entries.map(([nom, v]) => (
              <div key={nom} className="text-muted-foreground tabular-nums flex justify-between gap-3">
                <span className="truncate max-w-[140px]">{nom}</span>
                <span>{formatNombre(v)} kg</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function Bilan({ titre = "Bilan des expéditions", parAgent = false, complet = false }) {
  const { resolved } = useTheme();
  const dark = resolved === "dark";
  const gridColor = dark ? "rgba(255,255,255,0.06)" : "rgba(15,17,32,0.07)";
  const tickColor = dark ? "#8e94b2" : "#525870";
  const cursorFill = dark ? "rgba(139, 92, 246, 0.08)" : "rgba(124, 58, 237, 0.06)";
  const couleurMontant = dark ? "#e2e8f0" : "#1e293b";

  const [periode, setPeriode] = useState(() => calculerPeriode("tout"));
  const [agent, setAgent] = useState("");
  const [fZone, setFZone] = useState("");
  const [fType, setFType] = useState("");
  const [fDesignation, setFDesignation] = useState("");
  const [fDepart, setFDepart] = useState("");
  const [fArrivee, setFArrivee] = useState("");
  const [gran, setGran] = useState("mois");
  const [groupe, setGroupe] = useState("type");
  const [agents, setAgents] = useState([]);
  const [fc, setFc] = useState(FILTRES_VIDES);
  const [groupeC, setGroupeC] = useState("type");

  useEffect(() => {
    if (!parAgent) return;
    api.get("/users/noms", { params: { role: "marchandise" } }).then((r) => setAgents(r.data)).catch(() => {});
  }, [parAgent]);

  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode, true);
    if (agent) p.agent = agent;
    if (complet) p.granularite = gran;
    return p;
  }, [periode, agent, complet, gran]);
  const { data, loading, error } = useApi("/marchandises/bilan", params);

  const nombre = (v) => formatNombre(v);
  const lignes = useMemo(() => data?.lignes || [], [data]);
  const options = useMemo(() => ({
    zones: [...new Set(lignes.map((l) => l.zone))],
    types: [...new Set(lignes.map((l) => l.type))],
    designations: [...new Set(lignes.map((l) => l.designation))].sort((a, b) => a.localeCompare(b, "fr")),
    departs: [...new Set(lignes.map((l) => l.depart))].sort((a, b) => a.localeCompare(b, "fr")),
    arrivees: [...new Set(lignes.map((l) => l.arrivee))].sort((a, b) => a.localeCompare(b, "fr")),
  }), [lignes]);

  const filtrees = useMemo(
    () =>
      lignes.filter(
        (l) =>
          (!fZone || l.zone === fZone) &&
          (!fType || l.type === fType) &&
          (!complet ||
            ((!fDesignation || l.designation === fDesignation) &&
              (!fDepart || l.depart === fDepart) &&
              (!fArrivee || l.arrivee === fArrivee)))
      ),
    [lignes, fZone, fType, fDesignation, fDepart, fArrivee, complet]
  );
  const filtre = Boolean(fZone || fType || (complet && (fDesignation || fDepart || fArrivee)));

  const { totaux } = useMemo(() => {
    const tot = { expeditions: 0, colis: 0, poids: 0, montant: 0 };
    for (const l of filtrees) {
      tot.expeditions += l.expeditions; tot.colis += l.colis; tot.poids += l.poids; tot.montant += l.montant;
    }
    return { totaux: tot };
  }, [filtrees]);

  const filtreesC = useMemo(
    () => (complet ? [] : lignes.filter((l) => Object.keys(fc).every((k) => !fc[k] || l[k] === fc[k]))),
    [lignes, fc, complet]
  );
  const optionsC = useMemo(() => {
    const out = {};
    for (const [dim] of DIMENSIONS_CAISSIER) out[dim] = [...new Set(lignes.map((l) => l[dim]))].sort((a, b) => String(a).localeCompare(String(b), "fr"));
    return out;
  }, [lignes]);
  const uniC = useMemo(() => {
    const parValeur = {};
    for (const l of filtreesC) parValeur[l[groupeC]] = (parValeur[l[groupeC]] || 0) + l.poids;
    const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
    const tete = classees.slice(0, MAX_SERIES);
    const cles = classees.length > MAX_SERIES ? [...tete, "Autres"] : tete;
    const parPeriode = new Map();
    const tot = { expeditions: 0, colis: 0, poids: 0 };
    for (const l of filtreesC) {
      if (!parPeriode.has(l.periode)) {
        const g = { name: l.periode, poids: 0 };
        for (const [dim] of DIMENSIONS_CAISSIER) g[dim] = {};
        parPeriode.set(l.periode, g);
      }
      const g = parPeriode.get(l.periode);
      g.poids += l.poids;
      const cle = tete.includes(l[groupeC]) ? l[groupeC] : "Autres";
      g["s_" + cle] = (g["s_" + cle] || 0) + l.poids;
      for (const [dim] of DIMENSIONS_CAISSIER) g[dim][l[dim]] = (g[dim][l[dim]] || 0) + l.poids;
      tot.expeditions += l.expeditions; tot.colis += l.colis; tot.poids += l.poids;
    }
    return { serie: [...parPeriode.values()], cles, totaux: tot };
  }, [filtreesC, groupeC]);
  const filtreCourant = complet ? filtre : Object.values(fc).some(Boolean);

  const uni = useMemo(() => {
    if (!complet) return null;
    const parValeur = {};
    for (const l of filtrees) parValeur[l[groupe]] = (parValeur[l[groupe]] || 0) + l.poids;
    const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
    const tete = classees.slice(0, MAX_SERIES);
    const cles = classees.length > MAX_SERIES ? [...tete, "Autres"] : tete;
    const parPeriode = new Map();
    const ajouter = (obj, cle, l) => {
      obj[cle] = obj[cle] || { poids: 0, montant: 0 };
      obj[cle].poids += l.poids;
      obj[cle].montant += l.montant;
    };
    for (const l of filtrees) {
      if (!parPeriode.has(l.periode)) {
        parPeriode.set(l.periode, { name: l.periode, poids: 0, montant: 0, depart: {}, arrivee: {}, zone: {}, designation: {}, type: {} });
      }
      const g = parPeriode.get(l.periode);
      g.poids += l.poids;
      g.montant += l.montant;
      const cle = tete.includes(l[groupe]) ? l[groupe] : "Autres";
      g["s_" + cle] = (g["s_" + cle] || 0) + l.poids;
      for (const [dim] of DIMENSIONS) ajouter(g[dim], l[dim], l);
    }
    return { serie: [...parPeriode.values()], cles };
  }, [filtrees, groupe, complet]);

  const t = data?.totaux;
  const prec = filtreCourant ? null : data?.precedent;
  const dateCourte = (v) => libellePeriode(v, data?.granularite);
  const dateLong = (v) => libellePeriode(v, data?.granularite, true);
  const vide = t && t.expeditions === 0;
  const affiche = filtreCourant ? (complet ? totaux : uniC.totaux) : t;

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1><BarChartIcon size={19} /> {titre}</h1>
      </div>

      <Card className="p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-end gap-2.5">
          <PeriodPicker value={periode} onChange={setPeriode} />
          {parAgent && (
            <div className="w-full sm:w-auto sm:min-w-[145px]">
              <Label className="text-[11px]">Agent</Label>
              <Select value={agent} onChange={(e) => setAgent(e.target.value)}>
                <option value="">Tous</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
              </Select>
            </div>
          )}
          <div className="text-[11.5px] font-medium text-muted-foreground pb-2">
            {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : periode.label)}
          </div>
        </div>

        {error && <div className="hint warning">{error}</div>}

        {affiche && (
          <div className={complet ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" : "grid grid-cols-1 sm:grid-cols-3 gap-3"}>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-violet-500 to-indigo-500 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(affiche.expeditions)}</div>
                  <div className="stat-label mt-0.5">Expéditions</div>
                </div>
                <div className="stat-badge"><ClipboardListIcon size={15} /></div>
              </div>
              <Ecart actuel={affiche.expeditions} precedent={prec?.expeditions} comparaison={periode.comparaison} />
            </Card>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-500 to-blue-500 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(affiche.colis)}</div>
                  <div className="stat-label mt-0.5">Colis</div>
                </div>
                <div className="stat-badge purple"><PackageIcon size={15} /></div>
              </div>
              <Ecart actuel={affiche.colis} precedent={prec?.colis} comparaison={periode.comparaison} />
            </Card>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500 to-teal-400 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(affiche.poids)}</div>
                  <div className="stat-label mt-0.5">Poids total (kg)</div>
                </div>
                <div className="stat-badge success"><ScaleIcon size={15} /></div>
              </div>
              <Ecart actuel={affiche.poids} precedent={prec?.poids} comparaison={periode.comparaison} />
            </Card>
            {complet && (
              <Card className="relative overflow-hidden p-3.5">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-orange-500 to-amber-400 opacity-80" />
                <div className="stat-head">
                  <div className="min-w-0">
                    <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(affiche.montant)}</div>
                    <div className="stat-label mt-0.5">Montant total (Ar)</div>
                  </div>
                  <div className="stat-badge orange"><WalletIcon size={15} /></div>
                </div>
                <Ecart actuel={affiche.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
              </Card>
            )}
          </div>
        )}
      </Card>

      {vide && (
        <Card className="p-4 text-xs text-muted-foreground">Aucune expédition pour cette période.</Card>
      )}

      {data && !vide && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-4 sm:px-5">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <BarChartIcon size={16} className="text-primary" />
              {complet
                ? `Histogramme dans le temps : poids (kg) par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()} et montant (Ar)`
                : `Histogramme dans le temps : poids (kg) par ${DIMENSIONS_CAISSIER.find(([k]) => k === groupeC)[1].toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            {!complet && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-2.5">
                <div>
                  <Label className="text-[11px]">Empilement par</Label>
                  <Select value={groupeC} onChange={(e) => setGroupeC(e.target.value)}>
                    {DIMENSIONS_CAISSIER.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </Select>
                </div>
                {DIMENSIONS_CAISSIER.map(([dim, label]) => (
                  <div key={dim}>
                    <Label className="text-[11px]">Filtre : {label}</Label>
                    <Select value={fc[dim]} onChange={(e) => setFc({ ...fc, [dim]: e.target.value })}>
                      <option value="">Tous</option>
                      {optionsC[dim].map((x) => <option key={x} value={x}>{x}</option>)}
                    </Select>
                  </div>
                ))}
              </div>
            )}

            {complet && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
                <div>
                  <Label className="text-[11px]">Zone</Label>
                  <Select value={fZone} onChange={(e) => setFZone(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.zones.map((z) => <option key={z} value={z}>{z}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Type</Label>
                  <Select value={fType} onChange={(e) => setFType(e.target.value)}>
                    <option value="">Tous</option>
                    {options.types.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Évolution par</Label>
                  <Select value={gran} onChange={(e) => setGran(e.target.value)}>
                    {GRANULARITES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Empilement par</Label>
                  <Select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                    {DIMENSIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Gare de départ</Label>
                  <Select value={fDepart} onChange={(e) => setFDepart(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.departs.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Gare d&apos;arrivée</Label>
                  <Select value={fArrivee} onChange={(e) => setFArrivee(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.arrivees.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-[11px]">Désignation</Label>
                  <Select value={fDesignation} onChange={(e) => setFDesignation(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.designations.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
              </div>
            )}

            <p className="hint m-0 text-[11.5px]">
              {complet
                ? "Répartition du poids (kg) par période et courbe du montant (Ar) sur l'axe de droite. Survolez une barre pour voir le détail."
                : "Répartition du poids (kg) par période. Survolez une barre pour afficher le détail par client, gare, zone et désignation."}
            </p>

            {complet ? (
              <div className="w-full h-[250px] sm:h-[310px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={uni.serie} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={dateCourte}
                      height={32}
                    />
                    <YAxis
                      yAxisId="poids"
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={formatAxisCompact}
                    />
                    <YAxis
                      yAxisId="montant"
                      orientation="right"
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={formatAxisCompact}
                    />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<InfoBulle dateLong={dateLong} complet />} />
                    <Legend
                      verticalAlign="top"
                      iconType="circle"
                      iconSize={7}
                      wrapperStyle={{ fontSize: "11px", paddingBottom: "8px", color: tickColor }}
                    />
                    {uni.cles.map((c, i) => (
                      <Bar
                        key={c}
                        yAxisId="poids"
                        stackId="poids"
                        dataKey={"s_" + c}
                        name={`${c} (kg)`}
                        fill={c === "Autres" ? "#64748b" : CHART_PALETTE[i % CHART_PALETTE.length]}
                        maxBarSize={26}
                        radius={[4, 4, 0, 0]}
                      />
                    ))}
                    <Line
                      yAxisId="montant"
                      type="monotone"
                      dataKey="montant"
                      name="Montant (Ar)"
                      stroke={couleurMontant}
                      strokeWidth={2.2}
                      dot={{ r: 3, fill: couleurMontant, strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#8b5cf6", stroke: dark ? "#0b0a18" : "#ffffff", strokeWidth: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="w-full h-[240px] sm:h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={uniC.serie} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={dateCourte}
                      height={32}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={formatAxisCompact}
                    />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<InfoBulleCaissier dateLong={dateLong} />} />
                    <Legend
                      verticalAlign="top"
                      iconType="circle"
                      iconSize={7}
                      wrapperStyle={{ fontSize: "11px", paddingBottom: "8px", color: tickColor }}
                    />
                    {uniC.cles.map((c, i) => (
                      <Bar
                        key={c}
                        stackId="poids"
                        dataKey={"s_" + c}
                        name={`${c} (kg)`}
                        fill={c === "Autres" ? "#64748b" : CHART_PALETTE[i % CHART_PALETTE.length]}
                        maxBarSize={26}
                        radius={[4, 4, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {(complet ? filtrees : filtreesC).length === 0 && <div className="hint warning">Aucune donnée pour ces filtres.</div>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
