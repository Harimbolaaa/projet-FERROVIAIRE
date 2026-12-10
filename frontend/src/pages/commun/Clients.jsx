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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
  const [tab, setTab] = useState("liste");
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
      setTab("liste");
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
      setTab("dossier");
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
      if (dossier?.client?.id === client.id) {
        setDossier(null);
        setTab("liste");
      }
      clientsApi.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression impossible."));
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <UsersIcon size={19} className="text-primary" /> Répertoire des clients
        </h1>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="liste">
            <UsersIcon size={14} /> Clients enregistrés ({rows.length})
          </TabsTrigger>
          <TabsTrigger value="form">
            {editing ? <EditIcon size={14} /> : <UserPlusIcon size={14} />}
            {editing ? "Modifier le client" : "Nouveau client"}
          </TabsTrigger>
          {dossier && (
            <TabsTrigger value="dossier">
              <EyeIcon size={14} /> Dossier : {dossier.client.nom}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="form">
          <Card className={editing ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {editing ? <><EditIcon size={16} className="text-primary" /> Modifier la fiche client</> : <><UserPlusIcon size={16} className="text-primary" /> Nouveau client</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Nom complet *</Label>
                <Input className="h-9" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Téléphone</Label>
                <Input className="h-9" type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">N° CIN / Passeport</Label>
                <Input className="h-9" value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Profil</Label>
                <Select className="h-9" value={form.type_client} onChange={(e) => setForm({ ...form, type_client: e.target.value })}>
                  <option value="resident">Résident</option>
                  <option value="non_resident">Non Résident</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Email</Label>
                <Input className="h-9" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date de naissance</Label>
                <Input className="h-9" type="date" value={form.date_naissance} onChange={(e) => setForm({ ...form, date_naissance: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Input className="h-9" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Remarque..." />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><UserPlusIcon size={14} /> Ajouter client</>}
              </Button>
              {editing && (
                <Button type="button" variant="outline" size="sm" onClick={() => { reset(); setTab("liste"); }}>
                  <XIcon size={14} /> Annuler
                </Button>
              )}
            </div>
          </form>
        </CardContent>
          </Card>
        </TabsContent>

        {dossier && (
          <TabsContent value="dossier">
            <Card className="border-primary/60 ring-2 ring-primary/20">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2">
                  <EyeIcon size={16} className="text-primary" /> Dossier client : {dossier.client.nom}
                </CardTitle>
                <Button type="button" size="xs" variant="outline" onClick={() => { setDossier(null); setTab("liste"); }}>
                  <XIcon size={13} /> Fermer
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="hint m-0">
                  Téléphone : {dossier.client.telephone || "-"} · CIN : {dossier.client.numero_cin || "-"} · Profil : {dossier.client.type_client === "non_resident" ? "Non Résident" : "Résident"}
                </p>
                <Tabs defaultValue="reservations">
                  <TabsList>
                    <TabsTrigger value="reservations">
                      <CalendarIcon size={14} /> Réservations ({dossierRes.length})
                    </TabsTrigger>
                    <TabsTrigger value="voyages">
                      <TicketIcon size={14} /> Billets / Voyages ({dossierVoy.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="reservations" className="space-y-2">
                    {dossierRes.length === 0 ? <p className="hint">Aucune réservation.</p> : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Réf. &amp; Date</TableHead>
                          <TableHead>Trajet</TableHead>
                          <TableHead>Paiement</TableHead>
                          <TableHead className="text-right">Statut</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pageRes.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell>
                              <div className="flex flex-col leading-tight">
                                <span className="font-mono text-xs font-medium">{r.reference}</span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">{formatDateFR(r.date_voyage)}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col leading-tight">
                                <span>{r.gare_depart_nom} → {r.gare_arrivee_nom}</span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">{r.nombre_places} place(s)</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col leading-tight">
                                <span>{libelleModePaiement(r.mode_paiement)}</span>
                                {r.reference_paiement ? (
                                  <span className="text-[11px] font-mono text-muted-foreground">{r.reference_paiement}</span>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge variant={statutBadgeVariant(r.statut)}>{r.statut}</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Pagination page={safeResPage} limit={LIMIT} total={dossierRes.length} onChange={setResPage} />
                  </>
                )}
                  </TabsContent>

                  <TabsContent value="voyages" className="space-y-2">
                    {dossierVoy.length === 0 ? <p className="hint">Aucun billet émis.</p> : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date &amp; Cat.</TableHead>
                          <TableHead>Trajet</TableHead>
                          <TableHead className="text-right">Pl.</TableHead>
                          <TableHead className="text-right">Montant</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pageVoy.map((v) => (
                          <TableRow key={v.id}>
                            <TableCell>
                              <div className="flex flex-col leading-tight">
                                <span className="tabular-nums font-medium">{formatDateFR(v.date)}</span>
                                <span className="text-[11px] text-muted-foreground">{v.tarif_categorie}</span>
                              </div>
                            </TableCell>
                            <TableCell>{v.gare_depart_nom} → {v.gare_arrivee_nom}</TableCell>
                            <TableCell className="text-right tabular-nums">{v.nombre}</TableCell>
                            <TableCell className="text-right tabular-nums font-semibold whitespace-nowrap">{formatNombre(v.montant)} Ar</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <Pagination page={safeVoyPage} limit={LIMIT} total={dossierVoy.length} onChange={setVoyPage} />
                  </>
                )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="liste">
          <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <UsersIcon size={16} className="text-primary" /> Clients enregistrés
            </CardTitle>
            <Badge variant="outline" className="tabular-nums">{rows.length}</Badge>
          </div>
          <div className="relative w-full sm:w-64">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={recherche}
              onChange={(e) => { setRecherche(e.target.value); setPage(1); }}
              placeholder="Rechercher nom, tél, CIN..."
              className="h-9 pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {clientsApi.error && <div className="hint warning">{clientsApi.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Profil</TableHead>
                <TableHead className="text-right">Activité</TableHead>
                <TableHead className="text-right">Total dépensé</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    {clientsApi.loading ? "Chargement..." : "Aucun client enregistré."}
                  </TableCell>
                </TableRow>
              )}
              {pageRows.map((c) => (
                <TableRow key={c.id} className={editing === c.id ? "bg-primary/10" : undefined}>
                  <TableCell>
                    <div className="flex flex-col leading-tight">
                      <span className="font-semibold">{c.nom}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {c.telephone || "-"}{c.numero_cin ? ` · CIN ${c.numero_cin}` : ""}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{c.type_client === "non_resident" ? "Non Résident" : "Résident"}</TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    <span className="text-xs">{c.nb_reservations || 0} rés. · {c.nb_voyages || 0} voy.</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-semibold whitespace-nowrap">{formatNombre(c.total_depense)} Ar</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button type="button" size="xs" variant="outline" onClick={() => ouvrirDossier(c.id)}>
                        <EyeIcon size={12} /> Dossier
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
                          setTab("form");
                        }}
                      >
                        <EditIcon size={12} /> Modif.
                      </Button>
                      {isAdmin && (
                        <Button type="button" size="xs" variant="destructive" onClick={() => supprimer(c)}>
                          <TrashIcon size={12} /> Suppr
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={safePage} limit={LIMIT} total={rows.length} onChange={setPage} />
        </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
