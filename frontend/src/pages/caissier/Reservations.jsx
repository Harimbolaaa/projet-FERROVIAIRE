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

  const cellInputCls = "h-8 min-w-[88px] px-2.5 text-xs rounded-lg";
  const cellSelectCls = "h-8 min-w-[105px] pl-2.5 pr-7 text-xs rounded-lg";

  return (
    <div className="space-y-5">
      <div className="topbar">
        <h1><CalendarIcon size={22} /> Gestion des réservations clients</h1>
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
        <Card className="px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2.5 text-muted-foreground">
              <strong className="inline-flex items-center gap-1.5 text-foreground">
                <SmartphoneIcon size={15} className="text-primary" /> Paiement FCE actif :
              </strong>
              <span>MVola : <strong className="text-foreground tabular-nums">{config.numero_mvola || "-"}</strong></span>
              <span>·</span>
              <span>Orange Money : <strong className="text-foreground tabular-nums">{config.numero_orange_money || "-"}</strong></span>
              <span>·</span>
              <span>Airtel Money : <strong className="text-foreground tabular-nums">{config.numero_airtel_money || "-"}</strong></span>
              <span>·</span>
              <span>Places défaut : <strong className="text-foreground tabular-nums">{config.capacite_1ere_defaut || 32}</strong> (1ère) / <strong className="text-foreground tabular-nums">{config.capacite_2eme_defaut || 80}</strong> (2ème)</span>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to={configPath}>
                <EditIcon size={13} /> Modifier
              </Link>
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{compteurs.en_attente || 0}</div>
              <div className="stat-label">En attente {compteurs.en_ligne ? `(${compteurs.en_ligne} en ligne)` : ""}</div>
            </div>
            <div className="stat-badge orange"><ClockIcon size={18} /></div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{compteurs.confirmee || 0}</div>
              <div className="stat-label">Confirmées</div>
            </div>
            <div className="stat-badge success"><CheckCircleIcon size={18} /></div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{formatNombre(liste.data?.totalPlaces)}</div>
              <div className="stat-label">Places (sélection)</div>
            </div>
            <div className="stat-badge"><UsersIcon size={18} /></div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="stat-head">
            <div>
              <div className="stat tabular-nums">{formatNombre(liste.data?.totalReste)} Ar</div>
              <div className="stat-label">Reste à encaisser</div>
            </div>
            <div className="stat-badge purple"><WalletIcon size={18} /></div>
          </div>
        </Card>
      </div>

      <Card ref={formRef} className={cn(editing && "border-primary/60 ring-2 ring-primary/20")}>
        <CardHeader className="pb-3">
          <CardTitle>
            {editing ? <><EditIcon size={17} className="text-primary" /> Modifier la réservation</> : <><PlusIcon size={17} className="text-primary" /> Nouvelle réservation guichet</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Téléphone *</TableHead>
                  <TableHead>Nom client *</TableHead>
                  <TableHead>N° CIN</TableHead>
                  <TableHead>Date voyage *</TableHead>
                  <TableHead>Heure</TableHead>
                  <TableHead>Départ *</TableHead>
                  <TableHead>Arrivée *</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Catégorie *</TableHead>
                  <TableHead>Billet</TableHead>
                  <TableHead>Places *</TableHead>
                  <TableHead>Restantes</TableHead>
                  <TableHead>Mode paiement</TableHead>
                  <TableHead>Réf. Mobile Money</TableHead>
                  <TableHead>Acompte (Ar)</TableHead>
                  <TableHead>Reste</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell><Input className={cellInputCls} type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherClient} placeholder="034..." required /></TableCell>
                  <TableCell><Input className={cellInputCls} value={form.nom_client} onChange={(e) => setForm({ ...form, nom_client: e.target.value })} placeholder="Nom complet" required /></TableCell>
                  <TableCell><Input className={cellInputCls} value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} placeholder="CIN" /></TableCell>
                  <TableCell><Input className={cellInputCls} type="date" value={form.date_voyage} onChange={(e) => setForm({ ...form, date_voyage: e.target.value })} required /></TableCell>
                  <TableCell><Input className={cellInputCls} type="time" value={form.heure_depart} onChange={(e) => setForm({ ...form, heure_depart: e.target.value })} /></TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                    </Select>
                  </TableCell>
                  <TableCell><span className="font-semibold whitespace-nowrap">{zone ? "Zone " + zone.numero : "-"}</span></TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                      <option value="">--</option>
                      {tarifsDispo.map((t) => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select className={cellSelectCls} value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      {BILLETS.map((b) => <option key={b} value={b}>{b}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell><Input className={cn(cellInputCls, "min-w-[60px]")} type="number" min="1" step="1" value={form.nombre_places} onChange={(e) => setForm({ ...form, nombre_places: e.target.value })} required /></TableCell>
                  <TableCell>
                    <Input
                      className={cn(
                        cellInputCls,
                        "min-w-[95px] font-bold tabular-nums",
                        dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre_places) || 1))
                          ? "text-red-600 dark:text-red-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                      readOnly
                      aria-label="Places disponibles restantes"
                      value={
                        !form.date_voyage
                          ? "-"
                          : dispo
                            ? ["annule", "complet", "parti"].includes(dispo.statut_depart)
                              ? `Indisponible (${dispo.statut_depart})`
                              : `${dispo.restantes_classe} / ${dispo.capacite_classe}`
                            : "..."
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      className={cellSelectCls}
                      value={form.mode_paiement}
                      onChange={(e) => setForm({ ...form, mode_paiement: e.target.value })}
                    >
                      {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      className={cn(cellInputCls, "min-w-[115px]")}
                      value={form.reference_paiement}
                      onChange={(e) => setForm({ ...form, reference_paiement: e.target.value })}
                      placeholder={estMobileMoney(form.mode_paiement) ? "Réf. transaction" : "Optionnel"}
                    />
                  </TableCell>
                  <TableCell><Input className={cellInputCls} type="number" min="0" step="1" value={form.acompte} onChange={(e) => setForm({ ...form, acompte: e.target.value })} /></TableCell>
                  <TableCell><Input className={cellInputCls} value={resteAPayer === null ? "" : formatNombre(resteAPayer)} readOnly placeholder="Auto" /></TableCell>
                </TableRow>
              </TableBody>
            </Table>

            <Input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Notes ou remarques (optionnel)..."
            />

            <div className="form-actions">
              <div className="form-hints">
                {dispo && (
                  <div className={dispo.restantes_classe < (Number(form.nombre_places) || 1) || ["annule", "complet", "parti"].includes(dispo.statut_depart) ? "hint warning" : "hint"}>
                    {["annule", "complet", "parti"].includes(dispo.statut_depart)
                      ? `Départ du ${formatDateFR(form.date_voyage)} indisponible (statut : ${dispo.statut_depart}).`
                      : `Disponibilité le ${formatDateFR(form.date_voyage)} : ${dispo.restantes_classe} / ${dispo.capacite_classe} place(s) restante(s) dans cette classe (${dispo.reservees_1ere + dispo.reservees_2eme} réservée(s), ${dispo.vendues_1ere + dispo.vendues_2eme} billet(s) vendu(s) au total).`}
                  </div>
                )}
                {tarif && montantTotal !== null && (
                  <div className="hint tabular-nums">
                    Total : <strong>{formatNombre(montantTotal)} Ar</strong> ({formatNombre(prixUnit)} Ar × {Number(form.nombre_places) || 0}) · Acompte : {formatNombre(form.acompte)} Ar · Reste : <strong>{formatNombre(resteAPayer)} Ar</strong>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {editing && <Button variant="outline" type="button" onClick={reset}><XIcon size={15} /> Annuler</Button>}
                <Button type="submit" disabled={envoi || montantTotal === null}>
                  {editing ? <><SaveIcon size={15} /> Enregistrer</> : <><PlusIcon size={15} /> Créer réservation</>}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {confirmerModal && (
        <Card className="border-emerald-500/50 ring-2 ring-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-emerald-600 dark:text-emerald-400">
              <SmartphoneIcon size={18} /> Valider le paiement & confirmer {confirmerModal.reference}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Client : <strong className="text-foreground">{confirmerModal.nom_client}</strong> · Montant total : <strong className="text-foreground tabular-nums">{formatNombre(confirmerModal.montant_total)} Ar</strong>
            </p>
            <form onSubmit={validerConfirmation} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                <div>
                  <Label>Mode de paiement</Label>
                  <Select
                    value={confirmerModal.mode_paiement}
                    onChange={(e) => setConfirmerModal({ ...confirmerModal, mode_paiement: e.target.value })}
                  >
                    {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Avance reçue (Ar) — Max : {formatNombre(confirmerModal.montant_total)} Ar</Label>
                  <Input
                    type="number"
                    min="0"
                    max={confirmerModal.montant_total}
                    step="1"
                    value={confirmerModal.acompte}
                    onChange={(e) => setConfirmerModal({ ...confirmerModal, acompte: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Référence de transaction Mobile Money {estMobileMoney(confirmerModal.mode_paiement) ? "*" : ""}</Label>
                  <Input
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
                <Button type="submit" variant="success"><CheckIcon size={15} /> Valider et confirmer</Button>
                <Button type="button" variant="outline" onClick={() => setConfirmerModal(null)}><XIcon size={15} /> Fermer</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle><FilterIcon size={17} className="text-primary" /> Filtres</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>Date de voyage</Label>
              <Input type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} />
            </div>
            <div>
              <Label>Statut</Label>
              <Select value={filters.statut} onChange={(e) => changerFiltre({ statut: e.target.value })}>
                <option value="">Tous</option>
                {Object.entries(STATUT_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
            </div>
            <div>
              <Label>Origine</Label>
              <Select value={filters.source} onChange={(e) => changerFiltre({ source: e.target.value })}>
                <option value="">Toutes</option>
                <option value="guichet">Guichet</option>
                <option value="en_ligne">Portail client (en ligne)</option>
              </Select>
            </div>
            <div>
              <Label>Nom, tél, réf. ou transaction</Label>
              <div className="relative flex items-center">
                <SearchIcon size={15} className="pointer-events-none absolute left-3.5 text-muted-foreground" />
                <Input className="pl-10" value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="RES-... / Réf. transaction / Nom" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle><ClipboardListIcon size={17} className="text-primary" /> Réservations ({total.toLocaleString("fr-FR")})</CardTitle>
        </CardHeader>
        <CardContent>
          {liste.error && <div className="hint warning mb-3">{liste.error}</div>}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Référence</TableHead>
                <TableHead>Origine</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Téléphone</TableHead>
                <TableHead>Voyage</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Places</TableHead>
                <TableHead>Total (Ar)</TableHead>
                <TableHead>Paiement / Réf.</TableHead>
                <TableHead>Avance</TableHead>
                <TableHead>Reste</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={14} className="text-muted-foreground">{liste.loading ? "Chargement..." : "Aucune réservation."}</TableCell>
                </TableRow>
              )}
              {rows.map((r) => {
                const reste = Math.max(0, Number(r.montant_total) - Number(r.acompte));
                const active = r.statut === "en_attente" || r.statut === "confirmee";
                const mobile = estMobileMoney(r.mode_paiement);
                const stMeta = STATUT_META[r.statut] || { label: r.statut, variant: "secondary" };
                return (
                  <TableRow key={r.id} data-state={editing === r.id ? "selected" : undefined}>
                    <TableCell className="font-bold whitespace-nowrap">{r.reference}</TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {r.source === "en_ligne" ? "En ligne" : "Guichet"}
                    </TableCell>
                    <TableCell>{r.nom_client}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.telephone}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateFR(r.date_voyage)} {r.heure_depart?.slice(0, 5)}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.gare_depart_nom} → {r.gare_arrivee_nom}</TableCell>
                    <TableCell>{r.tarif_categorie}</TableCell>
                    <TableCell>{r.nombre_places}</TableCell>
                    <TableCell>{formatNombre(r.montant_total)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold text-xs">{libelleModePaiement(r.mode_paiement)}</span>
                        {r.reference_paiement && <span className="font-mono text-xs text-primary">{r.reference_paiement}</span>}
                        {mobile && (
                          r.paiement_verifie
                            ? <Badge variant="success" className="w-fit text-[10px]"><CheckCircleIcon size={10} /> Vérifiée</Badge>
                            : <Badge variant="warning" className="w-fit text-[10px]">À vérifier</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{formatNombre(r.acompte)}</TableCell>
                    <TableCell className="font-bold">{formatNombre(reste)}</TableCell>
                    <TableCell>
                      <Badge variant={stMeta.variant}>{stMeta.label}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Button type="button" variant="outline" size="sm" onClick={() => setBon(r)}>
                          <ReceiptIcon size={13} /> Bon
                        </Button>
                        {r.statut === "en_attente" && (
                          <Button type="button" variant="success" size="sm" onClick={() => ouvrirConfirmation(r)}>
                            <CheckIcon size={13} /> {mobile ? "Valider paiement" : "Confirmer"}
                          </Button>
                        )}
                        {active && (
                          <>
                            <Button type="button" size="sm" onClick={() => convertirBillet(r)}>
                              <TicketIcon size={13} /> Encaisser / Billet
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => editRow(r)}>
                              <EditIcon size={13} /> Modifier
                            </Button>
                            <Button type="button" variant="destructive" size="sm" onClick={() => annulerRes(r)}>
                              <XIcon size={13} /> Annuler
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

      {recu && <Recu recu={recu} onClose={() => setRecu(null)} />}
      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
