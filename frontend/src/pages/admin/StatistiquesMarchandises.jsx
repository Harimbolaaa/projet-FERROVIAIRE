import { useEffect, useMemo, useRef, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import Pagination from "../../components/Pagination";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  PackageIcon,
  PrintIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  CalendarIcon,
  ScaleIcon,
  WalletIcon,
  ClipboardListIcon,
} from "../../components/Icons";

const LIMIT = 15;
const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");
const VIDE = () => ({ colis: 0, town: 0, poids: 0, montant: 0 });
// Toutes les périodes sauf "Toutes les dates" : le rapport porte toujours sur une période précise.
const MODES = ["jour", "mois", "semestre", "annee", "plage"];

// Statistiques des marchandises (admin) : même principe que les statistiques voyageurs
// (période obligatoire, tableau regroupé, totaux, PDF, impression, Excel).
export default function StatistiquesMarchandises() {
  const [periode, setPeriode] = useState(() => calculerPeriode("mois"));
  const [agent, setAgent] = useState("");
  const [agents, setAgents] = useState([]);
  const [busy, setBusy] = useState("");
  const [exportError, setExportError] = useState("");
  const [page, setPage] = useState(1);
  const [exportMode, setExportMode] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    api.get("/users/noms", { params: { role: "marchandise" } }).then((r) => setAgents(r.data)).catch(() => {});
  }, []);

  // Le serveur renvoie les lignes déjà regroupées (date, trajet, zone, type).
  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode);
    if (agent) p.agent = agent;
    return p;
  }, [periode, agent]);
  const { data, loading, error: loadError } = useApi("/marchandises/tableau", params);
  const error = exportError || loadError;

  // Colonnes = les types proposés, plus ceux présents dans les données (aucune ligne ne reste hors colonnes).
  const types = useMemo(() => {
    if (!data) return [];
    const liste = [...data.types];
    data.lignes.forEach((l) => { if (!liste.includes(l.type)) liste.push(l.type); });
    return liste;
  }, [data]);

  // Une ligne par date + gare de départ + gare d'arrivée + zone.
  const tableRows = useMemo(() => {
    if (!data) return [];
    const map = new Map();
    data.lignes.forEach((l) => {
      const key = `${l.date}|${l.depart}|${l.arrivee}|${l.zone}`;
      if (!map.has(key)) {
        map.set(key, { date: l.date, depart: l.depart, arrivee: l.arrivee, zone: l.zone ? `Zone ${l.zone}` : "-", total: VIDE(), groupes: {} });
      }
      const line = map.get(key);
      const g = line.groupes[l.type] || (line.groupes[l.type] = VIDE());
      ["colis", "town", "poids", "montant"].forEach((k) => { g[k] += l[k]; line.total[k] += l[k]; });
    });
    return Array.from(map.values());
  }, [data]);

  const totals = useMemo(() => {
    const t = { total: VIDE(), groupes: {} };
    types.forEach((c) => { t.groupes[c] = VIDE(); });
    tableRows.forEach((line) => {
      Object.entries(line.groupes).forEach(([c, g]) => {
        ["colis", "town", "poids", "montant"].forEach((k) => { t.groupes[c][k] += g[k]; t.total[k] += g[k]; });
      });
    });
    return t;
  }, [tableRows, types]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(tableRows.length / LIMIT)));
  const visibleRows = exportMode ? tableRows : tableRows.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const nomAgent = agents.find((a) => String(a.id) === String(agent))?.nom;
  const periodLabel = periode.label + (nomAgent ? ` — Caissier : ${nomAgent}` : "");
  const fileBase = `Statistiques_marchandises_${periode.label.replace(/[^0-9A-Za-zÀ-ÿ]+/g, "_")}`;
  const groupe = (line, c) => line.groupes[c] || VIDE();
  const vide = (v) => (v ? fmt(v) : "");

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const aoa = [
      ["Gare FCE Fianarantsoa — Statistiques des marchandises"],
      [periodLabel],
      [],
      ["Date", "Gare de départ", "Gare d'arrivée", "Zone", "Colis", "Town", "Poids (kg)", "Montant (Ar)",
        ...types.flatMap((c) => [`${c} Colis`, `${c} Poids`, `${c} Montant`])],
    ];
    tableRows.forEach((line) => {
      aoa.push([
        formatDateFR(line.date), line.depart, line.arrivee, line.zone,
        line.total.colis, line.total.town, line.total.poids, line.total.montant,
        ...types.flatMap((c) => [groupe(line, c).colis, groupe(line, c).poids, groupe(line, c).montant]),
      ]);
    });
    aoa.push([
      `TOTAL : ${fmt(totals.total.montant)}`, "", "", "", totals.total.colis, totals.total.town, totals.total.poids, totals.total.montant,
      ...types.flatMap((c) => [totals.groupes[c].colis, totals.groupes[c].poids, totals.groupes[c].montant]),
    ]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 12 }, { wch: 14 },
      ...types.flatMap((c) => [{ wch: c.length + 8 }, { wch: c.length + 8 }, { wch: c.length + 10 }])];
    XLSX.utils.book_append_sheet(wb, ws, "Statistiques");
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
  };

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setBusy("pdf");
    setExportError("");
    setExportMode(true);
    try {
      reportRef.current.classList.add("pdf-export");
      await new Promise((resolve) => setTimeout(resolve, 80));
      const canvas = await html2canvas(reportRef.current, { scale: 1.6, backgroundColor: "#ffffff", logging: false });
      reportRef.current.classList.remove("pdf-export");
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 6;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height * imgW) / canvas.width;
      let remaining = imgH;
      let offset = 0;
      pdf.addImage(imgData, "PNG", margin, margin, imgW, imgH);
      remaining -= pageH - margin * 2;
      while (remaining > 0) {
        offset += pageH - margin * 2;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", margin, margin - offset, imgW, imgH);
        remaining -= pageH - margin * 2;
      }
      const url = URL.createObjectURL(pdf.output("blob"));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileBase}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (e) {
      reportRef.current?.classList.remove("pdf-export");
      console.error(e);
      setExportError("Erreur lors de la génération du PDF : " + (e?.message || e));
    } finally {
      setExportMode(false);
      setBusy("");
    }
  };

  const printReport = () => {
    const previousTitle = document.title;
    document.title = "";
    setExportMode(true);
    const restoreTitle = () => {
      document.title = previousTitle;
      setExportMode(false);
      window.removeEventListener("afterprint", restoreTitle);
    };
    window.addEventListener("afterprint", restoreTitle);
    window.setTimeout(() => window.print(), 80);
    window.setTimeout(restoreTitle, 3000);
  };

  const exportImpossible = !data || tableRows.length === 0;

  return (
    <div>
      <div className="topbar no-print">
        <h1><PackageIcon size={22} /> Statistiques Marchandises — Administration</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn secondary" onClick={printReport} disabled={exportImpossible}><PrintIcon size={15} /> Imprimer</button>
          <button className="btn" onClick={exportPdf} disabled={busy === "pdf" || exportImpossible}>
            <DownloadIcon size={15} /> {busy === "pdf" ? "PDF..." : "Télécharger en PDF"}
          </button>
          <button className="btn success" onClick={exportExcel} disabled={exportImpossible}><FileSpreadsheetIcon size={15} /> Exporter en Excel</button>
        </div>
      </div>

      <div className="card no-print">
        <h3><CalendarIcon size={17} /> Période (obligatoire)</h3>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <PeriodPicker value={periode} onChange={(p) => { setPeriode(p); setPage(1); }} modes={MODES} />
          <div className="form-row" style={{ marginBottom: 0, minWidth: 150 }}>
            <label>Caissier</label>
            <select value={agent} onChange={(e) => { setAgent(e.target.value); setPage(1); }}>
              <option value="">Tous</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </select>
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", paddingBottom: 8 }}>
            {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : `${tableRows.length} ligne(s) — ${periodLabel}`)}
          </div>
        </div>
        {error && <div style={{ marginTop: 10, color: "var(--danger)", fontSize: 13 }}>{error}</div>}
        <div className="grid grid-4" style={{ marginTop: 16 }}>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{fmt(totals.total.colis)}</div><div className="stat-label">Colis</div></div>
              <div className="stat-badge"><PackageIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{fmt(totals.total.poids)}</div><div className="stat-label">Poids total (kg)</div></div>
              <div className="stat-badge success"><ScaleIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{fmt(totals.total.montant)}</div><div className="stat-label">Montant total (Ar)</div></div>
              <div className="stat-badge orange"><WalletIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{data?.enregistrements ?? 0}</div><div className="stat-label">Enregistrements</div></div>
              <div className="stat-badge purple"><ClipboardListIcon size={18} /></div>
            </div>
          </div>
        </div>
      </div>

      <div className="stats-report" ref={reportRef}>
        <div className="print-report-header">
          <img className="print-report-logo" src="/logo-fce.png" alt="Logo FCE" />
          <div>
            <div className="print-report-title">Gare FCE Fianarantsoa</div>
            <div className="print-report-subtitle">Statistiques des marchandises - {periodLabel}</div>
          </div>
        </div>

        <div className="report-header">
          <img className="report-header-logo" src="/logo-fce.png" alt="Logo FCE" />
          <div>
            <h2>Gare FCE Fianarantsoa</h2>
            <h3>Statistiques des marchandises — {periodLabel}</h3>
          </div>
        </div>

        <div className="report-table-block">
          <div className="report-scroll">
            <table className="report-table big-table">
              <thead>
                <tr>
                  <th rowSpan={2}>Date</th>
                  <th rowSpan={2}>Gare de départ</th>
                  <th rowSpan={2}>Gare d'arrivée</th>
                  <th rowSpan={2}>Zone</th>
                  <th rowSpan={2}>Colis</th>
                  <th rowSpan={2}>Town</th>
                  <th rowSpan={2}>Poids (kg)</th>
                  <th rowSpan={2}>Montant (Ar)</th>
                  {types.map((c) => <th key={c} colSpan={3}>{c}</th>)}
                </tr>
                <tr>
                  {types.map((c) => [<th key={c + "c"}>Colis</th>, <th key={c + "p"}>Poids</th>, <th key={c + "m"}>Montant</th>])}
                </tr>
              </thead>
              <tbody>
                {tableRows.length === 0 && (
                  <tr><td colSpan={8 + types.length * 3}>{loading ? "Chargement..." : "Aucune donnée pour cette période."}</td></tr>
                )}
                {visibleRows.map((line, i) => (
                  <tr key={i}>
                    <td>{formatDateFR(line.date)}</td>
                    <td>{line.depart}</td>
                    <td>{line.arrivee}</td>
                    <td>{line.zone}</td>
                    <td>{fmt(line.total.colis)}</td>
                    <td>{vide(line.total.town)}</td>
                    <td>{vide(line.total.poids)}</td>
                    <td>{fmt(line.total.montant)}</td>
                    {types.map((c) => {
                      const g = groupe(line, c);
                      return [<td key={c + "c"}>{vide(g.colis)}</td>, <td key={c + "p"}>{vide(g.poids)}</td>, <td key={c + "m"}>{vide(g.montant)}</td>];
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>TOTAL : {fmt(totals.total.montant)}</td>
                  <td>{fmt(totals.total.colis)}</td>
                  <td>{fmt(totals.total.town)}</td>
                  <td>{fmt(totals.total.poids)}</td>
                  <td>{fmt(totals.total.montant)}</td>
                  {types.map((c) => [
                    <td key={c + "c"}>{fmt(totals.groupes[c].colis)}</td>,
                    <td key={c + "p"}>{fmt(totals.groupes[c].poids)}</td>,
                    <td key={c + "m"}>{fmt(totals.groupes[c].montant)}</td>,
                  ])}
                </tr>
              </tfoot>
            </table>
          </div>
          {!exportMode && <Pagination className="no-print" page={safePage} limit={LIMIT} total={tableRows.length} onChange={setPage} />}
        </div>
      </div>
    </div>
  );
}
