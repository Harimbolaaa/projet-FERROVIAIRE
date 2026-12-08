import { useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useApi, useDebounce } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import Pagination from "../../components/Pagination";
import { HistoryIcon, SearchIcon, TicketIcon, UsersIcon, WalletIcon } from "../../components/Icons";

const LIMIT = 15;

export default function Historique() {
  const [filters, setFilters] = useState({ from: "", to: "", nom: "", caissier: "" });
  const [page, setPage] = useState(1);
  const [caissiers, setCaissiers] = useState([]);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  // Les filtres s'appliquent dès la saisie, comme sur la page d'ajout.
  const changer = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const nom = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page };
    if (filters.from) p.from = filters.from;
    if (filters.to) p.to = filters.to;
    if (filters.caissier) p.caissier = filters.caissier;
    if (nom.trim()) p.nom = nom.trim();
    return p;
  }, [filters.from, filters.to, filters.caissier, nom, page]);

  // Le serveur renvoie une page de lignes et les totaux de toute la sélection.
  const { data, loading, error } = useApi("/passagers", params);
  const rows = data?.rows || [];
  const total = data?.total || 0;

  return (
    <div>
      <div className="topbar"><h1><HistoryIcon size={22} /> Historique des billets</h1></div>
      <div className="card">
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div className="form-row"><label>Du</label><input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => changer({ from: e.target.value })} /></div>
          <div className="form-row"><label>Au</label><input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => changer({ to: e.target.value })} /></div>
          <div className="form-row" style={{ minWidth: 220 }}>
            <label>Nom du passager ou téléphone</label>
            <div className="input-icon-wrap">
              <SearchIcon size={15} />
              <input value={filters.nom} onChange={(e) => changer({ nom: e.target.value })} placeholder="Rechercher..." />
            </div>
          </div>
          <div className="form-row" style={{ minWidth: 160 }}>
            <label>Caissier</label>
            <select value={filters.caissier} onChange={(e) => changer({ caissier: e.target.value })}>
              <option value="">Tous</option>
              {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </div>
        </div>
        {error && <div className="hint warning">{error}</div>}
        <div className="grid grid-3" style={{ marginBottom: 12 }}>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{total.toLocaleString("fr-FR")}</div><div className="stat-label">Billets</div></div>
              <div className="stat-badge"><TicketIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{formatNombre(data?.totalPassagers)}</div><div className="stat-label">Total passagers</div></div>
              <div className="stat-badge success"><UsersIcon size={18} /></div>
            </div>
          </div>
          <div className="card">
            <div className="stat-head">
              <div><div className="stat">{formatNombre(data?.totalMontant)}</div><div className="stat-label">Bilan (montant total)</div></div>
              <div className="stat-badge orange"><WalletIcon size={18} /></div>
            </div>
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Date</th><th>Heure</th><th>Nom passager</th><th>Départ</th><th>Arrivée</th><th>Zone</th><th>Tarif</th><th>Nombre</th><th>Montant</th><th>Caissier</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={10} style={{ color: "var(--muted)" }}>{loading ? "Chargement..." : "Aucune réservation pour ces critères."}</td></tr>
              )}
              {rows.map(r => (
                <tr key={r.id}>
                  <td>{r.date?.slice(0, 10)}</td>
                  <td>{r.heure || "-"}</td>
                  <td>{r.nom_passager || "-"}</td>
                  <td>{r.gare_depart_nom || "-"}</td>
                  <td>{r.gare_arrivee_nom || "-"}</td>
                  <td>{r.zone_numero ? "Zone " + r.zone_numero : "-"}</td>
                  <td>{r.tarif_categorie || "-"}</td>
                  <td>{r.nombre}</td>
                  <td>{formatNombre(r.montant)}</td>
                  <td>{r.caissier_nom || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
      </div>
    </div>
  );
}
