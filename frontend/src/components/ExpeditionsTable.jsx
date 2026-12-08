import { formatNombre, formatDateFR } from "../utils/dates";
import { FileTextIcon } from "./Icons";

// Tableau des lignes de marchandises (une ligne par article de facture ; les anciennes expéditions restent visibles).
// Sans onFacture : consultation seule.
export default function ExpeditionsTable({ rows, loading, onFacture }) {
  const actions = Boolean(onFacture);
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="table">
        <thead>
          <tr>
            <th>Date</th><th>Heure</th><th>Facture</th><th>Client</th><th>Tél</th><th>Gare de départ</th><th>Gare d'arrivée</th>
            <th>Désignation</th><th>Type</th><th>Zone</th><th>Sigle</th><th>Poids (kg)</th><th>Montant HT (Ar)</th>{actions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={actions ? 14 : 13} style={{ color: "var(--muted)" }}>{loading ? "Chargement..." : "Aucune expédition."}</td></tr>
          )}
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{formatDateFR(r.date)}</td>
              <td>{r.heure?.slice(0, 5) || "-"}</td>
              <td>{r.facture_id ? "N° " + String(r.facture_id).padStart(6, "0") : "-"}</td>
              <td>{r.client || r.expediteur_nom || "-"}</td>
              <td>{r.tel || r.expediteur_tel || "-"}</td>
              <td>{r.gare_depart_nom || "-"}</td>
              <td>{r.gare_arrivee_nom || "-"}</td>
              <td>{r.nature || "-"}</td>
              <td>{r.type_marchandise || "-"}</td>
              <td>{r.zone ? "Zone " + r.zone : "-"}</td>
              <td>{r.sigle || "-"}</td>
              <td>{r.poids_kg === null || r.poids_kg === undefined ? "-" : formatNombre(r.poids_kg)}</td>
              <td>{formatNombre(r.montant)}</td>
              {actions && (
                <td style={{ whiteSpace: "nowrap" }}>
                  {r.facture_id && <button className="btn sm" onClick={() => onFacture(r.facture_id)}><FileTextIcon size={13} /> Facture</button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
