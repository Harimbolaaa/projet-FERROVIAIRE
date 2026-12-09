import { useEffect, useMemo, useState } from "react";
import api from "../../api";
import { useApi, useDebounce } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import Pagination from "../../components/Pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { HistoryIcon, SearchIcon, TicketIcon, UsersIcon, WalletIcon } from "../../components/Icons";

const LIMIT = 15;

export default function Historique() {
  const [filters, setFilters] = useState({ from: "", to: "", nom: "", caissier: "" });
  const [page, setPage] = useState(1);
  const [caissiers, setCaissiers] = useState([]);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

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

  const { data, loading, error } = useApi("/passagers", params);
  const rows = data?.rows || [];
  const total = data?.total || 0;

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <HistoryIcon size={19} className="text-primary" /> Historique des billets
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{total.toLocaleString("fr-FR")}</div>
              <div className="stat-label mt-1">Billets</div>
            </div>
            <div className="stat-badge"><TicketIcon size={17} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{formatNombre(data?.totalPassagers)}</div>
              <div className="stat-label mt-1">Total passagers</div>
            </div>
            <div className="stat-badge success"><UsersIcon size={17} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{formatNombre(data?.totalMontant)}</div>
              <div className="stat-label mt-1">Bilan (montant total)</div>
            </div>
            <div className="stat-badge orange"><WalletIcon size={17} /></div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Du</Label>
              <Input className="h-9" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => changer({ from: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Au</Label>
              <Input className="h-9" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => changer({ to: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Nom du passager ou téléphone</Label>
              <div className="relative">
                <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input value={filters.nom} onChange={(e) => changer({ nom: e.target.value })} placeholder="Rechercher..." className="h-9 pl-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Caissier</Label>
              <Select className="h-9" value={filters.caissier} onChange={(e) => changer({ caissier: e.target.value })}>
                <option value="">Tous</option>
                {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </Select>
            </div>
          </div>

          {error && <div className="hint warning">{error}</div>}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date &amp; Heure</TableHead>
                <TableHead>Passager</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Nb</TableHead>
                <TableHead className="text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    {loading ? "Chargement..." : "Aucune réservation pour ces critères."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="flex flex-col leading-tight">
                      <span className="font-medium tabular-nums">{r.date?.slice(0, 10)}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{r.heure || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col leading-tight">
                      <span className="font-medium">{r.nom_passager || "-"}</span>
                      <span className="text-[11px] text-muted-foreground">Caissier : {r.caissier_nom || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col leading-tight gap-0.5">
                      <span>{r.gare_depart_nom || "-"} → {r.gare_arrivee_nom || "-"}</span>
                      {r.zone_numero ? (
                        <span className="text-[11px] text-muted-foreground">Zone {r.zone_numero}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{r.tarif_categorie || "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.nombre}</TableCell>
                  <TableCell className="text-right tabular-nums font-semibold">{formatNombre(r.montant)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>
    </div>
  );
}
