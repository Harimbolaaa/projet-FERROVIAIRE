import { useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatNombre, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import { useTheme } from "../../ThemeContext";
import { BarChartIcon, CalendarIcon, UsersIcon, WalletIcon, MapPinIcon } from "../../components/Icons";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ChartGradients,
  GlassChartTooltip,
  CompactChartCard,
  CHART_PALETTE,
  formatAxisCompact,
} from "../../components/ChartPrimitives";
import {
  BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

const DIMENSIONS = [
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["categorie", "Catégorie"],
];
const FAMILLES = {
  depart: ["#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#1d4ed8"],
  arrivee: ["#059669", "#10b981", "#34d399", "#6ee7b7", "#047857"],
  zone: ["#ea580c", "#f97316", "#fb923c", "#fdba74", "#c2410c"],
  categorie: ["#7c3aed", "#8b5cf6", "#a78bfa", "#c4b5fd", "#6d28d9"],
};
const MAX_TOUTES = 4;
const MAX_SERIES = 8;
const GRANULARITES = [["jour", "Jour"], ["mois", "Mois"], ["annee", "Année"]];
const libellePeriode = (v, gran, long) =>
  gran === "annee" ? v : gran === "mois" ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : long ? formatDateFR(v) : formatDateFR(v).slice(0, 5);

const MESURES = [
  { key: "passagers", label: "Passagers" },
  { key: "montant", label: "Montant (Ar)" },
];

function Ecart({ actuel, precedent, comparaison }) {
  if (precedent === undefined || precedent === null) return null;
  if (!precedent) {
    return <div className="stat-delta">{actuel ? `Aucune vente sur ${comparaison}` : ""}</div>;
  }
  const pct = ((actuel - precedent) / precedent) * 100;
  const sens = pct > 0 ? "up" : pct < 0 ? "down" : "";
  return (
    <div className={"stat-delta tabular-nums " + sens} title={`${formatNombre(precedent)} sur ${comparaison}`}>
      {pct > 0 ? "▲ +" : pct < 0 ? "▼ −" : "= "}{Math.abs(pct).toFixed(1).replace(".", ",")} % vs {comparaison}
    </div>
  );
}

function InfoBulle({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const bloc = (titre, obj) => {
    const entries = Object.entries(obj).sort((a, b) => b[1].montant - a[1].montant).slice(0, 4);
    if (!entries.length) return null;
    return (
      <div className="mt-1.5 pt-1 border-t border-slate-900/8 dark:border-white/[0.07]">
        <div className="font-semibold text-foreground mb-0.5">{titre}</div>
        {entries.map(([nom, v]) => (
          <div key={nom} className="text-muted-foreground tabular-nums flex justify-between gap-3">
            <span className="truncate max-w-[140px]">{nom}</span>
            <span>{formatNombre(v.montant)} Ar · {formatNombre(v.passagers)} p.</span>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="rounded-xl border border-slate-900/12 dark:border-white/[0.12] bg-white/95 dark:bg-[#0b0a18]/95 backdrop-blur-2xl p-2.5 text-[11.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] min-w-[210px] max-w-[320px]">
      <div className="font-semibold text-foreground">{dateLong(d.name)}</div>
      <div className="mt-0.5 tabular-nums text-muted-foreground">
        Montant : <b className="text-foreground">{formatNombre(d.montant)} Ar</b> · Passagers : <b className="text-foreground">{formatNombre(d.passagers)}</b>
      </div>
      {bloc("Gare de départ", d.depart)}
      {bloc("Gare d'arrivée", d.arrivee)}
      {bloc("Zone", d.zone)}
      {bloc("Catégorie", d.categorie)}
    </div>
  );
}

export default function Bilan({ titre = "Bilan graphique", admin = false }) {
  const { resolved } = useTheme();
  const dark = resolved === "dark";
  const gridColor = dark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.07)";
  const tickColor = dark ? "#8e94b2" : "#525870";
  const cursorFill = dark ? "rgba(139, 92, 246, 0.08)" : "rgba(124, 58, 237, 0.06)";

  const [periode, setPeriode] = useState(() => calculerPeriode("tout"));
  const [caissier, setCaissier] = useState("");
  const [mesureChoisie, setMesure] = useState("passagers");
  const mesure = admin ? "montant" : mesureChoisie;
  const [tri, setTri] = useState("nom");
  const [caissiers, setCaissiers] = useState([]);
  const [f, setF] = useState({ depart: "", arrivee: "", zone: "", categorie: "" });
  const [gran, setGran] = useState("mois");
  const [groupe, setGroupe] = useState("toutes");

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode, true);
    if (caissier) p.caissier = caissier;
    if (admin) { p.detail = 1; p.granularite = gran; }
    return p;
  }, [periode, caissier, admin, gran]);
  const { data, loading, error } = useApi("/stats/bilan", params);

  const libelle = MESURES.find((m) => m.key === mesure).label;
  const unite = mesure === "montant" ? "Ar" : "pass.";
  const nombre = (v) => formatNombre(v);

  const vues = useMemo(() => {
    if (!data) return null;
    const trier = (liste) =>
      [...liste].sort((a, b) => (tri === "valeur" ? b[mesure] - a[mesure] : a.name.localeCompare(b.name, "fr")));
    const noms = [...new Set([...data.parGareDepart, ...data.parGareArrivee].map((d) => d.name))];
    const comparaison = noms.map((name) => ({
      name,
      depart: data.parGareDepart.find((d) => d.name === name)?.[mesure] || 0,
      arrivee: data.parGareArrivee.find((d) => d.name === name)?.[mesure] || 0,
    }));
    const categorie = trier(data.parCategorie).filter((d) => d[mesure] > 0);
    const totalCategorie = categorie.reduce((s, d) => s + (Number(d[mesure]) || 0), 0);
    return {
      depart: trier(data.parGareDepart),
      arrivee: trier(data.parGareArrivee),
      categorie,
      totalCategorie,
      caissier: trier(data.parCaissier),
      comparaison: comparaison.sort((a, b) =>
        tri === "valeur" ? b.depart + b.arrivee - (a.depart + a.arrivee) : a.name.localeCompare(b.name, "fr")),
    };
  }, [data, mesure, tri]);

  const lignes = useMemo(() => data?.lignes || [], [data]);
  const options = useMemo(() => {
    const uniques = (cle) => [...new Set(lignes.map((l) => l[cle]))].sort((a, b) => a.localeCompare(b, "fr"));
    return { depart: uniques("depart"), arrivee: uniques("arrivee"), zone: uniques("zone"), categorie: uniques("categorie") };
  }, [lignes]);
  const filtrees = useMemo(
    () => lignes.filter((l) => Object.keys(f).every((k) => !f[k] || l[k] === f[k])),
    [lignes, f]
  );
  const filtre = Object.values(f).some(Boolean);
  const unifie = useMemo(() => {
    const toutes = groupe === "toutes";
    const dims = toutes ? DIMENSIONS : DIMENSIONS.filter(([k]) => k === groupe);
    const max = toutes ? MAX_TOUTES : MAX_SERIES;
    const tetes = {};
    const series = [];
    for (const [dim, label] of dims) {
      const parValeur = {};
      for (const l of filtrees) parValeur[l[dim]] = (parValeur[l[dim]] || 0) + l.montant;
      const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
      tetes[dim] = classees.slice(0, max);
      tetes[dim].forEach((v, i) => series.push({
        key: `${dim}|${v}`, stack: toutes ? dim : "montant",
        name: toutes ? `${label} : ${v}` : v,
        couleur: toutes ? FAMILLES[dim][i % FAMILLES[dim].length] : CHART_PALETTE[i % CHART_PALETTE.length],
      }));
      if (classees.length > max) {
        series.push({
          key: `${dim}|Autres`,
          stack: toutes ? dim : "montant",
          name: toutes ? `${label} : Autres` : "Autres",
          couleur: "#64748b",
        });
      }
    }

    const parPeriode = new Map();
    const tot = { reservations: 0, passagers: 0, montant: 0 };
    const gares = new Set();
    const ajouter = (obj, cle, l) => {
      obj[cle] = obj[cle] || { montant: 0, passagers: 0 };
      obj[cle].montant += l.montant;
      obj[cle].passagers += l.passagers;
    };
    for (const l of filtrees) {
      if (!parPeriode.has(l.periode)) {
        parPeriode.set(l.periode, { name: l.periode, montant: 0, passagers: 0, depart: {}, arrivee: {}, zone: {}, categorie: {} });
      }
      const g = parPeriode.get(l.periode);
      g.montant += l.montant;
      g.passagers += l.passagers;
      for (const [dim] of dims) {
        const cle = `${dim}|${tetes[dim].includes(l[dim]) ? l[dim] : "Autres"}`;
        g[cle] = (g[cle] || 0) + l.montant;
      }
      for (const [dim] of DIMENSIONS) ajouter(g[dim], l[dim], l);
      tot.reservations += l.reservations; tot.passagers += l.passagers; tot.montant += l.montant;
      gares.add(l.depart);
    }
    return { serie: [...parPeriode.values()], series, toutes, totaux: { ...tot, gares: gares.size } };
  }, [filtrees, groupe]);

  const t = admin && filtre ? unifie.totaux : data?.totaux;
  const prec = admin && filtre ? null : data?.precedent;
  const vide = t && t.reservations === 0;
  const dateCourte = (v) => libellePeriode(v, data?.granularite);
  const axeGares = {
    dataKey: "name",
    tick: { fontSize: 10.5, fill: tickColor },
    axisLine: false,
    tickLine: false,
    interval: 0,
    angle: -16,
    textAnchor: "end",
    height: 46,
  };
  const axeY = {
    allowDecimals: false,
    axisLine: false,
    tickLine: false,
    width: 46,
    tickFormatter: formatAxisCompact,
    tick: { fill: tickColor, fontSize: 10.5 },
  };

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1><BarChartIcon size={19} /> {titre}</h1>
      </div>

      <Card className="p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-end gap-2.5">
          <PeriodPicker value={periode} onChange={setPeriode} />
          <div className="w-full sm:w-auto sm:min-w-[140px]">
            <Label className="text-[11px]">Caissier</Label>
            <Select value={caissier} onChange={(e) => setCaissier(e.target.value)}>
              <option value="">Tous</option>
              {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </Select>
          </div>
          {!admin && (
            <>
              <div className="w-full sm:w-auto sm:min-w-[130px]">
                <Label className="text-[11px]">Mesure affichée</Label>
                <Select value={mesure} onChange={(e) => setMesure(e.target.value)}>
                  {MESURES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </Select>
              </div>
              <div className="w-full sm:w-auto sm:min-w-[165px]">
                <Label className="text-[11px]">Tri des graphiques</Label>
                <Select value={tri} onChange={(e) => setTri(e.target.value)}>
                  <option value="nom">Par nom</option>
                  <option value="valeur">Plus grand au plus petit</option>
                </Select>
              </div>
            </>
          )}
          <div className="pb-2 text-[11.5px] font-medium text-muted-foreground">
            {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : periode.label)}
          </div>
        </div>

        {error && <div className="hint warning">{error}</div>}

        {t && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-violet-500 to-indigo-500 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(t.reservations)}</div>
                  <div className="stat-label mt-0.5">Billets</div>
                </div>
                <div className="stat-badge"><CalendarIcon size={15} /></div>
              </div>
              <Ecart actuel={t.reservations} precedent={prec?.reservations} comparaison={periode.comparaison} />
            </Card>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500 to-teal-400 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(t.passagers)}</div>
                  <div className="stat-label mt-0.5">Total passagers</div>
                </div>
                <div className="stat-badge success"><UsersIcon size={15} /></div>
              </div>
              <Ecart actuel={t.passagers} precedent={prec?.passagers} comparaison={periode.comparaison} />
            </Card>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-orange-500 to-amber-400 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{nombre(t.montant)}</div>
                  <div className="stat-label mt-0.5">Montant total (Ar)</div>
                </div>
                <div className="stat-badge orange"><WalletIcon size={15} /></div>
              </div>
              <Ecart actuel={t.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
            </Card>
            <Card className="relative overflow-hidden p-3.5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500 to-violet-500 opacity-80" />
              <div className="stat-head">
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-normal tracking-tight tabular-nums text-foreground break-words">{t.gares}</div>
                  <div className="stat-label mt-0.5">Gares de départ</div>
                </div>
                <div className="stat-badge purple"><MapPinIcon size={15} /></div>
              </div>
            </Card>
          </div>
        )}
      </Card>

      {vide && <Card className="p-4 text-xs text-muted-foreground">Aucune donnée pour cette période.</Card>}

      {data && !vide && admin && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-4 sm:px-5">
            <CardTitle className="text-sm font-semibold">
              Histogramme dans le temps : montant (Ar){" "}
              {groupe === "toutes"
                ? "par gare, zone et catégorie"
                : `par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div>
                <Label className="text-[11px]">Évolution par</Label>
                <Select value={gran} onChange={(e) => setGran(e.target.value)}>
                  {GRANULARITES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Barres</Label>
                <Select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                  <option value="toutes">4 variables côte à côte</option>
                  {DIMENSIONS.map(([k, label]) => <option key={k} value={k}>{label} seule</option>)}
                </Select>
              </div>
              {DIMENSIONS.map(([cle, label]) => (
                <div key={cle}>
                  <Label className="text-[11px]">Filtre : {label}</Label>
                  <Select value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })}>
                    <option value="">Tous</option>
                    {options[cle].map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
              ))}
            </div>
            <p className="hint m-0 text-[11.5px]">
              Survolez une période pour afficher la ventilation détaillée par gare, zone et catégorie.
            </p>
            <div className="w-full h-[250px] sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unifie.serie} barGap={3} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10.5, fill: tickColor }}
                    tickFormatter={dateCourte}
                    height={36}
                  />
                  <YAxis {...axeY} width={54} />
                  <Tooltip
                    cursor={{ fill: cursorFill, radius: 6 }}
                    content={<InfoBulle dateLong={(v) => libellePeriode(v, data.granularite, true)} />}
                  />
                  <Legend
                    verticalAlign="top"
                    iconType="circle"
                    iconSize={7}
                    wrapperStyle={{ fontSize: "11px", paddingBottom: "8px", color: tickColor }}
                  />
                  {unifie.series.map((sr) => (
                    <Bar
                      key={sr.key}
                      stackId={sr.stack}
                      dataKey={(d) => d[sr.key] || 0}
                      name={sr.name}
                      fill={sr.couleur}
                      maxBarSize={24}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            {filtrees.length === 0 && <div className="hint warning">Aucune donnée pour ces filtres.</div>}
          </CardContent>
        </Card>
      )}

      {vues && !vide && !admin && (
        <Tabs defaultValue="gares-zones">
          <TabsList>
            <TabsTrigger value="gares-zones">
              <MapPinIcon size={14} /> Gares &amp; Zones
            </TabsTrigger>
            <TabsTrigger value="categories-agents">
              <UsersIcon size={14} /> Catégories &amp; Caissiers
            </TabsTrigger>
            <TabsTrigger value="comparaison-evolution">
              <BarChartIcon size={14} /> Comparaison &amp; Évolution
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gares-zones">
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              <CompactChartCard
                titre={`${libelle} par gare de départ`}
                badge={`${vues.depart.length} gare${vues.depart.length > 1 ? "s" : ""}`}
                hauteur={235}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vues.depart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis {...axeGares} />
                    <YAxis {...axeY} />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<GlassChartTooltip unit={unite} />} />
                    <Bar dataKey={mesure} name={libelle} fill="url(#barCobalt)" maxBarSize={26} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CompactChartCard>

              <CompactChartCard
                titre={`${libelle} par gare d'arrivée`}
                badge={`${vues.arrivee.length} gare${vues.arrivee.length > 1 ? "s" : ""}`}
                hauteur={235}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vues.arrivee} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis {...axeGares} />
                    <YAxis {...axeY} />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<GlassChartTooltip unit={unite} />} />
                    <Bar dataKey={mesure} name={libelle} fill="url(#barCopper)" maxBarSize={26} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CompactChartCard>

              <CompactChartCard
                titre={`${libelle} par zone`}
                badge={`${data.parZone.length} zone${data.parZone.length > 1 ? "s" : ""}`}
                hauteur={235}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.parZone} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: tickColor, fontSize: 10.5 }} height={30} />
                    <YAxis {...axeY} />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<GlassChartTooltip unit={unite} />} />
                    <Bar dataKey={mesure} name={libelle} fill="url(#barEmerald)" maxBarSize={26} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CompactChartCard>
            </div>
          </TabsContent>

          <TabsContent value="categories-agents">
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <CompactChartCard
                titre={`${libelle} par catégorie`}
                badge={`${vues.categorie.length} cat.`}
                hauteur={245}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={vues.categorie}
                      dataKey={mesure}
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={vues.categorie.length > 1 ? 3 : 0}
                      cornerRadius={4}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {vues.categorie.map((_, i) => (
                        <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                      ))}
                    </Pie>
                    <text
                      x="50%"
                      y="44%"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ fontSize: "15px", fontWeight: 600, fill: dark ? "#f4f4fb" : "#0f1120" }}
                    >
                      {formatAxisCompact(vues.totalCategorie)}
                    </text>
                    <text
                      x="50%"
                      y="53%"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ fontSize: "10px", fill: tickColor }}
                    >
                      {unite}
                    </text>
                    <Tooltip content={<GlassChartTooltip unit={unite} />} />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: "11px", color: tickColor }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CompactChartCard>

              <CompactChartCard
                titre={`${libelle} par caissier`}
                badge={`${vues.caissier.length} agent${vues.caissier.length > 1 ? "s" : ""}`}
                hauteur={245}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vues.caissier} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10.5, fill: tickColor }} height={32} />
                    <YAxis {...axeY} />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<GlassChartTooltip unit={unite} />} />
                    <Bar dataKey={mesure} name={libelle} fill="url(#barViolet)" maxBarSize={26} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CompactChartCard>
            </div>
          </TabsContent>

          <TabsContent value="comparaison-evolution">
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              <CompactChartCard
                titre={`${libelle} par gare : départs et arrivées`}
                badge={`${vues.comparaison.length} gares`}
                hauteur={255}
                className="lg:col-span-7"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vues.comparaison} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis {...axeGares} />
                    <YAxis {...axeY} />
                    <Tooltip cursor={{ fill: cursorFill, radius: 6 }} content={<GlassChartTooltip unit={unite} />} />
                    <Legend
                      verticalAlign="top"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: "11px", paddingBottom: "4px", color: tickColor }}
                    />
                    <Bar dataKey="depart" name="Au départ" fill="url(#barCobalt)" maxBarSize={18} radius={[5, 5, 0, 0]} />
                    <Bar dataKey="arrivee" name="À l'arrivée" fill="url(#barCopper)" maxBarSize={18} radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CompactChartCard>

              <CompactChartCard
                titre={`Évolution dans le temps (par ${data.granularite})`}
                badge={periode.label}
                hauteur={255}
                className="lg:col-span-5"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.evolution} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                    <ChartGradients />
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10.5, fill: tickColor }}
                      tickFormatter={dateCourte}
                      height={30}
                    />
                    <YAxis {...axeY} />
                    <Tooltip
                      cursor={{ stroke: "rgba(139, 92, 246, 0.35)", strokeDasharray: "4 4" }}
                      content={
                        <GlassChartTooltip
                          unit={unite}
                          labelFormatter={(v) => libellePeriode(v, data.granularite, true)}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={mesure}
                      name={libelle}
                      stroke="#8b5cf6"
                      strokeWidth={2.2}
                      fill="url(#areaViolet)"
                      dot={{ r: 3, fill: "#8b5cf6", strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#a78bfa", stroke: dark ? "#0b0a18" : "#ffffff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CompactChartCard>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
