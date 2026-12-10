import { useEffect, useMemo, useRef, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import Pagination from "../../components/Pagination";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  FileTextIcon,
  PrintIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  CalendarIcon,
  UsersIcon,
  WalletIcon,
  ClipboardListIcon,
  MapPinIcon,
} from "../../components/Icons";

const LIMIT = 15;
const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");
const EMPTY_GROUP = () => ({ nombre: 0, montant: 0 });
const MODES = ["jour", "mois", "semestre", "annee", "plage"];

export default function AdminDashboard() {
  const [periode, setPeriode] = useState(() => calculerPeriode("mois"));
  const [caissier, setCaissier] = useState("");
  const [caissiers, setCaissiers] = useState([]);
  const [busy, setBusy] = useState("");
  const [exportError, setExportError] = useState("");
  const [page, setPage] = useState(1);
  const [exportMode, setExportMode] = useState(false);
  const reportRef = useRef(null);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode);
    if (caissier) p.caissier = caissier;
    return p;
  }, [periode, caissier]);
  const { data, loading, error: loadError } = useApi("/stats/tableau", params);
  const error = exportError || loadError;

  const categories = useMemo(() => {
    if (!data) return [];
    const liste = [...data.categories];
    data.lignes.forEach((l) => { if (!liste.includes(l.categorie)) liste.push(l.categorie); });
    return liste;
  }, [data]);

  const tableRows = useMemo(() => {
    if (!data) return [];
    const map = new Map();
    data.lignes.forEach((l) => {
      const key = `${l.date}|${l.depart}|${l.arrivee}|${l.billet}`;
      if (!map.has(key)) {
        map.set(key, { date: l.date, depart: l.depart, arrivee: l.arrivee, zone: "-", billet: l.billet, passagers: 0, montant: 0, groupes: {} });
      }
      const line = map.get(key);
      if (line.zone === "-" && l.zone_numero) line.zone = `Zone ${l.zone_numero}`;
      const g = line.groupes[l.categorie] || (line.groupes[l.categorie] = EMPTY_GROUP());
      g.nombre += l.nombre;
      g.montant += l.montant;
      line.passagers += l.nombre;
      line.montant += l.montant;
    });
    return Array.from(map.values());
  }, [data]);

  const totals = useMemo(() => {
    const t = { nombre: 0, montant: 0, groupes: {} };
    categories.forEach((c) => { t.groupes[c] = EMPTY_GROUP(); });
    tableRows.forEach((line) => {
      Object.entries(line.groupes).forEach(([c, g]) => {
        t.groupes[c].nombre += g.nombre;
        t.groupes[c].montant += g.montant;
        t.nombre += g.nombre;
        t.montant += g.montant;
      });
    });
    return t;
  }, [tableRows, categories]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(tableRows.length / LIMIT)));
  const visibleRows = exportMode ? tableRows : tableRows.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const nomCaissier = caissiers.find((c) => String(c.id) === String(caissier))?.nom;
  const periodLabel = periode.label + (nomCaissier ? ` — Caissier : ${nomCaissier}` : "");
  const fileBase = `Statistiques_${periode.label.replace(/[^0-9A-Za-zÀ-ÿ]+/g, "_")}`;
  const groupe = (line, c) => line.groupes[c] || EMPTY_GROUP();

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const aoa = [
      ["Gare FCE Fianarantsoa — Statistiques des voyageurs"],
      [periodLabel],
      [],
      [
        "Date", "Gare de départ", "Gare d'arrivée", "Zone", "Billet", "Nombre passagers",
        ...categories.flatMap((c) => [`${c} Nombre`, `${c} Montant`]),
      ],
    ];
    tableRows.forEach((line) => {
      aoa.push([
        formatDateFR(line.date), line.depart, line.arrivee, line.zone, line.billet, line.passagers,
        ...categories.flatMap((c) => [groupe(line, c).nombre, groupe(line, c).montant]),
      ]);
    });
    aoa.push([
      `TOTAL : ${fmt(totals.montant)}`, "", "", "", "", totals.nombre,
      ...categories.flatMap((c) => [totals.groupes[c].nombre, totals.groupes[c].montant]),
    ]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [
      { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 8 }, { wch: 10 }, { wch: 16 },
      ...categories.flatMap((c) => [{ wch: c.length + 8 }, { wch: c.length + 9 }]),
    ];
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
      const canvas = await html2canvas(reportRef.current, {
        scale: 1.6,
        backgroundColor: "#ffffff",
        logging: false,
      });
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
      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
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

  const cell = (group) => ({
    nombre: group.nombre ? group.nombre : "",
    montant: group.montant ? fmt(group.montant) : "",
  });
  const exportImpossible = !data || tableRows.length === 0;

  return (
    <div className="space-y-3.5">
      <div className="topbar no-print">
        <h1><FileTextIcon size={19} /> Statistiques Voyageurs — Administration</h1>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button variant="outline" size="sm" onClick={printReport} disabled={exportImpossible}>
            <PrintIcon size={14} /> Imprimer
          </Button>
          <Button size="sm" onClick={exportPdf} disabled={busy === "pdf" || exportImpossible}>
            <DownloadIcon size={14} /> {busy === "pdf" ? "PDF..." : "Télécharger en PDF"}
          </Button>
          <Button variant="success" size="sm" onClick={exportExcel} disabled={exportImpossible}>
            <FileSpreadsheetIcon size={14} /> Exporter en Excel
          </Button>
        </div>
      </div>

      <Card className="no-print">
        <CardHeader className="pb-2 pt-3.5 px-4 sm:px-5">
          <CardTitle className="text-sm"><CalendarIcon size={15} /> Période (obligatoire)</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-3.5 sm:px-5 space-y-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <PeriodPicker value={periode} onChange={(p) => { setPeriode(p); setPage(1); }} modes={MODES} />
            <div className="w-full sm:w-auto sm:min-w-[140px]">
              <Label className="text-[11px]">Caissier</Label>
              <Select value={caissier} onChange={(e) => { setCaissier(e.target.value); setPage(1); }}>
                <option value="">Tous</option>
                {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </Select>
            </div>
            <div className="pb-2 text-[11.5px] font-medium text-muted-foreground">
              {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : `${tableRows.length} ligne(s) — ${periodLabel}`)}
            </div>
          </div>

          {error && <div className="text-xs font-medium text-red-600 dark:text-red-400">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-3.5">
              <div className="stat-head">
                <div><div className="stat tabular-nums">{totals.nombre.toLocaleString("fr-FR")}</div><div className="stat-label">Voyageurs</div></div>
                <div className="stat-badge"><UsersIcon size={15} /></div>
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="stat-head">
                <div><div className="stat tabular-nums">{fmt(totals.montant)}</div><div className="stat-label">Montant total (Ar)</div></div>
                <div className="stat-badge orange"><WalletIcon size={15} /></div>
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="stat-head">
                <div><div className="stat tabular-nums">{data?.enregistrements ?? 0}</div><div className="stat-label">Enregistrements</div></div>
                <div className="stat-badge success"><ClipboardListIcon size={15} /></div>
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="stat-head">
                <div><div className="stat tabular-nums">{data?.gares ?? 0}</div><div className="stat-label">Gares de départ</div></div>
                <div className="stat-badge purple"><MapPinIcon size={15} /></div>
              </div>
            </Card>
          </div>
        </CardContent>
      </Card>

      <div className="stats-report rounded-2xl shadow-xl" ref={reportRef}>
        <div className="print-report-header">
          <img className="print-report-logo" src="/logo-fce.png" alt="Logo FCE" />
          <div>
            <div className="print-report-title">Gare FCE Fianarantsoa</div>
            <div className="print-report-subtitle">
              Statistiques des voyageurs - {periodLabel}
            </div>
          </div>
        </div>

        <div className="report-header">
          <img className="report-header-logo" src="/logo-fce.png" alt="Logo FCE" />
          <div>
            <h2>Gare FCE Fianarantsoa</h2>
            <h3>Statistiques des voyageurs — {periodLabel}</h3>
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
                  <th rowSpan={2}>Billet</th>
                  <th rowSpan={2}>Nombre passagers</th>
                  {categories.map((c) => <th key={c} colSpan={2}>{c}</th>)}
                </tr>
                <tr>
                  {categories.map((c) => [<th key={c + "n"}>Nombre</th>, <th key={c + "m"}>Montant</th>])}
                </tr>
              </thead>
              <tbody>
                {tableRows.length === 0 && (
                  <tr>
                    <td colSpan={6 + categories.length * 2}>{loading ? "Chargement..." : "Aucune donnée pour cette période."}</td>
                  </tr>
                )}
                {visibleRows.map((line, i) => (
                  <tr key={i}>
                    <td>{formatDateFR(line.date)}</td>
                    <td>{line.depart}</td>
                    <td>{line.arrivee}</td>
                    <td>{line.zone}</td>
                    <td>{line.billet}</td>
                    <td>{line.passagers}</td>
                    {categories.map((c) => {
                      const g = cell(groupe(line, c));
                      return [<td key={c + "n"}>{g.nombre}</td>, <td key={c + "m"}>{g.montant}</td>];
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5}>TOTAL : {fmt(totals.montant)}</td>
                  <td>{totals.nombre}</td>
                  {categories.map((c) => [
                    <td key={c + "n"}>{totals.groupes[c].nombre}</td>,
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
