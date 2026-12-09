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
      reset();
      liste.reload();
      if (editing) nomRef.current?.focus();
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
  const cellInputCls = "h-8 min-w-[85px] px-2.5 text-xs rounded-lg";
  const cellSelectCls = "h-8 min-w-[105px] pl-2.5 pr-7 text-xs rounded-lg";

  return (
    <div className="space-y-5">
      <div className="topbar"><h1><TicketIcon size={22} /> Ajout d'un enregistrement</h1></div>

      <Card ref={formRef} className={cn(editing && "border-primary/60 ring-2 ring-primary/20")}>
        <CardHeader className="pb-3">
          <CardTitle>
            {editing ? <><EditIcon size={17} className="text-primary" /> Modifier l'enregistrement</> : <><PlusIcon size={17} className="text-primary" /> Nouvel enregistrement</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom du passager</TableHead>
                  <TableHead>Téléphone</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Heure</TableHead>
                  <TableHead>Gare de départ</TableHead>
                  <TableHead>Gare d'arrivée</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Billet</TableHead>
                  <TableHead>Nombre du passager</TableHead>
                  <TableHead>Places restantes</TableHead>
                  <TableHead>Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell><Input ref={nomRef} className={cellInputCls} value={form.nom_passager} onChange={(e) => setForm({ ...form, nom_passager: e.target.value })} placeholder="Nom" /></TableCell>
                  <TableCell><Input className={cellInputCls} type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherTelephone} placeholder="Téléphone" title="Pour un passager déjà enregistré, le nom est retrouvé à partir du téléphone" /></TableCell>
                  <TableCell><Input className={cellInputCls} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></TableCell>
                  <TableCell><Input className={cellInputCls} type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} /></TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                    </Select>
                  </TableCell>
                  <TableCell><span className="font-semibold whitespace-nowrap">{zone ? "Zone " + zone.numero : "-"}</span></TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                      <option value="">--</option>
                      {tarifsDispo.map(t => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      {BILLETS.map(b => <option key={b} value={b}>{b}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell><Input className={cn(cellInputCls, "min-w-[60px]")} type="number" min="1" step="1" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></TableCell>
                  <TableCell>
                    <Input
                      className={cn(
                        cellInputCls,
                        "min-w-[95px] font-bold tabular-nums",
                        dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre) || 1))
                          ? "text-red-600 dark:text-red-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                      readOnly
                      aria-label="Places disponibles restantes"
                      value={
                        !form.date
                          ? "-"
                          : dispo
                            ? ["annule", "complet", "parti"].includes(dispo.statut_depart)
                              ? `Indisponible (${dispo.statut_depart})`
                              : `${dispo.restantes_classe} / ${dispo.capacite_classe}`
                            : "..."
                      }
                    />
                  </TableCell>
                  <TableCell><Input className={cellInputCls} value={montant === null ? "" : formatNombre(montant)} readOnly placeholder="Automatique" title="Calculé selon la zone et la catégorie" /></TableCell>
                </TableRow>
              </TableBody>
            </Table>

            <div className="form-actions">
              <div className="form-hints">
                {garesSansZone.length > 0 && (
                  <div className="hint warning">
                    Zone non définie : {garesSansZone.map((g) => g.nom).join(" et ")} n'{garesSansZone.length > 1 ? "ont" : "a"} pas de zone.
                    Demandez à l'administrateur de la compléter pour que la zone et le prix se calculent.
                  </div>
                )}
                {tarif && montant !== null && (
                  <div className="hint tabular-nums">
                    {zone ? `Zone ${zone.numero} · ` : ""}{tarif.categorie} : {formatNombre(prixUnit)} Ar × {Number(form.nombre) || 0} = <strong>{formatNombre(montant)} Ar</strong>
                  </div>
                )}
                {dispo && (
                  <div className={dispo.restantes_classe < (Number(form.nombre) || 1) || ["annule", "complet", "parti"].includes(dispo.statut_depart) ? "hint warning" : "hint"}>
                    {["annule", "complet", "parti"].includes(dispo.statut_depart)
                      ? `Départ indisponible (statut : ${dispo.statut_depart}).`
                      : `Places restantes pour cette classe : ${dispo.restantes_classe} / ${dispo.capacite_classe} (${dispo.reservees_1ere + dispo.reservees_2eme} réservée(s) + ${dispo.vendues_1ere + dispo.vendues_2eme} billet(s) vendu(s) au total).`}
                  </div>
                )}
                {tarif && montant === null && (
                  <div className="hint warning">
                    Aucun prix défini pour « {tarif.categorie} »{zone ? ` en zone ${zone.numero}` : ""} : contactez l'administrateur.
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {editing && <Button variant="outline" type="button" onClick={reset}><XIcon size={15} /> Annuler</Button>}
                <Button type="submit" disabled={envoi || montant === null}>
                  {editing ? <><SaveIcon size={15} /> Enregistrer</> : <><PlusIcon size={15} /> Ajouter</>}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle><FilterIcon size={17} className="text-primary" /> Filtres</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <Label>Date</Label>
              <Input type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} />
            </div>
            <div>
              <Label>Nom du passager ou téléphone</Label>
              <div className="relative flex items-center">
                <SearchIcon size={15} className="pointer-events-none absolute left-3.5 text-muted-foreground" />
                <Input className="pl-10" value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="Rechercher..." />
              </div>
            </div>
            <div>
              <Label>Zone</Label>
              <Select value={filters.zone} onChange={(e) => changerFiltre({ zone: e.target.value })}>
                <option value="">Toutes</option>
                {zones.map(z => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle><ClipboardListIcon size={17} className="text-primary" /> Enregistrements ({total.toLocaleString("fr-FR")})</CardTitle>
        </CardHeader>
        <CardContent>
          {liste.error && <div className="hint warning mb-3">{liste.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom du passager</TableHead>
                <TableHead>Téléphone</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Gare de départ</TableHead>
                <TableHead>Gare d'arrivée</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Billet</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Montant</TableHead>
                <TableHead>Caissier</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} className="text-muted-foreground">{liste.loading ? "Chargement..." : "Aucun enregistrement."}</TableCell>
                </TableRow>
              )}
              {rows.map(r => (
                <TableRow key={r.id} data-state={editing === r.id ? "selected" : undefined}>
                  <TableCell>{r.nom_passager || "-"}</TableCell>
                  <TableCell>{r.telephone || "-"}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.date?.slice(0, 10)}</TableCell>
                  <TableCell>{r.heure || "-"}</TableCell>
                  <TableCell>{r.gare_depart_nom || "-"}</TableCell>
                  <TableCell>{r.gare_arrivee_nom || "-"}</TableCell>
                  <TableCell>{r.zone_numero ? "Zone " + r.zone_numero : "-"}</TableCell>
                  <TableCell>{r.tarif_categorie || "-"}</TableCell>
                  <TableCell>{r.billet || "-"}</TableCell>
                  <TableCell>{r.nombre}</TableCell>
                  <TableCell className="font-semibold">{formatNombre(r.montant)}</TableCell>
                  <TableCell>{r.caissier_nom || "-"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => voirTicket(r)}><ReceiptIcon size={13} /> Ticket</Button>
                      <Button size="sm" onClick={() => editRow(r)}><EditIcon size={13} /> Modifier</Button>
                      <Button variant="destructive" size="sm" onClick={() => deleteRow(r)}><TrashIcon size={13} /> Suppr</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>

      {recu && <Recu recu={recu} onClose={fermerRecu} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
