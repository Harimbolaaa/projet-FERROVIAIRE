import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { aujourdhui, formatDateFR, formatNombre } from "../../utils/dates";
import { zoneDuTrajet, tarifsPourZone, memeCategorie, prixUnitaire } from "../../utils/tarifs";
import { MODES_PAIEMENT, estMobileMoney, libelleModePaiement, numeroPourOperateur } from "../../utils/paiement";
import { useAuth } from "../../AuthContext";
import Recu from "../../components/Recu";
import BonReservation from "../../components/BonReservation";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  CalendarIcon,
  ClockIcon,
  CheckCircleIcon,
  UsersIcon,
  WalletIcon,
  PlusIcon,
  EditIcon,
  SaveIcon,
  XIcon,
  CheckIcon,
  TicketIcon,
  ReceiptIcon,
  FilterIcon,
  SearchIcon,
  ClipboardListIcon,
  RefreshIcon,
  SmartphoneIcon,
  SettingsIcon,
} from "../../components/Icons";

const BILLETS = ["FIXE", "PPS"];
const LIMIT = 15;
const STATUT_META = {
  en_attente: { label: "En attente", variant: "warning" },
  confirmee: { label: "Confirmée", variant: "default" },
  convertie: { label: "Billet émis", variant: "success" },
  annulee: { label: "Annulée", variant: "destructive" },
  expiree: { label: "Expirée", variant: "secondary" },
};

const nouveauForm = () => ({
  nom_client: "",
  telephone: "",
  numero_cin: "",
  date_voyage: aujourdhui(),
  heure_depart: "07:00",
  gare_depart_id: "",
  gare_arrivee_id: "",
  tarif_id: "",
  billet: "FIXE",
  nombre_places: 1,
  acompte: 0,
  mode_paiement: "especes",
  reference_paiement: "",
  notes: "",
});
const memeId = (a, b) => String(a) === String(b);

export default function Reservations() {
  const { user } = useAuth();
  const [gares, setGares] = useState([]);
  const [zones, setZones] = useState([]);
  const [tarifs, setTarifs] = useState([]);
  const [defauts, setDefauts] = useState({});
  const [form, setForm] = useState(nouveauForm);
  const [editing, setEditing] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [dispo, setDispo] = useState(null);
  const [recu, setRecu] = useState(null);
  const [bon, setBon] = useState(null);
  const [confirmerModal, setConfirmerModal] = useState(null);
  const [filters, setFilters] = useState({ date: "", statut: "", source: "", nom: "" });
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("liste");
  const { status, succes, erreur, confirmer, fermer } = useStatus();
  const formRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get("/gares"), api.get("/zones"), api.get("/tarifs"), api.get("/tarifs/defaut")])
      .then(([g, z, t, d]) => { setGares(g.data); setZones(z.data); setTarifs(t.data); setDefauts(d.data); })
      .catch((err) => erreur(messageErreur(err, "Impossible de charger les gares et les tarifs.")));
  }, [erreur]);

  const nomFiltre = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page };
    if (filters.date) p.date = filters.date;
    if (filters.statut) p.statut = filters.statut;
    if (filters.source) p.source = filters.source;
    if (nomFiltre.trim()) p.nom = nomFiltre.trim();
    return p;
  }, [filters.date, filters.statut, filters.source, nomFiltre, page]);

  const outlet = useOutletContext() || {};
  const { lastEvent } = outlet;
  const liste = useApi("/reservations", params);
  const reloadListe = liste.reload;
  useEffect(() => {
    if (lastEvent?.event === "reservations:changed") {
      reloadListe();
    }
  }, [lastEvent, reloadListe]);
  const configApi = useApi("/departs/config", {});
  const config = configApi.data || {};
  const configNums = {
    mvola: config.numero_mvola || "",
    orange_money: config.numero_orange_money || "",
    airtel_money: config.numero_airtel_money || "",
  };
  const configPath = user?.role === "admin" ? "/admin/departs" : "/caissier/configuration";
  const rows = liste.data?.rows || [];
  const total = liste.data?.total || 0;
  const compteurs = liste.data?.compteurs || {};
  const changerFiltre = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  const gareDepart = gares.find((g) => memeId(g.id, form.gare_depart_id));
  const gareArrivee = gares.find((g) => memeId(g.id, form.gare_arrivee_id));
  const zone = zoneDuTrajet(gareDepart, gareArrivee, zones);
  const tarifsDispo = tarifsPourZone(tarifs, zone?.id, editing ? form.tarif_id : null);
  const tarif = tarifsDispo.find((t) => memeId(t.id, form.tarif_id)) || memeCategorie(tarifs, tarifsDispo, form.tarif_id);
  const prixUnit = prixUnitaire(tarif, zone, defauts);
  const montantTotal = prixUnit > 0 ? prixUnit * (Number(form.nombre_places) || 0) : null;
  const resteAPayer = montantTotal !== null ? Math.max(0, montantTotal - (Number(form.acompte) || 0)) : null;

  const garesDispo = gares.filter((g) => g.actif !== false || memeId(g.id, form.gare_depart_id) || memeId(g.id, form.gare_arrivee_id));

  useEffect(() => {
    if (!form.date_voyage) { setDispo(null); return; }
    const q = { date: form.date_voyage };
    if (tarif?.id) q.tarif_id = tarif.id;
    if (editing) q.exclude_id = editing;
    api.get("/departs/disponibilite", { params: q })
      .then((r) => setDispo(r.data))
      .catch(() => setDispo(null));
  }, [form.date_voyage, tarif?.id, editing, liste.data]);

  const reset = () => { setForm(nouveauForm()); setEditing(null); };

  const chercherClient = async () => {
    const tel = form.telephone.trim();
    if (!tel || form.nom_client.trim()) return;
    try {
      const r = await api.get("/clients/by-tel/" + encodeURIComponent(tel));
      if (r.data) {
        setForm((f) => ({
          ...f,
          nom_client: f.nom_client.trim() || r.data.nom || "",
          numero_cin: f.numero_cin.trim() || r.data.numero_cin || "",
        }));
      }
    } catch {
      // simple aide à la saisie
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (envoi) return;
    if (memeId(form.gare_depart_id, form.gare_arrivee_id)) {
      erreur("La gare de départ et la gare d'arrivée doivent être différentes.");
      return;
    }
    if (montantTotal === null) {
      erreur("Aucun prix défini pour cette zone et cette catégorie.");
      return;
    }
    setEnvoi(true);
    try {
      const payload = { ...form, tarif_id: tarif?.id || "" };
      const r = editing
        ? await api.put("/reservations/" + editing, payload)
        : await api.post("/reservations", payload);
      succes(r.data.message || (editing ? "Réservation modifiée" : "Réservation enregistrée"));
      if (!editing) setBon(r.data);
      reset();
      liste.reload();
      setTab("liste");
    } catch (err) {
      erreur(messageErreur(err, "Opération impossible."));
    } finally {
      setEnvoi(false);
    }
  };

  const editRow = (r) => {
    setEditing(r.id);
    setForm({
      nom_client: r.nom_client || "",
      telephone: r.telephone || "",
      numero_cin: r.numero_cin || "",
      date_voyage: r.date_voyage?.slice(0, 10) || aujourdhui(),
      heure_depart: r.heure_depart?.slice(0, 5) || "07:00",
      gare_depart_id: r.gare_depart_id || "",
      gare_arrivee_id: r.gare_arrivee_id || "",
      tarif_id: r.tarif_id || "",
      billet: BILLETS.includes(r.billet) ? r.billet : "FIXE",
      nombre_places: r.nombre_places || 1,
      acompte: Number(r.acompte) || 0,
      mode_paiement: r.mode_paiement || "especes",
      reference_paiement: r.reference_paiement || "",
      notes: r.notes || "",
    });
    setTab("form");
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const ouvrirConfirmation = (r) => {
    setConfirmerModal({
      id: r.id,
      reference: r.reference,
      nom_client: r.nom_client,
      montant_total: r.montant_total,
      acompte: r.acompte || 0,
      mode_paiement: r.mode_paiement || "especes",
      reference_paiement: r.reference_paiement || "",
      paiement_verifie: Boolean(r.paiement_verifie),
    });
  };

  const validerConfirmation = async (e) => {
    e.preventDefault();
    if (!confirmerModal) return;
    const estMobile = estMobileMoney(confirmerModal.mode_paiement);
    const refTx = (confirmerModal.reference_paiement || "").trim();
    if (estMobile && refTx.length < 4) {
      erreur("Indiquez la référence de transaction Mobile Money (au moins 4 caractères).");
      return;
    }
    if (estMobile && !confirmerModal.paiement_verifie) {
      erreur("Cochez la confirmation de vérification de la référence Mobile Money.");
      return;
    }
    try {
      const r = await api.post(`/reservations/${confirmerModal.id}/confirmer`, {
        acompte: Number(confirmerModal.acompte) || 0,
        mode_paiement: confirmerModal.mode_paiement,
        reference_paiement: refTx || null,
        paiement_verifie: estMobile ? confirmerModal.paiement_verifie : true,
      });
      succes(r.data.message || "Réservation confirmée");
      setConfirmerModal(null);
      liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Confirmation échouée."));
    }
  };

  const convertirBillet = async (row) => {
    const reste = Math.max(0, Number(row.montant_total) - Number(row.acompte));
    const detailMobile = estMobileMoney(row.mode_paiement)
      ? ` (Paiement ${libelleModePaiement(row.mode_paiement)}${row.reference_paiement ? ` · Réf. ${row.reference_paiement}` : ""})`
      : "";
    const ok = await confirmer({
      titre: "Émettre le billet",
      message: `Encaisser le solde de ${formatNombre(reste)} Ar${detailMobile} et émettre le billet pour ${row.reference} (${row.nom_client}) ?`,
      ouiLabel: "Oui, émettre",
      nonLabel: "Non",
      type: "success",
    });
    if (!ok) return;
    try {
      const r = await api.post(`/reservations/${row.id}/convertir`);
      succes(r.data.message || "Billet émis et encaissé");
      const p = r.data.passager;
      const res = r.data.reservation;
      setRecu({
        id: p.id,
        date: res.date_voyage?.slice(0, 10),
        heure: res.heure_depart?.slice(0, 5) || "",
        billet: res.billet,
        gareDepart: res.gare_depart_nom,
        gareArrivee: res.gare_arrivee_nom,
        zone: res.zone_numero,
        categorie: res.tarif_categorie,
        nombre: Number(p.nombre) || Number(res.nombre_places) || 1,
        prixUnitaire: Number(res.prix_unitaire) || 0,
        montant: Number(p.montant),
        nom_passager: res.nom_client,
        telephone: res.telephone,
        caissier: user?.nom || user?.username,
      });
      liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Impossible d'émettre le billet."));
    }
  };

  const annulerRes = async (row) => {
    const ok = await confirmer({
      titre: "Annuler la réservation",
      message: `Annuler la réservation ${row.reference} de « ${row.nom_client} » ?`,
      ouiLabel: "Oui, annuler",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    try {
      const r = await api.post(`/reservations/${row.id}/annuler`);
      succes(r.data.message || "Réservation annulée");
      if (editing === row.id) reset();
      liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Annulation impossible."));
    }
  };

  const expirerEchues = async () => {
    const ok = await confirmer({
      titre: "Expirer les réservations échues",
      message: "Marquer comme expirées toutes les réservations en attente dont le délai est dépassé ?",
      ouiLabel: "Oui, expirer",
      nonLabel: "Non",
      type: "warning",
    });
    if (!ok) return;
    try {
      const r = await api.post("/reservations/expirer");
      succes(r.data.message || "Mise à jour effectuée");
      liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Opération échouée."));
    }
  };

  const dispoIndispo = dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre_places) || 1));

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1><CalendarIcon size={19} /> Gestion des réservations clients</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={configPath}>
              <SettingsIcon size={14} /> Configurer Mobile Money & Places
            </Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={expirerEchues}>
            <RefreshIcon size={14} /> Expirer les échues
          </Button>
        </div>
      </div>

      {configApi.data && (
        <Card className="px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
              <strong className="inline-flex items-center gap-1.5 text-foreground">
                <SmartphoneIcon size={14} className="text-primary" /> Paiement FCE actif :
              </strong>
              <span>MVola : <strong className="text-foreground tabular-nums">{config.numero_mvola || "-"}</strong></span>
              <span>·</span>
              <span>Orange Money : <strong className="text-foreground tabular-nums">{config.numero_orange_money || "-"}</strong></span>
              <span>·</span>
              <span>Airtel Money : <strong className="text-foreground tabular-nums">{config.numero_airtel_money || "-"}</strong></span>
              <span>·</span>
              <span>Places défaut : <strong className="text-foreground tabular-nums">{config.capacite_1ere_defaut || 32}</strong> (1ère) / <strong className="text-foreground tabular-nums">{config.capacite_2eme_defaut || 80}</strong> (2ème)</span>
            </div>
            <Button asChild size="xs" variant="outline">
              <Link to={configPath}>
                <EditIcon size={12} /> Modifier
              </Link>
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{compteurs.en_attente || 0}</div>
              <div className="stat-label">En attente {compteurs.en_ligne ? `(${compteurs.en_ligne} en ligne)` : ""}</div>
            </div>
            <div className="stat-badge orange"><ClockIcon size={15} /></div>
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{compteurs.confirmee || 0}</div>
              <div className="stat-label">Confirmées</div>
            </div>
            <div className="stat-badge success"><CheckCircleIcon size={15} /></div>
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{formatNombre(liste.data?.totalPlaces)}</div>
              <div className="stat-label">Places (sélection)</div>
            </div>
            <div className="stat-badge"><UsersIcon size={15} /></div>
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{formatNombre(liste.data?.totalReste)} Ar</div>
              <div className="stat-label">Reste à encaisser</div>
            </div>
            <div className="stat-badge purple"><WalletIcon size={15} /></div>
          </div>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="liste">
            <ClipboardListIcon size={14} />
            Réservations ({total.toLocaleString("fr-FR")})
          </TabsTrigger>
          <TabsTrigger value="form">
            {editing ? <EditIcon size={14} /> : <PlusIcon size={14} />}
            {editing ? "Modifier la réservation" : "Nouvelle réservation guichet"}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="form">
          <Card ref={formRef} className={cn(editing && "border-primary/60 ring-2 ring-primary/20")}>
        <CardHeader>
          <CardTitle>
            {editing ? <><EditIcon size={16} className="text-primary" /> Modifier la réservation</> : <><PlusIcon size={16} className="text-primary" /> Nouvelle réservation guichet</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs">Téléphone *</Label>
                <Input className="h-9" type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherClient} placeholder="034..." required />
              </div>
              <div>
                <Label className="text-xs">Nom client *</Label>
                <Input className="h-9" value={form.nom_client} onChange={(e) => setForm({ ...form, nom_client: e.target.value })} placeholder="Nom complet" required />
              </div>
              <div>
                <Label className="text-xs">N° CIN</Label>
                <Input className="h-9" value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} placeholder="CIN" />
              </div>
              <div>
                <Label className="text-xs">Date voyage *</Label>
                <Input className="h-9" type="date" value={form.date_voyage} onChange={(e) => setForm({ ...form, date_voyage: e.target.value })} required />
              </div>

              <div>
                <Label className="text-xs">Heure</Label>
                <Input className="h-9" type="time" value={form.heure_depart} onChange={(e) => setForm({ ...form, heure_depart: e.target.value })} />
              </div>
              <div>
                <Label className="text-xs">Départ *</Label>
                <Select className="h-9" value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                  <option value="">--</option>
                  {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                </Select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <Label className="text-xs mb-0">Arrivée *</Label>
                  <span className="text-[11px] font-semibold text-primary tabular-nums">{zone ? `Zone ${zone.numero}` : "Zone -"}</span>
                </div>
                <Select className="h-9" value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                  <option value="">--</option>
                  {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">Catégorie *</Label>
                <Select className="h-9" value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                  <option value="">--</option>
                  {tarifsDispo.map((t) => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Billet</Label>
                  <Select className="h-9" value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                    {BILLETS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Places *</Label>
                  <Input className="h-9 tabular-nums" type="number" min="1" step="1" value={form.nombre_places} onChange={(e) => setForm({ ...form, nombre_places: e.target.value })} required />
                </div>
              </div>
              <div>
                <Label className="text-xs">Mode paiement</Label>
                <Select className="h-9" value={form.mode_paiement} onChange={(e) => setForm({ ...form, mode_paiement: e.target.value })}>
                  {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">Réf. Mobile Money</Label>
                <Input
                  className="h-9"
                  value={form.reference_paiement}
                  onChange={(e) => setForm({ ...form, reference_paiement: e.target.value })}
                  placeholder={estMobileMoney(form.mode_paiement) ? "Réf. transaction" : "Optionnel"}
                />
              </div>
              <div>
                <Label className="text-xs">Acompte (Ar)</Label>
                <Input className="h-9 tabular-nums" type="number" min="0" step="1" value={form.acompte} onChange={(e) => setForm({ ...form, acompte: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center pt-1">
              <div className="md:col-span-2">
                <Input
                  className="h-9"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Notes ou remarques (optionnel)..."
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  aria-label="Places disponibles restantes"
                  className={cn(
                    "inline-flex items-center rounded-lg border px-2.5 py-1 font-semibold tabular-nums",
                    dispoIndispo
                      ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  Places : {!form.date ? "-" : dispo ? (["annule", "complet", "parti"].includes(dispo.statut_depart) ? `Indisponible (${dispo.statut_depart})` : `${dispo.restantes_classe} / ${dispo.capacite_classe}`) : "..."}
                </span>
                <span className="inline-flex items-center rounded-lg border border-slate-900/10 dark:border-white/[0.1] bg-slate-900/[0.03] dark:bg-white/[0.04] px-2.5 py-1 font-semibold tabular-nums">
                  Reste : {resteAPayer === null ? "-" : `${formatNombre(resteAPayer)} Ar`}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {editing && <Button variant="outline" size="sm" type="button" onClick={() => { reset(); setTab("liste"); }}><XIcon size={14} /> Annuler</Button>}
                <Button type="submit" size="sm" disabled={envoi || montantTotal === null}>
                  {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Créer réservation</>}
                </Button>
              </div>
            </div>

            {(dispo || (tarif && montantTotal !== null)) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {dispo && (
                  <div className={dispoIndispo ? "hint warning" : "hint"}>
                    {["annule", "complet", "parti"].includes(dispo.statut_depart)
                      ? `Départ du ${formatDateFR(form.date_voyage)} indisponible (statut : ${dispo.statut_depart}).`
                      : `Disponibilité le ${formatDateFR(form.date_voyage)} : ${dispo.restantes_classe} / ${dispo.capacite_classe} place(s) restante(s) (${dispo.reservees_1ere + dispo.reservees_2eme} réservée(s), ${dispo.vendues_1ere + dispo.vendues_2eme} vendu(s)).`}
                  </div>
                )}
                {tarif && montantTotal !== null && (
                  <div className="hint tabular-nums">
                    Total : <strong>{formatNombre(montantTotal)} Ar</strong> ({formatNombre(prixUnit)} Ar × {Number(form.nombre_places) || 0}) · Acompte : {formatNombre(form.acompte)} Ar
                  </div>
                )}
              </div>
            )}
          </form>
        </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="liste" className="space-y-3.5">
          {confirmerModal && (
        <Card className="border-emerald-500/50 ring-2 ring-emerald-500/20">
          <CardHeader>
            <CardTitle className="text-emerald-600 dark:text-emerald-400">
              <SmartphoneIcon size={17} /> Valider le paiement & confirmer {confirmerModal.reference}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Client : <strong className="text-foreground">{confirmerModal.nom_client}</strong> · Montant total : <strong className="text-foreground tabular-nums">{formatNombre(confirmerModal.montant_total)} Ar</strong>
            </p>
            <form onSubmit={validerConfirmation} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
                <div>
                  <Label className="text-xs">Mode de paiement</Label>
                  <Select
                    className="h-9"
                    value={confirmerModal.mode_paiement}
                    onChange={(e) => setConfirmerModal({ ...confirmerModal, mode_paiement: e.target.value })}
                  >
                    {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Avance reçue (Ar) — Max : {formatNombre(confirmerModal.montant_total)} Ar</Label>
                  <Input
                    className="h-9"
                    type="number"
                    min="0"
                    max={confirmerModal.montant_total}
                    step="1"
                    value={confirmerModal.acompte}
                    onChange={(e) => setConfirmerModal({ ...confirmerModal, acompte: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Référence de transaction Mobile Money {estMobileMoney(confirmerModal.mode_paiement) ? "*" : ""}</Label>
                  <Input
                    className="h-9"
                    value={confirmerModal.reference_paiement}
                    onChange={(e) => setConfirmerModal({ ...confirmerModal, reference_paiement: e.target.value })}
                    placeholder="Ex: MV-241205-839201"
                    required={estMobileMoney(confirmerModal.mode_paiement)}
                  />
                </div>
              </div>

              {estMobileMoney(confirmerModal.mode_paiement) && (
                <div className="space-y-2">
                  {numeroPourOperateur(confirmerModal.mode_paiement, configNums) && (
                    <div className="text-xs text-muted-foreground">
                      Numéro {libelleModePaiement(confirmerModal.mode_paiement)} FCE destinataire :{" "}
                      <strong className="text-foreground">{numeroPourOperateur(confirmerModal.mode_paiement, configNums)}</strong>
                    </div>
                  )}
                  <label className="pay-check-row">
                    <input
                      type="checkbox"
                      checked={Boolean(confirmerModal.paiement_verifie)}
                      onChange={(e) => setConfirmerModal({ ...confirmerModal, paiement_verifie: e.target.checked })}
                    />
                    <span>
                      Référence de transaction Mobile Money ({libelleModePaiement(confirmerModal.mode_paiement)}) vérifiée et montant conforme
                    </span>
                  </label>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" variant="success"><CheckIcon size={14} /> Valider et confirmer</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setConfirmerModal(null)}><XIcon size={14} /> Fermer</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle><FilterIcon size={16} className="text-primary" /> Filtres</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label className="text-xs">Date de voyage</Label>
              <Input className="h-9" type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Statut</Label>
              <Select className="h-9" value={filters.statut} onChange={(e) => changerFiltre({ statut: e.target.value })}>
                <option value="">Tous</option>
                {Object.entries(STATUT_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
            </div>
            <div>
              <Label className="text-xs">Origine</Label>
              <Select className="h-9" value={filters.source} onChange={(e) => changerFiltre({ source: e.target.value })}>
                <option value="">Toutes</option>
                <option value="guichet">Guichet</option>
                <option value="en_ligne">Portail client (en ligne)</option>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Nom, tél, réf. ou transaction</Label>
              <div className="relative flex items-center">
                <SearchIcon size={14} className="pointer-events-none absolute left-3 text-muted-foreground" />
                <Input className="h-9 pl-9" value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="RES-... / Réf. / Nom" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle><ClipboardListIcon size={16} className="text-primary" /> Réservations ({total.toLocaleString("fr-FR")})</CardTitle>
        </CardHeader>
        <CardContent>
          {liste.error && <div className="hint warning mb-2.5">{liste.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Référence</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Voyage & Trajet</TableHead>
                <TableHead>Cat. / Places</TableHead>
                <TableHead>Paiement</TableHead>
                <TableHead className="text-right">Montants & Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">{liste.loading ? "Chargement..." : "Aucune réservation."}</TableCell>
                </TableRow>
              )}
              {rows.map((r) => {
                const reste = Math.max(0, Number(r.montant_total) - Number(r.acompte));
                const active = r.statut === "en_attente" || r.statut === "confirmee";
                const mobile = estMobileMoney(r.mode_paiement);
                const stMeta = STATUT_META[r.statut] || { label: r.statut, variant: "secondary" };
                return (
                  <TableRow key={r.id} data-state={editing === r.id ? "selected" : undefined}>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-bold text-xs">{r.reference}</span>
                        <span className="text-[11px] text-muted-foreground">{r.source === "en_ligne" ? "En ligne" : "Guichet"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">{r.nom_client}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{r.telephone}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="tabular-nums font-medium">{formatDateFR(r.date_voyage)} {r.heure_depart?.slice(0, 5)}</span>
                        <span className="text-xs text-muted-foreground">{r.gare_depart_nom} → {r.gare_arrivee_nom}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{r.tarif_categorie}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{r.nombre_places} place(s)</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-xs">{libelleModePaiement(r.mode_paiement)}</span>
                        {r.reference_paiement && <span className="font-mono text-[11px] text-primary">{r.reference_paiement}</span>}
                        {mobile && (
                          r.paiement_verifie
                            ? <Badge variant="success" className="w-fit text-[10px] py-0"><CheckCircleIcon size={9} /> Vérifiée</Badge>
                            : <Badge variant="warning" className="w-fit text-[10px] py-0">À vérifier</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex flex-col items-end gap-0.5 tabular-nums">
                        <span className="font-semibold">{formatNombre(r.montant_total)} Ar</span>
                        <span className="text-[11px] text-muted-foreground">
                          Av. {formatNombre(r.acompte)} · Reste <strong className="text-foreground">{formatNombre(reste)}</strong>
                        </span>
                        <Badge variant={stMeta.variant} className="text-[10px] py-0">{stMeta.label}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <Button type="button" variant="outline" size="xs" onClick={() => setBon(r)}>
                          <ReceiptIcon size={12} /> Bon
                        </Button>
                        {r.statut === "en_attente" && (
                          <Button type="button" variant="success" size="xs" onClick={() => ouvrirConfirmation(r)}>
                            <CheckIcon size={12} /> {mobile ? "Valider" : "Confirmer"}
                          </Button>
                        )}
                        {active && (
                          <>
                            <Button type="button" size="xs" onClick={() => convertirBillet(r)}>
                              <TicketIcon size={12} /> Billet
                            </Button>
                            <Button type="button" variant="outline" size="xs" onClick={() => editRow(r)}>
                              <EditIcon size={12} /> Modif.
                            </Button>
                            <Button type="button" variant="destructive" size="xs" onClick={() => annulerRes(r)}>
                              <XIcon size={12} /> Annul.
                            </Button>
                          </>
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
        </TabsContent>
      </Tabs>

      {recu && <Recu recu={recu} onClose={() => setRecu(null)} />}
      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
