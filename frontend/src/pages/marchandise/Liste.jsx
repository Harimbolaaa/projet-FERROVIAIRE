import { useMemo, useState } from "react";
import api from "../../api";
import { useApi } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import { paramsFiltres } from "../../utils/marchandises";
import ExpeditionsTable from "../../components/ExpeditionsTable";
import FiltresDate from "../../components/FiltresDate";
import Pagination from "../../components/Pagination";

const LIMIT = 50;

// Liste en consultation seule de toutes les expéditions, filtrable par date, mois et année.
// purge : affiche le bouton « Supprimer » qui efface tout l'historique d'un seul coup.
export default function Liste({ titre, purge = false }) {
  const [filters, setFilters] = useState({ date: "", mois: "", annee: "" });
  const [page, setPage] = useState(1);

  const changer = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const params = useMemo(() => ({ limit: LIMIT, page, ...paramsFiltres(filters) }), [filters, page]);
  const { data, loading, error, reload } = useApi("/marchandises", params);
  const [message, setMessage] = useState("");
  const [erreurPurge, setErreurPurge] = useState("");
  const rows = data?.rows || [];
  const total = data?.total || 0;

  // Purge globale : double confirmation, car la suppression est définitive (factures, expéditions et bilan).
  const purger = async () => {
    setMessage(""); setErreurPurge("");
    if (!confirm("Supprimer TOUT l'historique (toutes les factures et toutes les expéditions) ? Cette action est définitive.")) return;
    if (prompt("Pour confirmer, tapez SUPPRIMER en majuscules.") !== "SUPPRIMER") return;
    try {
      await api.delete("/factures");
      setMessage("Historique supprimé.");
      setPage(1);
      reload();
    } catch (e) {
      setErreurPurge(e.response?.data?.error || "Suppression impossible.");
    }
  };

  return (
    <div>
      <div className="topbar">
        <h1>{titre}</h1>
        {purge && <button className="btn sm danger" onClick={purger} disabled={total === 0}>Supprimer</button>}
      </div>
      {message && <div className="hint">{message}</div>}
      {erreurPurge && <div className="hint warning">{erreurPurge}</div>}
      <FiltresDate filters={filters} onChange={changer} />
      <div className="card">
        {error && <div className="hint warning">{error}</div>}
        <div className="grid grid-3" style={{ marginBottom: 12 }}>
          <div className="card"><div className="stat">{total.toLocaleString("fr-FR")}</div><div className="stat-label">Expéditions</div></div>
          <div className="card"><div className="stat">{formatNombre(data?.totalPoids)}</div><div className="stat-label">Poids total (kg)</div></div>
          <div className="card"><div className="stat">{formatNombre(data?.totalMontant)}</div><div className="stat-label">Montant total (Ar)</div></div>
        </div>
        <ExpeditionsTable rows={rows} loading={loading} />
        <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
      </div>
    </div>
  );
}
