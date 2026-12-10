import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { formatDateFR, formatNombre } from "../utils/dates";
import { PrintIcon, DownloadIcon, XIcon } from "./Icons";

export const LIGNES_PAR_PAGE = 11;
const LOGO = "/logo-fce.png";

function Logo() {
  const [absent, setAbsent] = useState(false);
  if (absent) return <div className="fac-logo-secours">FCE</div>;
  return <img className="fac-logo" src={LOGO} alt="Logo FCE" onError={() => setAbsent(true)} />;
}

// Découpe les lignes en pages de 11 : Facture 1, Facture 2, ... (toujours au moins une page).
export function decouper(lignes) {
  const pages = [];
  for (let i = 0; i < lignes.length; i += LIGNES_PAR_PAGE) pages.push(lignes.slice(i, i + LIGNES_PAR_PAGE));
  return pages.length ? pages : [[]];
}

function Page({ f, lignes, index, total, debut, sigle }) {
  const derniere = index === total - 1;
  return (
    <section className="fac-page">
      <header className="fac-entete">
        <Logo />
        <div className="fac-societe">
          <div className="fac-nom">FCE — Fianarantsoa Côte Est</div>
          <div>Gare de Fianarantsoa · Service Marchandises</div>
        </div>
        <div className="fac-titre">
          <strong>FACTURE{total > 1 ? ` ${index + 1}` : ""}</strong>
          <div>{sigle || "-"}</div>
          {total > 1 && <div>Page {index + 1} / {total}</div>}
        </div>
      </header>

      <div className="fac-infos">
        <div><span>Client :</span> <b>{f.client}</b></div>
        <div><span>Tél :</span> {f.tel || "-"}</div>
        <div><span>Date :</span> {formatDateFR(f.date)}{f.heure ? " " + String(f.heure).slice(0, 5) : ""}</div>
        <div><span>Trajet :</span> {f.gare_depart_nom} → {f.gare_arrivee_nom} (Zone {f.zone})</div>
      </div>

      <div className="fac-table-wrap">
        <table className="fac-table">
          <thead>
            <tr><th>N°</th><th>Désignation</th><th>Type</th><th>Colis</th><th>Poids (kg)</th><th>Tarif/kg</th><th>Montant HT</th><th>TVA</th></tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={l.id ?? i}>
                <td>{debut + i + 1}</td><td className="g">{l.designation}</td><td>{l.type}</td>
                <td className="d">{formatNombre(l.nombre_colis ?? 1)}</td><td className="d">{formatNombre(l.poids_kg)}</td><td className="d">{formatNombre(l.tarif_kg)}</td><td className="d">{formatNombre(l.montant_ht)}</td>
                <td className="d">{formatNombre(l.tva_taux ?? 0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {derniere ? (
        <table className="fac-totaux">
          <tbody>
            <tr><td>TOTAL HT</td><td>{formatNombre(f.total_ht)} Ar</td></tr>
            <tr><td>TVA</td><td>{formatNombre(f.total_tva ?? 0)} Ar</td></tr>
            <tr><td>Piqûre</td><td>{formatNombre(f.piqure)} Ar</td></tr>
            <tr className="net"><td>NET À PAYER</td><td>{formatNombre(f.net)} Ar</td></tr>
          </tbody>
        </table>
      ) : (
        <div className="fac-suite">Suite sur la facture {index + 2} →</div>
      )}
      <footer className="fac-pied">
        <span>Agent : {f.agent_nom || "-"}</span><span>Signature et cachet</span>
      </footer>
    </section>
  );
}

// Facture affichée après la validation d'une expédition (aperçu, impression, PDF).
export default function Facture({ facture, onClose }) {
  const zoneRef = useRef(null);
  const fermer = useRef(onClose);
  useEffect(() => { fermer.current = onClose; });
  const [pdfEnCours, setPdfEnCours] = useState(false);

  useEffect(() => {
    document.body.classList.add("facture-ouverte");
    const touche = (e) => { if (e.key === "Escape") fermer.current(); };
    window.addEventListener("keydown", touche);
    return () => { document.body.classList.remove("facture-ouverte"); window.removeEventListener("keydown", touche); };
  }, []);

  const pages = decouper(facture.lignes || []);
  const sigle =
    facture.sigles ||
    [...new Set((facture.lignes || []).map((l) => String(l.sigle || "").trim()).filter(Boolean))].join(", ");

  const telechargerPdf = async () => {
    setPdfEnCours(true);
    try {
      const pdf = new jsPDF("p", "mm", "a4");
      const els = zoneRef.current.querySelectorAll(".fac-page");
      for (let i = 0; i < els.length; i++) {
        const canvas = await html2canvas(els[i], { scale: 2, backgroundColor: "#ffffff", logging: false });
        if (i > 0) pdf.addPage();
        const w = 190;
        const h = Math.min((canvas.height * w) / canvas.width, 277);
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 10, 10, w, h);
      }
      pdf.save(`facture-${String(facture.id).padStart(6, "0")}.pdf`);
    } finally {
      setPdfEnCours(false);
    }
  };

  return createPortal(
    <div className="fac-overlay" onClick={onClose}>
      <div className="fac-dialog" role="dialog" aria-modal="true" aria-label="Facture" onClick={(e) => e.stopPropagation()}>
        <div className="fac-actions no-print">
          <button type="button" className="btn" onClick={() => window.print()}><PrintIcon size={15} /> Imprimer</button>
          <button type="button" className="btn secondary" onClick={telechargerPdf} disabled={pdfEnCours}>
            <DownloadIcon size={15} /> {pdfEnCours ? "PDF..." : "Télécharger PDF"}
          </button>
          <button type="button" className="btn secondary" onClick={onClose}><XIcon size={15} /> Fermer</button>
        </div>
        <div ref={zoneRef}>
          {pages.map((l, i) => <Page key={i} f={facture} lignes={l} index={i} total={pages.length} debut={i * LIGNES_PAR_PAGE} sigle={sigle} />)}
        </div>
      </div>
    </div>,
    document.body
  );
}
