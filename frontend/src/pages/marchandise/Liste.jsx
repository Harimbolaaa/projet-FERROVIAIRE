import { useMemo, useState } from "react";
import api from "../../api";
import { useApi, useStatus } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import { paramsFiltres } from "../../utils/marchandises";
import ExpeditionsTable from "../../components/ExpeditionsTable";
import FiltresDate from "../../components/FiltresDate";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import { HistoryIcon, TrashIcon, PackageIcon, ScaleIcon, WalletIcon } from "../../components/Icons";

const LIMIT = 15;

// Liste en consultation seule de toutes les expéditions, filtrable par date, mois et année.
// purge : affiche le bouton « Supprimer » qui efface tout l'historique d'un seul coup.
export default function Liste({ titre, purge = false }) {
  const [filters, setFilters] = useState({ date: "", mois: "", annee: "" });
  const [page, setPage] = useState(1);

  const changer = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const params = useMemo(() => ({ limit: LIMIT, page, ...paramsFiltres(filters) }), [filters, page]);
  const { data, loading, error, reload } = useApi("/marchandises", params);
  const { status, succes, erreur, confirmer, fermer } = useStatus();
  const rows = data?.rows || [];
  const total = data?.total || 0;

  // Purge globale : confirmation Oui/Non dynamique avec mot-clé SUPPRIMER.
  const purger = async () => {
    const ok = await confirmer({
      titre: "Purger tout l'historique",
      message: "Supprimer TOUT l'historique (toutes les factures et toutes les expéditions) ? Cette action est définitive.",
      motCle: "SUPPRIMER",
      placeholderMotCle: "Tapez SUPPRIMER en majuscules",
      ouiLabel: "Oui, tout supprimer",
      nonLabel: "Non, annuler",
      type: "danger",
      delai: 25000,
    });
    if (!ok) return;
    try {
      await api.delete("/factures");
      succes("Historique des marchandises supprimé définitivement.");
      setPage(1);
      reload();
    } catch (e) {
      erreur(e.response?.data?.error || "Suppression impossible.");
    }
  };

  return (
    <div>
      <div className="topbar">
        <h1><HistoryIcon size={22} /> {titre}</h1>
        {purge && <button className="btn sm danger" onClick={purger} disabled={total === 0}><TrashIcon size={14} /> Supprimer</button>}
      </div>
      <FiltresDate filters={filters} onChange={changer} />
      <div className="card">
        {error && <div className="hint warning">{error}</div>}
        <div className="grid grid-3" style={{ marginBottom: 12 }}>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{total.toLocaleString("fr-FR")}</div><div className="stat-label">Expéditions</div></div>
              <div className="stat-badge"><PackageIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{formatNombre(data?.totalPoids)}</div><div className="stat-label">Poids total (kg)</div></div>
              <div className="stat-badge success"><ScaleIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{formatNombre(data?.totalMontant)}</div><div className="stat-label">Montant total (Ar)</div></div>
              <div className="stat-badge orange"><WalletIcon size={18} /></div>
            </div>
          </div>
        </div>
        <ExpeditionsTable rows={rows} loading={loading} />
        <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
      </div>
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
