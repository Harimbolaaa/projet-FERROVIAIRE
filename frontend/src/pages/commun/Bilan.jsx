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
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

const DIMENSIONS = [["depart", "Gare de départ"], ["arrivee", "Gare d'arrivée"], ["zone", "Zone"], ["categorie", "Catégorie"]];
const FAMILLES = {
  depart: ["#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd"],
  arrivee: ["#15803d", "#16a34a", "#22c55e", "#4ade80", "#86efac"],
  zone: ["#c2410c", "#ea580c", "#f97316", "#fb923c", "#fdba74"],
  categorie: ["#6d28d9", "#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"],
};
const MAX_TOUTES = 4;
const MAX_SERIES = 8;
const GRANULARITES = [["jour", "Jour"], ["mois", "Mois"], ["annee", "Année"]];
const libellePeriode = (v, gran, long) => (gran === "annee" ? v : gran === "mois" ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : long ? formatDateFR(v) : formatDateFR(v).slice(0, 5));
const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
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
      {pct > 0 ? "▲ +" : pct < 0 ? "▼ −" : "= "}{Math.abs(pct).toFixed(1).replace(".", ",")} % par rapport à {comparaison}
    </div>
  );
}

function Graphique({ titre, hauteur = 320, children }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>{titre}</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: hauteur }}>
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function InfoBulle({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const bloc = (titre, obj) => (
    <div className="mt-1.5">
      <b className="text-foreground">{titre}</b>
      {Object.entries(obj).sort((a, b) => b[1].montant - a[1].montant).slice(0, 5).map(([nom, v]) => (
        <div key={nom} className="text-muted-foreground tabular-nums">
          {nom} : {formatNombre(v.montant)} Ar · {formatNombre(v.passagers)} pass.
        </div>
      ))}
    </div>
  );
  return (
    <div className="rounded-xl border border-slate-900/12 dark:border-white/[0.11] bg-white/92 dark:bg-[#0b0a18]/92 backdrop-blur-2xl p-3 text-xs shadow-2xl max-w-[340px]">
      <b className="text-foreground">{dateLong(d.name)}</b>
      <div className="mt-0.5 tabular-nums">
        Montant : <b>{formatNombre(d.montant)} Ar</b> · Passagers : <b>{formatNombre(d.passagers)}</b>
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
  const gridColor = dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)";
  const tickColor = dark ? "#94a3b8" : "#475569";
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
    return {
      depart: trier(data.parGareDepart),
      arrivee: trier(data.parGareArrivee),
      categorie: trier(data.parCategorie).filter((d) => d[mesure] > 0),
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
        couleur: toutes ? FAMILLES[dim][i % FAMILLES[dim].length] : COLORS[i % COLORS.length],
      }));
      if (classees.length > max) series.push({ key: `${dim}|Autres`, stack: toutes ? dim : "montant", name: toutes ? `${label} : Autres` : "Autres", couleur: "#9ca3af" });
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
  const axeGares = { dataKey: "name", tick: { fontSize: 10, fill: tickColor }, interval: 0, angle: -20, textAnchor: "end", height: 60 };

  return (
    <div className="space-y-5">
      <div className="topbar">
        <h1><BarChartIcon size={22} /> {titre}</h1>
      </div>

      <Card className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <PeriodPicker value={periode} onChange={setPeriode} />
          <div className="min-w-[150px]">
            <Label>Caissier</Label>
            <Select value={caissier} onChange={(e) => setCaissier(e.target.value)}>
              <option value="">Tous</option>
              {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </Select>
          </div>
          {!admin && (
            <>
              <div className="min-w-[140px]">
                <Label>Mesure affichée</Label>
                <Select value={mesure} onChange={(e) => setMesure(e.target.value)}>
                  {MESURES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </Select>
              </div>
              <div className="min-w-[170px]">
                <Label>Tri des graphiques</Label>
                <Select value={tri} onChange={(e) => setTri(e.target.value)}>
                  <option value="nom">Par nom</option>
                  <option value="valeur">Du plus grand au plus petit</option>
                </Select>
              </div>
            </>
          )}
          <div className="pb-2 text-xs font-medium text-muted-foreground">
            {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : periode.label)}
          </div>
        </div>

        {error && <div className="hint warning">{error}</div>}

        {t && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <div className="stat-head">
                <div>
                  <div className="stat tabular-nums">{nombre(t.reservations)}</div>
                  <div className="stat-label">Billets</div>
                </div>
                <div className="stat-badge"><CalendarIcon size={18} /></div>
              </div>
              <Ecart actuel={t.reservations} precedent={prec?.reservations} comparaison={periode.comparaison} />
            </Card>
            <Card className="p-5">
              <div className="stat-head">
                <div>
                  <div className="stat tabular-nums">{nombre(t.passagers)}</div>
                  <div className="stat-label">Total passagers</div>
                </div>
                <div className="stat-badge success"><UsersIcon size={18} /></div>
              </div>
              <Ecart actuel={t.passagers} precedent={prec?.passagers} comparaison={periode.comparaison} />
            </Card>
            <Card className="p-5">
              <div className="stat-head">
                <div>
                  <div className="stat tabular-nums">{nombre(t.montant)}</div>
                  <div className="stat-label">Montant total (Ar)</div>
                </div>
                <div className="stat-badge orange"><WalletIcon size={18} /></div>
              </div>
              <Ecart actuel={t.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
            </Card>
            <Card className="p-5">
              <div className="stat-head">
                <div>
                  <div className="stat tabular-nums">{t.gares}</div>
                  <div className="stat-label">Gares de départ</div>
                </div>
                <div className="stat-badge purple"><MapPinIcon size={18} /></div>
              </div>
            </Card>
          </div>
        )}
      </Card>

      {vide && <Card className="p-6 text-sm text-muted-foreground">Aucune donnée pour cette période.</Card>}

      {data && !vide && admin && (
        <Card>
          <CardHeader>
            <CardTitle>
              Histogramme dans le temps : montant (Ar) {groupe === "toutes" ? "par gare de départ, gare d'arrivée, zone et catégorie" : `par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="min-w-[130px]">
                <Label>Évolution par</Label>
                <Select value={gran} onChange={(e) => setGran(e.target.value)}>
                  {GRANULARITES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </Select>
              </div>
              <div className="min-w-[180px]">
                <Label>Barres</Label>
                <Select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                  <option value="toutes">Les 4 variables côte à côte</option>
                  {DIMENSIONS.map(([k, label]) => <option key={k} value={k}>{label} seule</option>)}
                </Select>
              </div>
              {DIMENSIONS.map(([cle, label]) => (
                <div key={cle} className="min-w-[140px]">
                  <Label>Filtre : {label}</Label>
                  <Select value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })}>
                    <option value="">Tous</option>
                    {options[cle].map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </div>
              ))}
            </div>
            <p className="hint" style={{ marginTop: 0 }}>
              Pour chaque période (axe horizontal), les barres donnent le montant (Ar) : en mode « côte à côte », une barre par variable (bleu = gare de départ, vert = gare d'arrivée, orange = zone, violet = catégorie), chacune découpée par valeur. Survolez une période pour voir le détail.
            </p>
            <div style={{ height: 480 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unifie.serie}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} tickFormatter={dateCourte} height={50}
                    label={{ value: { jour: "Jour", mois: "Mois", annee: "Année" }[data.granularite], position: "insideBottom", offset: -2, fontSize: 11, fill: tickColor }} />
                  <YAxis tick={{ fontSize: 11, fill: tickColor }} tickFormatter={nombre} label={{ value: "Montant (Ar)", angle: -90, position: "insideLeft", fontSize: 11, fill: tickColor }} />
                  <Tooltip content={<InfoBulle dateLong={(v) => libellePeriode(v, data.granularite, true)} />} />
                  <Legend verticalAlign="top" />
                  {unifie.series.map((sr) => (
                    <Bar key={sr.key} stackId={sr.stack} dataKey={(d) => d[sr.key] || 0} name={sr.name} fill={sr.couleur} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            {filtrees.length === 0 && <div className="hint warning">Aucune donnée pour ces filtres.</div>}
          </CardContent>
        </Card>
      )}

      {vues && !vide && !admin && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Graphique titre={`${libelle} par gare de départ`}>
              <BarChart data={vues.depart}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis {...axeGares} />
                <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`${libelle} par catégorie`}>
              <PieChart>
                <Pie data={vues.categorie} dataKey={mesure} nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ value }) => nombre(value)} isAnimationActive={false}>
                  {vues.categorie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={nombre} />
                <Legend />
              </PieChart>
            </Graphique>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Graphique titre={`${libelle} par zone`} hauteur={300}>
              <BarChart data={data.parZone}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#16a34a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`${libelle} par gare d'arrivée`}>
              <BarChart data={vues.arrivee}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis {...axeGares} />
                <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </Graphique>
          </div>

          <Graphique titre={`${libelle} par gare : départs et arrivées`} hauteur={380}>
            <BarChart data={vues.comparaison}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis {...axeGares} tick={{ fontSize: 11, fill: tickColor }} height={70} />
              <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
              <Tooltip formatter={nombre} />
              <Legend />
              <Bar dataKey="depart" name="Au départ" fill="#2563eb" radius={[6, 6, 0, 0]} />
              <Bar dataKey="arrivee" name="À l'arrivée" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </Graphique>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Graphique titre={`${libelle} par caissier`} hauteur={300}>
              <BarChart data={vues.caissier}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`Évolution dans le temps (par ${data.granularite})`} hauteur={300}>
              <LineChart data={data.evolution}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: tickColor }} tickFormatter={dateCourte} />
                <YAxis tickFormatter={nombre} tick={{ fill: tickColor, fontSize: 11 }} />
                <Tooltip formatter={nombre} labelFormatter={(v) => libellePeriode(v, data.granularite, true)} />
                <Line type="monotone" dataKey={mesure} stroke="#2563eb" strokeWidth={2.5} name={libelle} />
              </LineChart>
            </Graphique>
          </div>
        </div>
      )}
    </div>
  );
}
