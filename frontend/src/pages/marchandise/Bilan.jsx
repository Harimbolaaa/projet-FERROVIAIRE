import { useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatNombre, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import { useTheme } from "../../ThemeContext";
import { BarChartIcon, ClipboardListIcon, PackageIcon, ScaleIcon, WalletIcon } from "../../components/Icons";
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

const COLORS = ["#ea580c", "#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
// Variables du Bilan marchandises (admin) : on peut empiler les barres selon l'une d'elles et filtrer sur toutes.
const DIMENSIONS = [["depart", "Gare de départ"], ["arrivee", "Gare d'arrivée"], ["zone", "Zone"], ["designation", "Désignation"], ["type", "Type"]];
// Variables du Bilan marchandises du caissier : même principe, avec le client en plus, et sans aucune valeur monétaire.
const DIMENSIONS_CAISSIER = [["client", "Client"], ["depart", "Gare de départ"], ["arrivee", "Gare d'arrivée"], ["zone", "Zone"], ["type", "Type"], ["designation", "Désignation"]];
const FILTRES_VIDES = { client: "", depart: "", arrivee: "", zone: "", type: "", designation: "" };
const MAX_SERIES = 8;
const GRANULARITES = [["jour", "Jour"], ["mois", "Mois"], ["annee", "Année"]];
const libellePeriode = (v, gran, long) => (gran === "annee" ? v : gran === "mois" ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : long ? formatDateFR(v) : formatDateFR(v).slice(0, 5));

// Écart en % par rapport à la période précédente.
function Ecart({ actuel, precedent, comparaison }) {
  if (precedent === undefined || precedent === null) return null;
  if (!precedent) {
    return <div className="stat-delta">{actuel ? `Aucune expédition sur ${comparaison}` : ""}</div>;
  }
  const pct = ((actuel - precedent) / precedent) * 100;
  const sens = pct > 0 ? "up" : pct < 0 ? "down" : "";
  return (
    <div className={"stat-delta " + sens} title={`${formatNombre(precedent)} sur ${comparaison}`}>
      {pct > 0 ? "▲ +" : pct < 0 ? "▼ −" : "= "}{Math.abs(pct).toFixed(1).replace(".", ",")} % par rapport à {comparaison}
    </div>
  );
}

// Info-bulle du graphique : pour la période survolée, le poids (et le montant en version complète),
// puis le détail par zone, par type (et par désignation en version complète).
function InfoBulle({ active, payload, dateLong, complet }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const liste = (obj, n = 5) => Object.entries(obj).sort((a, b) => b[1].poids - a[1].poids).slice(0, n);
  const bloc = (titre, obj) => (
    <div style={{ marginTop: 6 }}>
      <b>{titre}</b>
      {liste(obj).map(([nom, v]) => <div key={nom}>{nom} : {formatNombre(v.poids)} kg{complet && <> · {formatNombre(v.montant)} Ar</>}</div>)}
    </div>
  );
  return (
    <div className="card" style={{ padding: 10, fontSize: 12, maxWidth: 320 }}>
      <b>{dateLong(d.name)}</b>
      <div>Poids : <b>{formatNombre(d.poids)} kg</b>{complet && <> · Montant : <b>{formatNombre(d.montant)} Ar</b></>}</div>
      {complet && bloc("Gare de départ", d.depart)}
      {complet && bloc("Gare d'arrivée", d.arrivee)}
      {bloc("Zone", d.zones || d.zone)}
      {bloc("Type", d.types || d.type)}
      {complet && bloc("Désignation", d.designation)}
    </div>
  );
}

// Info-bulle de l'histogramme du caissier : le poids de la période, puis sa répartition par client, gares, zone, type et désignation.
function InfoBulleCaissier({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="card" style={{ padding: 10, fontSize: 12, maxWidth: 320 }}>
      <b>{dateLong(d.name)}</b>
      <div>Poids : <b>{formatNombre(d.poids)} kg</b></div>
      {DIMENSIONS_CAISSIER.map(([dim, label]) => (
        <div key={dim} style={{ marginTop: 6 }}>
          <b>{label}</b>
          {Object.entries(d[dim]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nom, v]) => <div key={nom}>{nom} : {formatNombre(v)} kg</div>)}
        </div>
      ))}
    </div>
  );
}

// Deux versions du même graphique unique, dans le temps :
//  - simple (caissier) : histogramme du poids (kg) dans le temps, empilé selon le client, les gares, la zone, le type
//    ou la désignation (au choix), avec filtres sur ces six variables, sans aucune valeur monétaire ;
//  - complet (admin) : UN SEUL histogramme dont l'axe horizontal est le temps (jour, mois ou année) :
//    barres empilées = poids (kg) selon la variable choisie (gare de départ, gare d'arrivée, zone, désignation
//    ou type), courbe du montant (Ar) intégrée au même graphique ; filtres sur les cinq variables.
export default function Bilan({ titre = "Bilan des expéditions", parAgent = false, complet = false }) {
  const { resolved } = useTheme();
  const dark = resolved === "dark";
  const gridColor = dark ? "#334155" : "#e5e7eb";
  const tickColor = dark ? "#94a3b8" : "#4b5563";
  const couleurMontant = dark ? "#f8fafc" : "#111827";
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
    () => lignes.filter((l) => (!fZone || l.zone === fZone) && (!fType || l.type === fType) && (!complet || ((!fDesignation || l.designation === fDesignation) && (!fDepart || l.depart === fDepart) && (!fArrivee || l.arrivee === fArrivee)))),
    [lignes, fZone, fType, fDesignation, fDepart, fArrivee, complet]
  );
  const filtre = Boolean(fZone || fType || (complet && (fDesignation || fDepart || fArrivee)));

  // Regroupement par période (jour ou mois) : poids par type, détails pour l'info-bulle.
  const { serie, typesPresents, totaux } = useMemo(() => {
    const parPeriode = new Map();
    const tot = { expeditions: 0, colis: 0, poids: 0, montant: 0 };
    const ajouter = (obj, cle, l) => {
      obj[cle] = obj[cle] || { poids: 0, montant: 0 };
      obj[cle].poids += l.poids;
      obj[cle].montant += l.montant;
    };
    for (const l of filtrees) {
      if (!parPeriode.has(l.periode)) parPeriode.set(l.periode, { name: l.periode, poids: 0, montant: 0, zones: {}, types: {}, designations: {} });
      const g = parPeriode.get(l.periode);
      g.poids += l.poids;
      g.montant += l.montant;
      g[l.type] = (g[l.type] || 0) + l.poids;
      ajouter(g.zones, l.zone, l);
      ajouter(g.types, l.type, l);
      ajouter(g.designations, l.designation, l);
      tot.expeditions += l.expeditions; tot.colis += l.colis; tot.poids += l.poids; tot.montant += l.montant;
    }
    return { serie: [...parPeriode.values()], typesPresents: [...new Set(filtrees.map((l) => l.type))], totaux: tot };
  }, [filtrees]);

  // Histogramme du caissier : filtres sur les six variables, poids empilé selon la variable choisie.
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

  // Histogramme unique (admin) : par période, poids empilé selon la variable choisie (8 valeurs principales, puis « Autres »)
  // et montant ; chaque période garde le détail de toutes les variables pour l'info-bulle.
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
      if (!parPeriode.has(l.periode)) parPeriode.set(l.periode, { name: l.periode, poids: 0, montant: 0, depart: {}, arrivee: {}, zone: {}, designation: {}, type: {} });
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
  const mois = data?.granularite === "mois";
  const dateCourte = (v) => libellePeriode(v, data?.granularite);
  const dateLong = (v) => libellePeriode(v, data?.granularite, true);
  const libelleAxe = { jour: "Jour", mois: "Mois", annee: "Année" }[data?.granularite] || "Date";
  const vide = t && t.expeditions === 0;
  const affiche = filtreCourant ? (complet ? totaux : uniC.totaux) : t;

  return (
    <div>
      <div className="topbar"><h1><BarChartIcon size={22} /> {titre}</h1></div>

      <div className="card">
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <PeriodPicker value={periode} onChange={setPeriode} />
          {parAgent && (
            <div className="form-row" style={{ marginBottom: 0, minWidth: 150 }}>
              <label>Agent</label>
              <select value={agent} onChange={(e) => setAgent(e.target.value)}>
                <option value="">Tous</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
              </select>
            </div>
          )}
          <div style={{ fontSize: 13, color: "var(--muted)", paddingBottom: 8 }}>
            {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : periode.label)}
          </div>
        </div>
        {error && <div className="hint warning" style={{ marginTop: 10 }}>{error}</div>}
        {affiche && (
          <div className={complet ? "grid grid-4" : "grid grid-3"} style={{ marginTop: 16 }}>
            <div className="card">
              <div className="stat-head">
                <div><div className="stat">{nombre(affiche.expeditions)}</div><div className="stat-label">Expéditions</div></div>
                <div className="stat-badge"><ClipboardListIcon size={18} /></div>
              </div>
              <Ecart actuel={affiche.expeditions} precedent={prec?.expeditions} comparaison={periode.comparaison} />
            </div>
            <div className="card">
              <div className="stat-head">
                <div><div className="stat">{nombre(affiche.colis)}</div><div className="stat-label">Colis</div></div>
                <div className="stat-badge purple"><PackageIcon size={18} /></div>
              </div>
              <Ecart actuel={affiche.colis} precedent={prec?.colis} comparaison={periode.comparaison} />
            </div>
            <div className="card">
              <div className="stat-head">
                <div><div className="stat">{nombre(affiche.poids)}</div><div className="stat-label">Poids total (kg)</div></div>
                <div className="stat-badge success"><ScaleIcon size={18} /></div>
              </div>
              <Ecart actuel={affiche.poids} precedent={prec?.poids} comparaison={periode.comparaison} />
            </div>
            {complet && (
              <div className="card">
                <div className="stat-head">
                  <div><div className="stat">{nombre(affiche.montant)}</div><div className="stat-label">Montant total (Ar)</div></div>
                  <div className="stat-badge orange"><WalletIcon size={18} /></div>
                </div>
                <Ecart actuel={affiche.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
              </div>
            )}
          </div>
        )}
      </div>

      {vide && <div className="card" style={{ color: "var(--muted)" }}>Aucune expédition pour cette période.</div>}

      {data && !vide && (
        <div className="card">
          <h3><BarChartIcon size={17} /> {complet ? `Histogramme dans le temps : poids (kg) par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()} et montant (Ar)` : `Histogramme dans le temps : poids (kg) par ${DIMENSIONS_CAISSIER.find(([k]) => k === groupeC)[1].toLowerCase()}`}</h3>
          {!complet && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
              <div className="form-row" style={{ marginBottom: 0, minWidth: 170 }}>
                <label>Barres empilées par</label>
                <select value={groupeC} onChange={(e) => setGroupeC(e.target.value)}>
                  {DIMENSIONS_CAISSIER.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </div>
              {DIMENSIONS_CAISSIER.map(([dim, label]) => (
                <div className="form-row" key={dim} style={{ marginBottom: 0, minWidth: 140 }}>
                  <label>Filtre : {label}</label>
                  <select value={fc[dim]} onChange={(e) => setFc({ ...fc, [dim]: e.target.value })}>
                    <option value="">Tous</option>
                    {optionsC[dim].map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
          {complet && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
            <div className="form-row" style={{ marginBottom: 0, minWidth: 130 }}>
              <label>Zone</label>
              <select value={fZone} onChange={(e) => setFZone(e.target.value)}>
                <option value="">Toutes</option>
                {options.zones.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            </div>
            <div className="form-row" style={{ marginBottom: 0, minWidth: 130 }}>
              <label>Type</label>
              <select value={fType} onChange={(e) => setFType(e.target.value)}>
                <option value="">Tous</option>
                {options.types.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            {complet && (
              <>
                <div className="form-row" style={{ marginBottom: 0, minWidth: 130 }}>
                  <label>Évolution par</label>
                  <select value={gran} onChange={(e) => setGran(e.target.value)}>
                    {GRANULARITES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                </div>
                <div className="form-row" style={{ marginBottom: 0, minWidth: 170 }}>
                  <label>Barres empilées par</label>
                  <select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                    {DIMENSIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                </div>
                <div className="form-row" style={{ marginBottom: 0, minWidth: 150 }}>
                  <label>Gare de départ</label>
                  <select value={fDepart} onChange={(e) => setFDepart(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.departs.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
                <div className="form-row" style={{ marginBottom: 0, minWidth: 150 }}>
                  <label>Gare d'arrivée</label>
                  <select value={fArrivee} onChange={(e) => setFArrivee(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.arrivees.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
              </>
            )}
            {complet && (
              <div className="form-row" style={{ marginBottom: 0, minWidth: 160 }}>
                <label>Désignation</label>
                <select value={fDesignation} onChange={(e) => setFDesignation(e.target.value)}>
                  <option value="">Toutes</option>
                  {options.designations.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
            )}
          </div>
          )}
          <p className="hint" style={{ marginTop: 0 }}>
            {complet
              ? "Chaque barre est une période ; ses couleurs montrent la répartition du poids selon la variable choisie. La courbe noire est le montant (Ar, axe de droite). Survolez une période pour voir le détail par gare de départ, gare d'arrivée, zone, type et désignation."
              : "Chaque barre est une période ; ses couleurs montrent la répartition du poids selon la variable choisie. Survolez une période pour voir le détail par client, gare de départ, gare d'arrivée, zone, type et désignation."}
          </p>
          {complet ? (
            <div style={{ height: 480 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={uni.serie}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} tickFormatter={dateCourte} label={{ value: libelleAxe, position: "insideBottom", offset: -2, fontSize: 11, fill: tickColor }} height={50} />
                  <YAxis yAxisId="poids" tick={{ fontSize: 11, fill: tickColor }} tickFormatter={nombre} label={{ value: "Poids (kg)", angle: -90, position: "insideLeft", fontSize: 11, fill: tickColor }} />
                  <YAxis yAxisId="montant" orientation="right" tick={{ fontSize: 11, fill: tickColor }} tickFormatter={nombre} label={{ value: "Montant (Ar)", angle: 90, position: "insideRight", fontSize: 11, fill: tickColor }} />
                  <Tooltip content={<InfoBulle dateLong={dateLong} complet />} />
                  <Legend verticalAlign="top" />
                  {uni.cles.map((c, i) => (
                    <Bar key={c} yAxisId="poids" stackId="poids" dataKey={"s_" + c} name={`${c} (kg)`} fill={c === "Autres" ? "#9ca3af" : COLORS[i % COLORS.length]} />
                  ))}
                  <Line yAxisId="montant" type="monotone" dataKey="montant" name="Montant (Ar)" stroke={couleurMontant} strokeWidth={3} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ height: 460 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={uniC.serie}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} tickFormatter={dateCourte} label={{ value: libelleAxe, position: "insideBottom", offset: -2, fontSize: 11, fill: tickColor }} height={50} />
                  <YAxis tick={{ fontSize: 11, fill: tickColor }} tickFormatter={nombre} label={{ value: "Poids (kg)", angle: -90, position: "insideLeft", fontSize: 11, fill: tickColor }} />
                  <Tooltip content={<InfoBulleCaissier dateLong={dateLong} />} />
                  <Legend verticalAlign="top" />
                  {uniC.cles.map((c, i) => (
                    <Bar key={c} stackId="poids" dataKey={"s_" + c} name={`${c} (kg)`} fill={c === "Autres" ? "#9ca3af" : COLORS[i % COLORS.length]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {(complet ? filtrees : filtreesC).length === 0 && <div className="hint warning">Aucune donnée pour ces filtres.</div>}
        </div>
      )}
    </div>
  );
}
