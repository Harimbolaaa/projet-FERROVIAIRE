import { useMemo, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { formatDateFR, formatNombre } from "../../utils/dates";
import { libelleModePaiement } from "../../utils/paiement";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  UsersIcon,
  UserPlusIcon,
  EditIcon,
  SaveIcon,
  XIcon,
  EyeIcon,
  TrashIcon,
  SearchIcon,
  CalendarIcon,
  TicketIcon,
} from "../../components/Icons";

const LIMIT = 15;
const VIDE = { nom: "", telephone: "", numero_cin: "", email: "", type_client: "resident", date_naissance: "", notes: "" };

const statutBadgeVariant = (s) => {
  if (s === "confirmee") return "success";
  if (s === "annulee" || s === "expiree") return "destructive";
  if (s === "en_attente") return "warning";
  return "outline";
};

export default function Clients() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [recherche, setRecherche] = useState("");
  const [page, setPage] = useState(1);
  const [resPage, setResPage] = useState(1);
  const [voyPage, setVoyPage] = useState(1);
  const q = useDebounce(recherche);
  const params = useMemo(() => (q.trim() ? { q: q.trim() } : {}), [q]);
  const clientsApi = useApi("/clients", params);
  const rows = clientsApi.data || [];

  const safePage = Math.min(page, Math.max(1, Math.ceil(rows.length / LIMIT)));
  const pageRows = rows.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [dossier, setDossier] = useState(null);
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const dossierRes = dossier?.reservations || [];
  const dossierVoy = dossier?.voyages || [];
  const safeResPage = Math.min(resPage, Math.max(1, Math.ceil(dossierRes.length / LIMIT)));
  const safeVoyPage = Math.min(voyPage, Math.max(1, Math.ceil(dossierVoy.length / LIMIT)));
  const pageRes = dossierRes.slice((safeResPage - 1) * LIMIT, safeResPage * LIMIT);
  const pageVoy = dossierVoy.slice((safeVoyPage - 1) * LIMIT, safeVoyPage * LIMIT);

  const reset = () => { setForm(VIDE); setEditing(null); };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = editing ? await api.put("/clients/" + editing, form) : await api.post("/clients", form);
      succes(r.data.message || (editing ? "Client modifié" : "Client ajouté"));
      reset();
      clientsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Opération impossible."));
    }
  };

  const ouvrirDossier = async (id) => {
    try {
      const r = await api.get("/clients/" + id);
      setDossier(r.data);
      setResPage(1);
      setVoyPage(1);
    } catch (err) {
      erreur(messageErreur(err, "Impossible de charger le dossier client."));
    }
  };

  const supprimer = async (client) => {
    const ok = await confirmer({
      titre: "Supprimer la fiche client",
      message: `Supprimer le client « ${client.nom} » du répertoire ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      const r = await api.delete("/clients/" + client.id);
      succes(r.data.message || "Client supprimé");
      if (editing === client.id) reset();
      if (dossier?.client?.id === client.id) setDossier(null);
      clientsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression impossible."));
    }
  };

  return (
    <div className="space-y-5">
      <div className="topbar">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
          <UsersIcon size={22} className="text-primary" /> Répertoire des clients
        </h1>
      </div>

      <Card className={editing ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {editing ? <><EditIcon size={17} className="text-primary" /> Modifier la fiche client</> : <><UserPlusIcon size={17} className="text-primary" /> Nouveau client</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Nom complet *</Label>
                <Input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Téléphone</Label>
                <Input type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>N° CIN / Passeport</Label>
                <Input value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Profil</Label>
                <Select value={form.type_client} onChange={(e) => setForm({ ...form, type_client: e.target.value })}>
                  <option value="resident">Résident</option>
                  <option value="non_resident">Non Résident</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Date de naissance</Label>
                <Input type="date" value={form.date_naissance} onChange={(e) => setForm({ ...form, date_naissance: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Remarque..." />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><UserPlusIcon size={14} /> Ajouter client</>}
              </Button>
              {editing && (
                <Button type="button" variant="outline" size="sm" onClick={reset}>
                  <XIcon size={14} /> Annuler
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {dossier && (
        <Card className="border-primary/60 ring-2 ring-primary/20">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <EyeIcon size={17} className="text-primary" /> Dossier client : {dossier.client.nom}
            </CardTitle>
            <Button type="button" size="sm" variant="outline" onClick={() => setDossier(null)}>
              <XIcon size={14} /> Fermer
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="hint m-0">
              Téléphone : {dossier.client.telephone || "-"} · CIN : {dossier.client.numero_cin || "-"} · Profil : {dossier.client.type_client === "non_resident" ? "Non Résident" : "Résident"}
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <CalendarIcon size={15} className="text-primary" /> Réservations ({dossierRes.length})
                </h4>
                {dossierRes.length === 0 ? <p className="hint">Aucune réservation.</p> : (
                  <>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Réf.</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Trajet</TableHead>
                            <TableHead>Places</TableHead>
                            <TableHead>Paiement</TableHead>
                            <TableHead>Statut</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pageRes.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell className="font-mono text-xs">{r.reference}</TableCell>
                              <TableCell className="tabular-nums">{formatDateFR(r.date_voyage)}</TableCell>
                              <TableCell>{r.gare_depart_nom} → {r.gare_arrivee_nom}</TableCell>
                              <TableCell className="tabular-nums">{r.nombre_places}</TableCell>
                              <TableCell>
                                {libelleModePaiement(r.mode_paiement)}
                                {r.reference_paiement ? ` (${r.reference_paiement})` : ""}
                              </TableCell>
                              <TableCell><Badge variant={statutBadgeVariant(r.statut)}>{r.statut}</Badge></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <Pagination page={safeResPage} limit={LIMIT} total={dossierRes.length} onChange={setResPage} />
                  </>
                )}
              </div>
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-bold">
                  <TicketIcon size={15} className="text-primary" /> Billets / Voyages effectués ({dossierVoy.length})
                </h4>
                {dossierVoy.length === 0 ? <p className="hint">Aucun billet émis.</p> : (
                  <>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Trajet</TableHead>
                            <TableHead>Catégorie</TableHead>
                            <TableHead>Places</TableHead>
                            <TableHead>Montant</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pageVoy.map((v) => (
                            <TableRow key={v.id}>
                              <TableCell className="tabular-nums">{formatDateFR(v.date)}</TableCell>
                              <TableCell>{v.gare_depart_nom} → {v.gare_arrivee_nom}</TableCell>
                              <TableCell>{v.tarif_categorie}</TableCell>
                              <TableCell className="tabular-nums">{v.nombre}</TableCell>
                              <TableCell className="tabular-nums font-medium">{formatNombre(v.montant)} Ar</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <Pagination page={safeVoyPage} limit={LIMIT} total={dossierVoy.length} onChange={setVoyPage} />
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <UsersIcon size={17} className="text-primary" /> Clients enregistrés
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{rows.length}</Badge>
          </div>
          <div className="relative w-full sm:w-72">
            <SearchIcon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={recherche}
              onChange={(e) => { setRecherche(e.target.value); setPage(1); }}
              placeholder="Rechercher nom, tél, CIN..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {clientsApi.error && <div className="hint warning">{clientsApi.error}</div>}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>CIN</TableHead>
                  <TableHead>Profil</TableHead>
                  <TableHead>Réservations</TableHead>
                  <TableHead>Voyages</TableHead>
                  <TableHead>Total dépensé</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground">
                      {clientsApi.loading ? "Chargement..." : "Aucun client enregistré."}
                    </TableCell>
                  </TableRow>
                )}
                {pageRows.map((c) => (
                  <TableRow key={c.id} className={editing === c.id ? "bg-primary/10" : undefined}>
                    <TableCell className="font-semibold">{c.nom}</TableCell>
                    <TableCell className="tabular-nums">{c.telephone || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{c.numero_cin || "-"}</TableCell>
                    <TableCell>{c.type_client === "non_resident" ? "Non Résident" : "Résident"}</TableCell>
                    <TableCell className="tabular-nums">{c.nb_reservations || 0}</TableCell>
                    <TableCell className="tabular-nums">{c.nb_voyages || 0}</TableCell>
                    <TableCell className="tabular-nums font-medium">{formatNombre(c.total_depense)} Ar</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button type="button" size="xs" variant="outline" onClick={() => ouvrirDossier(c.id)}>
                          <EyeIcon size={13} /> Dossier
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => {
                            setEditing(c.id);
                            setForm({
                              nom: c.nom || "",
                              telephone: c.telephone || "",
                              numero_cin: c.numero_cin || "",
                              email: c.email || "",
                              type_client: c.type_client || "resident",
                              date_naissance: c.date_naissance || "",
                              notes: c.notes || "",
                            });
                          }}
                        >
                          <EditIcon size={13} /> Modifier
                        </Button>
                        {isAdmin && (
                          <Button type="button" size="xs" variant="destructive" onClick={() => supprimer(c)}>
                            <TrashIcon size={13} /> Suppr
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination page={safePage} limit={LIMIT} total={rows.length} onChange={setPage} />
        </CardContent>
      </Card>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
