import { useEffect, useMemo, useRef, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { aujourdhui, heureActuelle, formatNombre } from "../../utils/dates";
import { zoneDuTrajet, tarifsPourZone, memeCategorie, prixUnitaire } from "../../utils/tarifs";
import { useAuth } from "../../AuthContext";
import Recu from "../../components/Recu";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  TicketIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  FilterIcon,
  SearchIcon,
  ReceiptIcon,
  EditIcon,
  TrashIcon,
  ClipboardListIcon,
} from "../../components/Icons";

const BILLETS = ["FIXE", "PPS"];
const LIMIT = 15;
const nouveau = () => ({ date: aujourdhui(), heure: heureActuelle(), nom_passager: "", telephone: "", gare_depart_id: "", gare_arrivee_id: "", tarif_id: "", billet: "FIXE", nombre: 1 });
const memeId = (a, b) => String(a) === String(b);

export default function Saisie() {
  const { user } = useAuth();
  const [gares, setGares] = useState([]);
  const [zones, setZones] = useState([]);
  const [tarifs, setTarifs] = useState([]);
  const [defauts, setDefauts] = useState({});
  const [form, setForm] = useState(nouveau);
  const [editing, setEditing] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [dispo, setDispo] = useState(null);
  const [recu, setRecu] = useState(null);
  const [filters, setFilters] = useState({ date: "", nom: "", zone: "" });
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("saisie");
  const { status, succes, erreur, confirmer, fermer } = useStatus();
  const formRef = useRef(null);
  const nomRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get("/gares"), api.get("/zones"), api.get("/tarifs"), api.get("/tarifs/defaut")])
      .then(([g, z, t, d]) => { setGares(g.data); setZones(z.data); setTarifs(t.data); setDefauts(d.data); })
      .catch((err) => erreur(messageErreur(err, "Impossible de charger les gares et les tarifs.")));
  }, [erreur]);

  const nomFiltre = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page };
    if (filters.date) p.date = filters.date;
    if (filters.zone) p.zone = filters.zone;
    if (nomFiltre.trim()) p.nom = nomFiltre.trim();
    return p;
  }, [filters.date, filters.zone, nomFiltre, page]);
  const liste = useApi("/passagers", params);
  const rows = liste.data?.rows || [];
  const total = liste.data?.total || 0;
  const changerFiltre = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  const gareDepart = gares.find((g) => memeId(g.id, form.gare_depart_id));
  const gareArrivee = gares.find((g) => memeId(g.id, form.gare_arrivee_id));
  const zone = zoneDuTrajet(gareDepart, gareArrivee, zones);
  const tarifsDispo = tarifsPourZone(tarifs, zone?.id, editing ? form.tarif_id : null);
  const tarif = tarifsDispo.find((t) => memeId(t.id, form.tarif_id)) || memeCategorie(tarifs, tarifsDispo, form.tarif_id);
  const prixUnit = prixUnitaire(tarif, zone, defauts);
  const montant = prixUnit > 0 ? prixUnit * (Number(form.nombre) || 0) : null;
  const garesSansZone = [gareDepart, gareArrivee].filter((g) => g && !g.zone_numero);
  const garesDispo = gares.filter((g) => g.actif !== false || memeId(g.id, form.gare_depart_id) || memeId(g.id, form.gare_arrivee_id));

  useEffect(() => {
    if (!form.date) { setDispo(null); return; }
    const q = { date: form.date };
    if (tarif?.id) q.tarif_id = tarif.id;
    api.get("/departs/disponibilite", { params: q })
      .then((r) => setDispo(r.data))
      .catch(() => setDispo(null));
  }, [form.date, tarif?.id, liste.data]);

  const reset = () => { setForm(nouveau()); setEditing(null); };

  const submit = async (e) => {
    e.preventDefault();
    if (envoi) return;
    if (memeId(form.gare_depart_id, form.gare_arrivee_id)) {
      erreur("La gare de départ et la gare d'arrivée doivent être différentes.");
      return;
    }
    if (montant === null) {
      erreur("Aucun prix défini pour cette zone et cette catégorie : contactez l'administrateur.");
      return;
    }
    setEnvoi(true);
    try {
      const payload = { ...form, tarif_id: tarif?.id || "" };
      const r = editing ? await api.put("/passagers/" + editing, payload) : await api.post("/passagers", payload);
      succes(r.data.message || (editing ? "Modification réussie" : "Ajout réussi"));
      if (!editing) {
        setRecu({
          id: r.data.id,
          date: form.date,
          heure: form.heure,
          billet: form.billet,
          gareDepart: gareDepart?.nom,
          gareArrivee: gareArrivee?.nom,
          zone: zone?.numero,
          categorie: tarif?.categorie,
          nombre: Number(r.data.nombre) || Number(form.nombre) || 1,
          prixUnitaire: prixUnit,
          montant: Number(r.data.montant),
          nom_passager: form.nom_passager.trim(),
          telephone: form.telephone.trim(),
          caissier: user?.nom || user?.username,
        });
      }
      const wasEditing = Boolean(editing);
      reset();
      liste.reload();
      if (wasEditing) setTab("liste");
      else nomRef.current?.focus();
    } catch (err) {
      erreur(messageErreur(err, editing ? "Modification échouée" : "Ajout échoué"));
    } finally {
      setEnvoi(false);
    }
  };

  const editRow = (r) => {
    setEditing(r.id);
    setForm({
      date: r.date?.slice(0, 10) || "",
      heure: r.heure?.slice(0, 5) || "",
      nom_passager: r.nom_passager || "",
      telephone: r.telephone || "",
      gare_depart_id: r.gare_depart_id || "",
      gare_arrivee_id: r.gare_arrivee_id || "",
      tarif_id: r.tarif_id || "",
      billet: BILLETS.includes(r.billet) ? r.billet : "FIXE",
      nombre: r.nombre,
    });
    setTab("saisie");
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const deleteRow = async (row) => {
    const ok = await confirmer({
      titre: "Supprimer l'enregistrement",
      message: `Supprimer définitivement le billet de « ${row.nom_passager || "Passager"} » (${formatNombre(row.montant)} Ar) ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      const r = await api.delete("/passagers/" + row.id);
      succes(r.data.message || "Suppression réussie");
      if (editing === row.id) reset();
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression échouée"));
    }
  };

  const chercherTelephone = async () => {
    const tel = form.telephone.trim();
    if (!tel || form.nom_passager.trim()) return;
    try {
      const r = await api.get("/passagers/telephone/" + encodeURIComponent(tel));
      const nom = r.data.nom_passager;
      if (nom) setForm((f) => (f.nom_passager.trim() ? f : { ...f, nom_passager: nom }));
    } catch {
      // simple aide à la saisie
    }
  };

  const voirTicket = (r) => {
    const nombre = Number(r.nombre) || 1;
    const montantLigne = Number(r.montant) || 0;
    setRecu({
      id: r.id,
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
      nom_passager: r.nom_passager || "",
      telephone: r.telephone || "",
      caissier: r.caissier_nom,
    });
  };

  const fermerRecu = () => { setRecu(null); nomRef.current?.focus(); };
  const dispoIndispo = dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre) || 1));

  return (
    <div className="space-y-3.5">
      <div className="topbar"><h1><TicketIcon size={19} /> Ajout d'un enregistrement</h1></div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="saisie">
            {editing ? <EditIcon size={14} /> : <PlusIcon size={14} />}
            {editing ? "Modifier l'enregistrement" : "Nouvel enregistrement"}
          </TabsTrigger>
          <TabsTrigger value="liste">
            <ClipboardListIcon size={14} />
            Enregistrements ({total.toLocaleString("fr-FR")})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="saisie">
          <Card ref={formRef} className={cn(editing && "border-primary/60 ring-2 ring-primary/20")}>
        <CardHeader>
          <CardTitle>
            {editing ? <><EditIcon size={16} className="text-primary" /> Modifier l'enregistrement</> : <><PlusIcon size={16} className="text-primary" /> Nouvel enregistrement</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs">Nom du passager</Label>
                <Input ref={nomRef} className="h-9" value={form.nom_passager} onChange={(e) => setForm({ ...form, nom_passager: e.target.value })} placeholder="Nom" />
              </div>
              <div>
                <Label className="text-xs">Téléphone</Label>
                <Input className="h-9" type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherTelephone} placeholder="Téléphone" title="Pour un passager déjà enregistré, le nom est retrouvé à partir du téléphone" />
              </div>
              <div>
                <Label className="text-xs">Date</Label>
                <Input className="h-9" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </div>
              <div>
                <Label className="text-xs">Heure</Label>
                <Input className="h-9" type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} />
              </div>

              <div>
                <Label className="text-xs">Gare de départ</Label>
                <Select className="h-9" value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                  <option value="">--</option>
                  {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                </Select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <Label className="text-xs mb-0">Gare d'arrivée</Label>
                  <span className="text-[11px] font-semibold text-primary tabular-nums">{zone ? `Zone ${zone.numero}` : "Zone -"}</span>
                </div>
                <Select className="h-9" value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                  <option value="">--</option>
                  {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">Catégorie</Label>
                <Select className="h-9" value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                  <option value="">--</option>
                  {tarifsDispo.map(t => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Billet</Label>
                  <Select className="h-9" value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                    {BILLETS.map(b => <option key={b} value={b}>{b}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Nombre</Label>
                  <Input className="h-9 tabular-nums" type="number" min="1" step="1" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-900/8 dark:border-white/[0.08]">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span
                    aria-label="Places disponibles restantes"
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold tabular-nums",
                      dispoIndispo
                        ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    )}
                  >
                    Places restantes :{" "}
                    {!form.date
                      ? "-"
                      : dispo
                        ? ["annule", "complet", "parti"].includes(dispo.statut_depart)
                          ? `Indisponible (${dispo.statut_depart})`
                          : `${dispo.restantes_classe} / ${dispo.capacite_classe}`
                        : "..."}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 dark:border-white/[0.1] bg-slate-900/[0.03] dark:bg-white/[0.04] px-2.5 py-1 font-semibold tabular-nums">
                    Montant : <strong className="text-foreground">{montant === null ? "Automatique" : `${formatNombre(montant)} Ar`}</strong>
                  </span>
                </div>
                {garesSansZone.length > 0 && (
                  <div className="hint warning">
                    Zone non définie : {garesSansZone.map((g) => g.nom).join(" et ")} n'{garesSansZone.length > 1 ? "ont" : "a"} pas de zone.
                  </div>
                )}
                {tarif && montant !== null && (
                  <div className="hint tabular-nums">
                    {zone ? `Zone ${zone.numero} · ` : ""}{tarif.categorie} : {formatNombre(prixUnit)} Ar × {Number(form.nombre) || 0} = <strong>{formatNombre(montant)} Ar</strong>
                    {dispo && !["annule", "complet", "parti"].includes(dispo.statut_depart) && (
                      <> · ({dispo.reservees_1ere + dispo.reservees_2eme} réservée(s) + {dispo.vendues_1ere + dispo.vendues_2eme} vendu(s))</>
                    )}
                  </div>
                )}
                {tarif && montant === null && (
                  <div className="hint warning">
                    Aucun prix défini pour « {tarif.categorie} »{zone ? ` en zone ${zone.numero}` : ""} : contactez l'administrateur.
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {editing && <Button variant="outline" size="sm" type="button" onClick={() => { reset(); setTab("liste"); }}><XIcon size={14} /> Annuler</Button>}
                <Button type="submit" size="sm" disabled={envoi || montant === null}>
                  {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter</>}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="liste" className="space-y-3.5">
          <Card>
            <CardHeader>
              <CardTitle><FilterIcon size={16} className="text-primary" /> Filtres</CardTitle>
            </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <Label className="text-xs">Date</Label>
              <Input className="h-9" type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Nom du passager ou téléphone</Label>
              <div className="relative flex items-center">
                <SearchIcon size={14} className="pointer-events-none absolute left-3 text-muted-foreground" />
                <Input className="h-9 pl-9" value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="Rechercher..." />
              </div>
            </div>
            <div>
              <Label className="text-xs">Zone</Label>
              <Select className="h-9" value={filters.zone} onChange={(e) => changerFiltre({ zone: e.target.value })}>
                <option value="">Toutes</option>
                {zones.map(z => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle><ClipboardListIcon size={16} className="text-primary" /> Enregistrements ({total.toLocaleString("fr-FR")})</CardTitle>
        </CardHeader>
        <CardContent>
          {liste.error && <div className="hint warning mb-2.5">{liste.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Passager</TableHead>
                <TableHead>Date & Heure</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Catégorie / Billet</TableHead>
                <TableHead className="text-right">Nb</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">{liste.loading ? "Chargement..." : "Aucun enregistrement."}</TableCell>
                </TableRow>
              )}
              {rows.map(r => (
                <TableRow key={r.id} data-state={editing === r.id ? "selected" : undefined}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{r.nom_passager || "-"}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{r.telephone || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex flex-col tabular-nums">
                      <span>{r.date?.slice(0, 10)}</span>
                      <span className="text-xs text-muted-foreground">{r.heure || "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{r.gare_depart_nom || "-"} → {r.gare_arrivee_nom || "-"}</span>
                      <span className="text-xs text-muted-foreground">{r.zone_numero ? `Zone ${r.zone_numero}` : "-"}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{r.tarif_categorie || "-"}</span>
                      <span className="text-xs text-muted-foreground">{r.billet || "-"}{r.caissier_nom ? ` · ${r.caissier_nom}` : ""}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.nombre}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">{formatNombre(r.montant)} Ar</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button variant="outline" size="xs" onClick={() => voirTicket(r)}><ReceiptIcon size={12} /> Ticket</Button>
                      <Button size="xs" onClick={() => editRow(r)}><EditIcon size={12} /> Modif.</Button>
                      <Button variant="destructive" size="xs" onClick={() => deleteRow(r)}><TrashIcon size={12} /> Suppr</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {recu && <Recu recu={recu} onClose={fermerRecu} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
