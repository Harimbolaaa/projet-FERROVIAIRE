import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../../api";
import { useApi, useDebounce } from "../../hooks";
import { formatDateFR, formatNombre } from "../../utils/dates";
import { estMobileMoney, libelleModePaiement } from "../../utils/paiement";
import Pagination from "../../components/Pagination";
import Recu from "../../components/Recu";
import BonReservation from "../../components/BonReservation";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CalendarIcon,
  CheckCircleIcon,
  ClipboardListIcon,
  GlobeIcon,
  HistoryIcon,
  ReceiptIcon,
  SearchIcon,
  TicketIcon,
  UsersIcon,
  WalletIcon,
} from "../../components/Icons";

const LIMIT = 15;

const STATUT_META = {
  billet_direct: { label: "Billet émis", variant: "success" },
  en_attente: { label: "En attente", variant: "warning" },
  confirmee: { label: "Confirmée", variant: "default" },
  convertie: { label: "Billet émis", variant: "success" },
  annulee: { label: "Annulée", variant: "destructive" },
  expiree: { label: "Expirée", variant: "secondary" },
};

const ORIGINE_META = {
  en_ligne: { label: "En ligne", variant: "default" },
  ajout: { label: "Menu Ajout", variant: "success" },
  guichet: { label: "Guichet", variant: "purple" },
};

export default function Historique() {
  const [origine, setOrigine] = useState("tous");
  const [filters, setFilters] = useState({ from: "", to: "", nom: "", caissier: "", statut: "" });
  const [page, setPage] = useState(1);
  const [caissiers, setCaissiers] = useState([]);
  const [recu, setRecu] = useState(null);
  const [bon, setBon] = useState(null);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  const changer = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const changerOnglet = (val) => {
    setOrigine(val);
    setPage(1);
    if (val === "ajout" && filters.statut) {
      setFilters((f) => ({ ...f, statut: "" }));
    }
  };

  const nom = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page, origine };
    if (filters.from) p.from = filters.from;
    if (filters.to) p.to = filters.to;
    if (filters.caissier) p.caissier = filters.caissier;
    if (filters.statut && origine !== "ajout") p.statut = filters.statut;
    if (nom.trim()) p.nom = nom.trim();
    return p;
  }, [origine, filters.from, filters.to, filters.caissier, filters.statut, nom, page]);

  const { data, loading, error, reload } = useApi("/passagers/historique", params);
  const outlet = useOutletContext() || {};
  const { lastEvent } = outlet;
  useEffect(() => {
    if (lastEvent?.event === "reservations:changed") {
      reload();
    }
  }, [lastEvent, reload]);

  const rows = data?.rows || [];
  const total = data?.total || 0;
  const counts = data?.counts || { tous: 0, en_ligne: 0, ajout: 0, guichet: 0 };

  const voirTicket = (r) => {
    const nombre = Number(r.nombre) || 1;
    const montantLigne = Number(r.montant) || 0;
    setRecu({
      id: r.passager_id || r.id,
      date: r.date?.slice(0, 10),
      heure: r.heure?.slice(0, 5) || "",
      billet: r.billet,
      gareDepart: r.gare_depart_nom,
      gareArrivee: r.gare_arrivee_nom,
      zone: r.zone_numero,
      categorie: r.tarif_categorie,
      nombre,
      prixUnitaire: montantLigne / nombre,
      montant: montantLigne,
      nom_passager: r.nom_client || "",
      telephone: r.telephone || "",
      caissier: r.caissier_nom || "",
    });
  };

  const labelCompteur = origine === "en_ligne"
    ? "Réservations en ligne"
    : origine === "ajout"
      ? "Billets (Menu Ajout)"
      : origine === "guichet"
        ? "Réservations guichet"
        : "Enregistrements";

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <HistoryIcon size={19} className="text-primary" /> Historique des clients &amp; billets
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3.5 flex items-start justify-between gap-2.5">
            <div>
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{total.toLocaleString("fr-FR")}</div>
              <div className="stat-label mt-1">{labelCompteur}</div>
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
              <div className="text-xl sm:text-2xl font-normal tabular-nums leading-tight">{formatNombre(data?.totalMontant)} Ar</div>
              <div className="stat-label mt-1">Bilan (montant total)</div>
            </div>
            <div className="stat-badge orange"><WalletIcon size={17} /></div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={origine} onValueChange={changerOnglet}>
        <TabsList>
          <TabsTrigger value="tous">
            <ClipboardListIcon size={14} />
            Tous ({Number(counts.tous || 0).toLocaleString("fr-FR")})
          </TabsTrigger>
          <TabsTrigger value="en_ligne">
            <GlobeIcon size={14} />
            Réservé en ligne ({Number(counts.en_ligne || 0).toLocaleString("fr-FR")})
          </TabsTrigger>
          <TabsTrigger value="ajout">
            <TicketIcon size={14} />
            Menu Ajout ({Number(counts.ajout || 0).toLocaleString("fr-FR")})
          </TabsTrigger>
          <TabsTrigger value="guichet">
            <CalendarIcon size={14} />
            Réservé par guichet ({Number(counts.guichet || 0).toLocaleString("fr-FR")})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className={origine === "ajout"
            ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"}
          >
            <div className="space-y-1">
              <Label className="text-xs">Du</Label>
              <Input className="h-9" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => changer({ from: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Au</Label>
              <Input className="h-9" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => changer({ to: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Nom, téléphone ou réf.</Label>
              <div className="relative">
                <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input value={filters.nom} onChange={(e) => changer({ nom: e.target.value })} placeholder="Nom, tél, RES-..." className="h-9 pl-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Caissier</Label>
              <Select className="h-9" value={filters.caissier} onChange={(e) => changer({ caissier: e.target.value })}>
                <option value="">Tous</option>
                {caissiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </Select>
            </div>
            {origine !== "ajout" && (
              <div className="space-y-1">
                <Label className="text-xs">Statut réservation</Label>
                <Select className="h-9" value={filters.statut} onChange={(e) => changer({ statut: e.target.value })}>
                  <option value="">Tous</option>
                  <option value="en_attente">En attente</option>
                  <option value="confirmee">Confirmée</option>
                  <option value="convertie">Billet émis</option>
                  <option value="annulee">Annulée</option>
                  <option value="expiree">Expirée</option>
                </Select>
              </div>
            )}
          </div>

          {error && <div className="hint warning">{error}</div>}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date &amp; Heure</TableHead>
                <TableHead>Origine</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Catégorie &amp; Paiement</TableHead>
                <TableHead className="text-right">Nb</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-muted-foreground">
                    {loading ? "Chargement..." : "Aucun enregistrement pour ces critères."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => {
                const origMeta = ORIGINE_META[r.origine] || { label: r.origine, variant: "secondary" };
                const stMeta = STATUT_META[r.statut] || { label: r.statut, variant: "secondary" };
                const isRes = r.origine === "en_ligne" || r.origine === "guichet";
                const mobile = estMobileMoney(r.mode_paiement);
                const reste = Math.max(0, Number(r.montant || 0) - Number(r.acompte || 0));
                return (
                  <TableRow key={r.uid}>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium tabular-nums">{formatDateFR(r.date)}</span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">{r.heure || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex flex-col gap-1 leading-tight">
                        <Badge variant={origMeta.variant} className="w-fit text-[10px] py-0">{origMeta.label}</Badge>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {r.reference || `#${String(r.id).padStart(6, "0")}`}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium text-foreground">{r.nom_client || "-"}</span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {r.telephone || "-"}{r.numero_cin ? ` · CIN ${r.numero_cin}` : ""}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Caissier : {r.caissier_nom || (r.origine === "en_ligne" ? "Portail en ligne" : "-")}
                        </span>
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
                    <TableCell>
                      <div className="flex flex-col gap-1 leading-tight">
                        <span>
                          {r.tarif_categorie || "-"}
                          <span className="text-[11px] text-muted-foreground"> · {r.billet || "FIXE"}</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant={stMeta.variant} className="w-fit text-[10px] py-0">{stMeta.label}</Badge>
                          {isRes && (
                            <span className="text-[11px] text-muted-foreground">
                              {libelleModePaiement(r.mode_paiement)}
                              {r.reference_paiement ? ` (${r.reference_paiement})` : ""}
                            </span>
                          )}
                          {isRes && mobile && r.paiement_verifie && (
                            <Badge variant="success" className="w-fit text-[10px] py-0">
                              <CheckCircleIcon size={9} /> Vérifié
                            </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.nombre}</TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">
                      <div className="flex flex-col items-end leading-tight">
                        <span className="font-semibold">{formatNombre(r.montant)} Ar</span>
                        {isRes && reste > 0 && r.statut !== "annulee" && r.statut !== "expiree" && (
                          <span className="text-[11px] text-muted-foreground">
                            Av. {formatNombre(r.acompte)} · Reste {formatNombre(reste)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        {r.origine === "ajout" && (
                          <Button type="button" variant="outline" size="xs" onClick={() => voirTicket(r)}>
                            <ReceiptIcon size={12} /> Ticket
                          </Button>
                        )}
                        {isRes && r.raw_reservation && (
                          <Button type="button" variant="outline" size="xs" onClick={() => setBon(r.raw_reservation)}>
                            <ReceiptIcon size={12} /> Bon
                          </Button>
                        )}
                        {isRes && r.statut === "convertie" && (
                          <Button type="button" variant="outline" size="xs" onClick={() => voirTicket(r)}>
                            <TicketIcon size={12} /> Ticket
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>

      {recu && <Recu recu={recu} onClose={() => setRecu(null)} />}
      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
    </div>
  );
}
