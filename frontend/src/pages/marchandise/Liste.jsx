import { useMemo, useState } from "react";
import api from "../../api";
import { useApi, useStatus } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import { paramsFiltres } from "../../utils/marchandises";
import ExpeditionsTable from "../../components/ExpeditionsTable";
import FiltresDate from "../../components/FiltresDate";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HistoryIcon, TrashIcon, PackageIcon, ScaleIcon, WalletIcon } from "../../components/Icons";

const LIMIT = 15;

// Liste en consultation seule de toutes les expéditions, filtrable par date, mois et année.
export default function Liste({ titre, purge = false }) {
  const [filters, setFilters] = useState({ date: "", mois: "", annee: "" });
  const [page, setPage] = useState(1);

  const changer = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const params = useMemo(() => ({ limit: LIMIT, page, ...paramsFiltres(filters) }), [filters, page]);
  const { data, loading, error, reload } = useApi("/marchandises", params);
  const { status, succes, erreur, confirmer, fermer } = useStatus();
  const rows = data?.rows || [];
  const total = data?.total || 0;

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
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <HistoryIcon size={19} className="text-primary" /> {titre}
        </h1>
        {purge && (
          <Button size="sm" variant="destructive" onClick={purger} disabled={total === 0}>
            <TrashIcon size={14} /> Supprimer
          </Button>
        )}
      </div>

      <FiltresDate filters={filters} onChange={changer} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{total.toLocaleString("fr-FR")}</div>
              <div className="stat-label mt-1">Expéditions</div>
            </div>
            <div className="stat-badge"><PackageIcon size={17} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{formatNombre(data?.totalPoids)}</div>
              <div className="stat-label mt-1">Poids total (kg)</div>
            </div>
            <div className="stat-badge success"><ScaleIcon size={17} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{formatNombre(data?.totalMontant)}</div>
              <div className="stat-label mt-1">Montant total (Ar)</div>
            </div>
            <div className="stat-badge orange"><WalletIcon size={17} /></div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          {error && <div className="hint warning">{error}</div>}
          <ExpeditionsTable rows={rows} loading={loading} />
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
