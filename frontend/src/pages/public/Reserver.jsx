import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { messageErreur } from "../../api";
import { useToast } from "../../ToastContext";
import { aujourdhui, formatDateFR, formatNombre } from "../../utils/dates";
import { zoneDuTrajet, tarifsPourZone, memeCategorie, prixUnitaire } from "../../utils/tarifs";
import {
  MODES_MOBILE_MONEY,
  calculSeuilsAvance,
  estAvanceSuperieure10PourCent,
  infosModeMobileMoney,
  libelleModePaiement,
  numeroPourOperateur,
} from "../../utils/paiement";
import BonReservation from "../../components/BonReservation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  PlusIcon,
  SearchIcon,
  CheckCircleIcon,
  CheckIcon,
  PrintIcon,
  EyeIcon,
  AlertIcon,
  SendIcon,
  CalendarIcon,
  MapPinIcon,
  TicketIcon,
  SmartphoneIcon,
  WalletIcon,
  PhoneIcon,
  InfoIcon,
  CopyIcon,
  MessageCircleIcon,
} from "../../components/Icons";

const STATUT_INFO = {
  en_attente: { label: "En attente de validation au guichet", variant: "warning" },
  confirmee: { label: "Confirmée", variant: "default" },
  convertie: { label: "Billet émis", variant: "success" },
  annulee: { label: "Annulée", variant: "destructive" },
  expiree: { label: "Expirée", variant: "secondary" },
};

const nouveauForm = () => ({
  date_voyage: aujourdhui(),
  gare_depart_id: "",
  gare_arrivee_id: "",
  tarif_id: "",
  billet: "FIXE",
  nombre_places: 1,
  nom_client: "",
  telephone: "",
  numero_cin: "",
  mode_paiement: "",
  acompte: "",
  reference_paiement: "",
  notes: "",
});

export default function Reserver() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const ongletInitial = searchParams.get("onglet") === "suivi" ? "suivi" : "nouvelle";
  const [onglet, setOnglet] = useState(ongletInitial);
  const [infos, setInfos] = useState({ gares: [], zones: [], tarifs: [], defauts: {} });
  const [form, setForm] = useState(nouveauForm);
  const [dispo, setDispo] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [creee, setCreee] = useState(null);
  const [bon, setBon] = useState(null);

  // Suivi
  const [suiviRef, setSuiviRef] = useState("");
  const [suiviTel, setSuiviTel] = useState("");
  const [suiviRes, setSuiviRes] = useState(null);
  const [suiviErr, setSuiviErr] = useState("");
  const [suiviBusy, setSuiviBusy] = useState(false);

  useEffect(() => {
    const param = searchParams.get("onglet");
    if (param === "suivi") setOnglet("suivi");
    else if (param === "nouvelle") setOnglet("nouvelle");
  }, [searchParams]);

  useEffect(() => {
    api.get("/public/reservations/infos")
      .then((r) => setInfos(r.data))
      .catch((err) => setErreur(messageErreur(err, "Impossible de charger les informations de trajet.")));
  }, []);

  const memeId = (a, b) => String(a) === String(b);
  const gareDepart = infos.gares.find((g) => memeId(g.id, form.gare_depart_id));
  const gareArrivee = infos.gares.find((g) => memeId(g.id, form.gare_arrivee_id));
  const zone = zoneDuTrajet(gareDepart, gareArrivee, infos.zones);
  const tarifsDispo = tarifsPourZone(infos.tarifs, zone?.id, null);
  const tarif = tarifsDispo.find((t) => memeId(t.id, form.tarif_id)) || memeCategorie(infos.tarifs, tarifsDispo, form.tarif_id);
  const prixUnit = prixUnitaire(tarif, zone, infos.defauts);
  const montantTotal = prixUnit > 0 ? prixUnit * (Number(form.nombre_places) || 0) : null;

  const { dixPourCent, minStrict } = calculSeuilsAvance(montantTotal);
  const avanceSaisie = form.acompte === "" ? NaN : Number(form.acompte);
  const avanceValide = montantTotal !== null && estAvanceSuperieure10PourCent(avanceSaisie, montantTotal);
  const resteAPayer = montantTotal !== null
    ? Math.max(0, montantTotal - (Number.isFinite(avanceSaisie) && avanceSaisie > 0 ? Math.min(avanceSaisie, montantTotal) : 0))
    : null;
  const pctAvance = montantTotal && Number.isFinite(avanceSaisie) && avanceSaisie > 0
    ? Math.round((avanceSaisie / montantTotal) * 100)
    : 0;

  useEffect(() => {
    if (!form.date_voyage) { setDispo(null); return; }
    const q = new URLSearchParams({ date: form.date_voyage });
    if (tarif?.id) q.set("tarif_id", tarif.id);
    api.get("/public/reservations/disponibilite?" + q.toString())
      .then((r) => setDispo(r.data))
      .catch(() => setDispo(null));
  }, [form.date_voyage, tarif?.id]);

  const changerOnglet = (next) => {
    setOnglet(next);
    if (next === "nouvelle") setCreee(null);
    setSearchParams(next === "suivi" ? { onglet: "suivi" } : {}, { replace: true });
  };

  const appliquerPourcentage = (pct) => {
    if (!montantTotal) return;
    const montant = pct === 100
      ? montantTotal
      : Math.min(montantTotal, Math.max(minStrict, Math.round((montantTotal * pct) / 100)));
    setForm((f) => ({ ...f, acompte: String(montant) }));
  };

  const copierNumero = async (numero, label) => {
    if (!numero) return;
    try {
      await navigator.clipboard.writeText(numero);
      toast?.succes(`Numéro ${label} copié : ${numero}`);
    } catch {
      toast?.info(`Numéro ${label} à composer : ${numero}`);
    }
  };

  const modeActif = infosModeMobileMoney(form.mode_paiement);
  const numeroActif = numeroPourOperateur(form.mode_paiement, infos.paiement_numeros);
  const placesRestantesApres = dispo && !["annule", "complet", "parti"].includes(dispo.statut_depart)
    ? Math.max(0, Number(dispo.restantes_classe) - (Number(form.nombre_places) || 0))
    : null;
  const departBloque = Boolean(dispo && ["annule", "complet", "parti"].includes(dispo.statut_depart));
  const placesInsuffisantes = Boolean(dispo && dispo.restantes_classe < (Number(form.nombre_places) || 1));

  const submit = async (e) => {
    e.preventDefault();
    if (envoi) return;
    setErreur("");

    const fail = (msg) => {
      setErreur(msg);
      toast?.erreur(msg);
    };

    if (memeId(form.gare_depart_id, form.gare_arrivee_id)) {
      fail("La gare de départ et la gare d'arrivée doivent être différentes.");
      return;
    }
    if (montantTotal === null) {
      fail("Veuillez sélectionner un trajet et une catégorie valides.");
      return;
    }
    if (!MODES_MOBILE_MONEY.some((m) => m.id === form.mode_paiement)) {
      fail("Veuillez choisir votre type de paiement Mobile Money (MVola, Orange Money ou Airtel Money).");
      return;
    }
    if (!Number.isFinite(avanceSaisie) || avanceSaisie * 10 <= montantTotal) {
      fail(`Le montant d'avance doit être strictement supérieur à 10% du total (plus de ${formatNombre(dixPourCent)} Ar).`);
      return;
    }
    if (avanceSaisie > montantTotal) {
      fail("Le montant d'avance ne peut pas dépasser le montant total.");
      return;
    }
    const refTx = form.reference_paiement.trim();
    if (refTx.length < 4) {
      fail("Veuillez saisir la référence de transaction Mobile Money (au moins 4 caractères).");
      return;
    }

    setEnvoi(true);
    try {
      const r = await api.post("/public/reservations", {
        ...form,
        tarif_id: tarif?.id || "",
        acompte: avanceSaisie,
        reference_paiement: refTx,
      });
      setCreee(r.data);
      setForm(nouveauForm());
      toast?.succes(`Demande ${r.data.reference} enregistrée avec succès.`, { titre: "Réservation envoyée" });
    } catch (err) {
      const msg = messageErreur(err, "Impossible d'enregistrer votre demande.");
      setErreur(msg);
      toast?.erreur(msg);
    } finally {
      setEnvoi(false);
    }
  };

  const rechercherSuivi = async (e) => {
    e.preventDefault();
    if (suiviBusy) return;
    setSuiviErr("");
    setSuiviRes(null);
    setSuiviBusy(true);
    try {
      const r = await api.get("/public/reservations/suivi/" + encodeURIComponent(suiviRef.trim()), {
        params: { telephone: suiviTel.trim() },
      });
      setSuiviRes(r.data);
    } catch (err) {
      setSuiviErr(messageErreur(err, "Réservation introuvable."));
    } finally {
      setSuiviBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8 space-y-6">
      {/* Bannière Glassmorphisme Architectural */}
      <section className="glass-bento-frame">
        <div className="halftone-dots-cobalt pointer-events-none absolute inset-0 opacity-25 dark:opacity-70" aria-hidden="true" />
        <div className="halftone-dots-copper pointer-events-none absolute inset-0 opacity-25 dark:opacity-65" aria-hidden="true" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-center space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">
              <TicketIcon size={14} />
              <span>Portail client FCE · Sans création de compte</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Réservation de billets en ligne
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground max-w-2xl">
              Réservez vos places à l'avance sur la ligne Fianarantsoa – Côte Est, réglez une avance
              supérieure à 10% via Mobile Money et présentez votre référence pour validation au guichet.
            </p>
          </div>
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-900/10 dark:border-white/[0.08] p-2.5">
            <div className="h-44 sm:h-52 overflow-hidden rounded-xl">
              <img
                src="/images/gare-train-quai.jpg"
                alt="Train FCE prêt au départ à la Gare FCE Fianarantsoa"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Formulaire verre fumé architectural */}
      <Card className="p-4 sm:p-7">
        <Tabs value={onglet} onValueChange={changerOnglet}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-6">
            <TabsList>
              <TabsTrigger value="nouvelle">
                <PlusIcon size={15} /> Nouvelle réservation
              </TabsTrigger>
              <TabsTrigger value="suivi">
                <SearchIcon size={15} /> Suivre ma réservation
              </TabsTrigger>
            </TabsList>

            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("fce:open-chat", {
                    detail: { telephone: form.telephone || suiviTel || "" },
                  })
                )
              }
            >
              <MessageCircleIcon size={15} /> Réclamation / Contacter le caissier
            </Button>
          </div>

          <TabsContent value="nouvelle" className="mt-0">
            {creee ? (
              <Card className="border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]">
                <CardContent className="p-4 sm:p-6 space-y-4">
                  <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircleIcon size={20} /> Demande de réservation enregistrée
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Conservez précieusement votre référence pour le suivi et la vérification de votre paiement Mobile Money au guichet :
                  </p>
                  <div className="text-2xl font-bold tracking-tight text-violet-600 dark:text-violet-300 tabular-nums">
                    {creee.reference}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 text-sm md:grid-cols-2">
                    <div><strong>Client :</strong> {creee.nom_client} ({creee.telephone})</div>
                    <div><strong>Trajet :</strong> {creee.gare_depart_nom} → {creee.gare_arrivee_nom}</div>
                    <div><strong>Date de voyage :</strong> {formatDateFR(creee.date_voyage)} à {creee.heure_depart?.slice(0, 5)}</div>
                    <div><strong>Catégorie / Places :</strong> {creee.tarif_categorie} × {creee.nombre_places}</div>
                    <div>
                      <strong>Paiement Mobile Money :</strong> {libelleModePaiement(creee.mode_paiement)} · Réf.{" "}
                      <span className="font-mono font-bold text-violet-600 dark:text-violet-300">{creee.reference_paiement}</span>
                    </div>
                    <div className="tabular-nums">
                      <strong>Total :</strong> {formatNombre(creee.montant_total)} Ar ·{" "}
                      <strong>Avance déclarée :</strong> {formatNombre(creee.acompte)} Ar ·{" "}
                      <strong>Reste au guichet :</strong>{" "}
                      {formatNombre(Math.max(0, Number(creee.montant_total) - Number(creee.acompte)))} Ar
                    </div>
                    <div><strong>Statut :</strong> En attente de validation du paiement par le caissier</div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <Button type="button" onClick={() => setBon(creee)}>
                      <PrintIcon size={15} /> Imprimer le bon de réservation
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSuiviRef(creee.reference);
                        setSuiviTel(creee.telephone);
                        setSuiviRes(creee);
                        changerOnglet("suivi");
                      }}
                    >
                      <EyeIcon size={15} /> Voir le suivi
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setCreee(null)}>
                      <PlusIcon size={15} /> Faire une autre demande
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                {erreur && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-300">
                    <AlertIcon size={16} />
                    <span>{erreur}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <Label><CalendarIcon size={13} /> Date de voyage *</Label>
                    <Input
                      type="date"
                      min={aujourdhui()}
                      value={form.date_voyage}
                      onChange={(e) => setForm({ ...form, date_voyage: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label><MapPinIcon size={13} /> Gare de départ *</Label>
                    <Select
                      value={form.gare_depart_id}
                      onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })}
                      required
                    >
                      <option value="">-- Choisir --</option>
                      {infos.gares.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>
                          {g.nom} ({g.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label><MapPinIcon size={13} /> Gare d'arrivée *</Label>
                    <Select
                      value={form.gare_arrivee_id}
                      onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })}
                      required
                    >
                      <option value="">-- Choisir --</option>
                      {infos.gares.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>
                          {g.nom} ({g.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <Label>Catégorie *</Label>
                    <Select
                      value={tarif?.id ?? ""}
                      onChange={(e) => setForm({ ...form, tarif_id: e.target.value })}
                      required
                    >
                      <option value="">-- Choisir --</option>
                      {tarifsDispo.map((t) => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label>Type de billet</Label>
                    <Select value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      <option value="FIXE">FIXE</option>
                      <option value="PPS">PPS</option>
                    </Select>
                  </div>
                  <div>
                    <Label>Nombre de places *</Label>
                    <Input
                      type="number"
                      min="1"
                      max={dispo ? Math.max(1, dispo.restantes_classe) : 50}
                      step="1"
                      value={form.nombre_places}
                      onChange={(e) => setForm({ ...form, nombre_places: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Places disponibles restantes</Label>
                    <Input
                      type="text"
                      readOnly
                      aria-label="Places disponibles restantes"
                      value={
                        !form.date_voyage
                          ? "-"
                          : dispo
                            ? departBloque
                              ? `Indisponible (${dispo.statut_depart})`
                              : `${dispo.restantes_classe} / ${dispo.capacite_classe} place(s)`
                            : "Chargement..."
                      }
                      className={cn(
                        "font-bold tabular-nums",
                        departBloque || placesInsuffisantes
                          ? "text-red-600 dark:text-red-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                    />
                  </div>
                </div>

                {dispo && (
                  <div
                    className={cn(
                      "text-xs font-medium",
                      placesInsuffisantes || departBloque ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                    )}
                  >
                    {departBloque
                      ? `Départ du ${formatDateFR(form.date_voyage)} indisponible (statut : ${dispo.statut_depart}).`
                      : placesInsuffisantes
                        ? `Capacité insuffisante : seulement ${dispo.restantes_classe} place(s) disponible(s) pour cette classe.`
                        : `Places disponibles le ${formatDateFR(form.date_voyage)} pour cette classe : ${dispo.restantes_classe} / ${dispo.capacite_classe}${placesRestantesApres !== null ? ` · Après votre demande : ${placesRestantesApres} restante(s)` : ""}`}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <Label>Nom complet *</Label>
                    <Input
                      value={form.nom_client}
                      onChange={(e) => setForm({ ...form, nom_client: e.target.value })}
                      placeholder="Nom et prénom"
                      required
                    />
                  </div>
                  <div>
                    <Label>Téléphone *</Label>
                    <Input
                      type="tel"
                      value={form.telephone}
                      onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                      placeholder="Ex: 034 00 000 00"
                      required
                    />
                  </div>
                  <div>
                    <Label>N° CIN / Passeport (optionnel)</Label>
                    <Input
                      value={form.numero_cin}
                      onChange={(e) => setForm({ ...form, numero_cin: e.target.value })}
                      placeholder="Pièce d'identité"
                    />
                  </div>
                </div>

                <div>
                  <Label>Remarque (optionnel)</Label>
                  <Input
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Précision utile pour le guichet..."
                  />
                </div>

                {/* Panneau Mobile Money verre fumé hairline */}
                <div className="rounded-2xl border border-slate-900/10 dark:border-white/[0.09] bg-white/60 dark:bg-white/[0.025] backdrop-blur-xl p-3.5 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
                      <SmartphoneIcon size={17} className="text-violet-500 dark:text-violet-400" />
                      <span>Paiement de l'avance (Mobile Money)</span>
                    </div>
                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-300 tabular-nums">
                      Avance minimale requise : &gt; 10%
                      {montantTotal !== null ? ` (plus de ${formatNombre(dixPourCent)} Ar)` : ""}
                    </span>
                  </div>

                  <div>
                    <Label>Type de paiement Mobile Money *</Label>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3" role="group" aria-label="Type de paiement Mobile Money">
                      {MODES_MOBILE_MONEY.map((m) => {
                        const actif = form.mode_paiement === m.id;
                        const num = numeroPourOperateur(m.id, infos.paiement_numeros);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={actif}
                            onClick={() => setForm({ ...form, mode_paiement: m.id })}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer backdrop-blur-md",
                              actif
                                ? "border-violet-500/70 bg-violet-500/14 shadow-[0_0_20px_rgba(124,58,237,0.22)]"
                                : "border-slate-900/10 dark:border-white/[0.09] bg-white/65 dark:bg-white/[0.03] hover:border-violet-400/45"
                            )}
                          >
                            <span className="flex items-start gap-2.5 min-w-0">
                              <span
                                className="mt-1 h-3 w-3 rounded-full shrink-0"
                                style={{ background: m.couleur }}
                              />
                              <span className="flex flex-col min-w-0">
                                <span className="text-sm font-bold text-foreground">{m.label}</span>
                                <span className="text-[11px] text-muted-foreground">
                                  Code {m.ussdMenu} · {m.prefixes}
                                </span>
                                {num && (
                                  <span className="mt-0.5 text-xs font-semibold text-violet-600 dark:text-violet-300 tabular-nums">
                                    N° FCE : {num}
                                  </span>
                                )}
                              </span>
                            </span>
                            {actif && (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#8b2cf5] to-[#4f46e5] text-white">
                                <CheckIcon size={14} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {modeActif ? (
                    <div className="rounded-xl border border-slate-900/10 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.03] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                          <InfoIcon size={15} className="text-violet-500 dark:text-violet-400" />
                          <span>Instructions de transfert {modeActif.label} ({modeActif.operateur})</span>
                        </span>
                        <div className="flex flex-wrap gap-2 text-xs font-mono text-muted-foreground">
                          <span>Menu : {modeActif.ussdMenu}</span>
                          {modeActif.ussdRaccourci !== modeActif.ussdMenu && (
                            <span>· Raccourci : {modeActif.ussdRaccourci}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <PhoneIcon size={14} className="text-violet-500 dark:text-violet-400" />
                        <span className="text-muted-foreground">Numéro {modeActif.label} FCE à créditer :</span>
                        <span className="font-mono font-extrabold text-foreground">
                          {numeroActif || "Non configuré"}
                        </span>
                        {numeroActif && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => copierNumero(numeroActif, modeActif.label)}
                          >
                            <CopyIcon size={12} /> Copier
                          </Button>
                        )}
                      </div>
                      <ol className="list-decimal pl-5 space-y-1 text-xs text-muted-foreground">
                        {modeActif.etapes(
                          numeroActif || "numéro FCE configuré",
                          avanceValide
                            ? `${formatNombre(avanceSaisie)} Ar`
                            : montantTotal !== null
                              ? `supérieur à ${formatNombre(dixPourCent)} Ar (> 10%)`
                              : "supérieur à 10% du total"
                        ).map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      Sélectionnez MVola, Orange Money ou Airtel Money ci-dessus pour afficher le numéro destinataire FCE et les étapes USSD du transfert.
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label><WalletIcon size={13} /> Montant d'avance payé (Ar) *</Label>
                      <Input
                        type="number"
                        min={montantTotal ? minStrict : 1}
                        max={montantTotal || undefined}
                        step="1"
                        value={form.acompte}
                        onChange={(e) => setForm({ ...form, acompte: e.target.value })}
                        placeholder={montantTotal ? `Plus de ${formatNombre(dixPourCent)} Ar` : "Choisissez d'abord le trajet"}
                        required
                      />
                      {montantTotal !== null && (
                        <>
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => appliquerPourcentage(20)}>20%</Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => appliquerPourcentage(50)}>50%</Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => appliquerPourcentage(100)}>100% (Total)</Button>
                          </div>
                          {form.acompte !== "" && !avanceValide ? (
                            <div className="text-xs font-medium text-red-600 dark:text-red-400">
                              {avanceSaisie > montantTotal
                                ? `L'avance ne peut pas dépasser le montant total (${formatNombre(montantTotal)} Ar).`
                                : `L'avance doit être strictement supérieure à 10% (${formatNombre(dixPourCent)} Ar).`}
                            </div>
                          ) : form.acompte !== "" && avanceValide ? (
                            <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                              Avance de {pctAvance}% valide · Reste à payer au guichet : <strong>{formatNombre(resteAPayer)} Ar</strong>
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground tabular-nums">
                              Total : {formatNombre(montantTotal)} Ar · Minimum strict (&gt; 10%) : plus de {formatNombre(dixPourCent)} Ar.
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label><TicketIcon size={13} /> Référence de transaction Mobile Money *</Label>
                      <Input
                        value={form.reference_paiement}
                        onChange={(e) => setForm({ ...form, reference_paiement: e.target.value })}
                        placeholder={
                          form.mode_paiement === "orange_money"
                            ? "Ex: OM-241205-839201"
                            : form.mode_paiement === "airtel_money"
                              ? "Ex: AM-241205-839201"
                              : "Ex: MV-241205-839201"
                        }
                        minLength={4}
                        maxLength={80}
                        required
                      />
                      <div className="text-xs text-muted-foreground">
                        Indiquez l'identifiant reçu par SMS après votre transfert. Il sera vérifié par le caissier pour valider la réservation.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="text-sm text-muted-foreground tabular-nums">
                    {tarif && montantTotal !== null && (
                      <span>
                        {zone ? `Zone ${zone.numero} · ` : ""}{tarif.categorie} : {formatNombre(prixUnit)} Ar × {Number(form.nombre_places) || 0} = <strong className="text-foreground">{formatNombre(montantTotal)} Ar</strong>
                        {avanceValide ? ` · Avance : ${formatNombre(avanceSaisie)} Ar · Reste au guichet : ${formatNombre(resteAPayer)} Ar` : ""}
                      </span>
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={envoi || montantTotal === null || (dispo && (dispo.restantes_classe < (Number(form.nombre_places) || 1) || ["annule", "complet", "parti"].includes(dispo.statut_depart)))}
                  >
                    <SendIcon size={15} /> {envoi ? "Envoi..." : "Envoyer ma demande"}
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>

          <TabsContent value="suivi" className="mt-0 space-y-5">
            <form onSubmit={rechercherSuivi}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                <div>
                  <Label>Code de référence *</Label>
                  <Input
                    value={suiviRef}
                    onChange={(e) => setSuiviRef(e.target.value)}
                    placeholder="RES-..."
                    required
                  />
                </div>
                <div>
                  <Label>Téléphone *</Label>
                  <Input
                    type="tel"
                    value={suiviTel}
                    onChange={(e) => setSuiviTel(e.target.value)}
                    placeholder="Téléphone utilisé"
                    required
                  />
                </div>
                <div>
                  <Button type="submit" disabled={suiviBusy} className="w-full">
                    <SearchIcon size={15} /> {suiviBusy ? "Recherche..." : "Vérifier le statut"}
                  </Button>
                </div>
              </div>
            </form>

            {suiviErr && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-300">
                <AlertIcon size={16} />
                <span>{suiviErr}</span>
              </div>
            )}

            {suiviRes && (
              <Card className="bg-white/55 dark:bg-white/[0.03] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="inline-flex items-center gap-2 text-base font-bold text-foreground">
                    <TicketIcon size={16} className="text-violet-500 dark:text-violet-400" /> {suiviRes.reference}
                  </strong>
                  <Badge variant={STATUT_INFO[suiviRes.statut]?.variant || "secondary"}>
                    {STATUT_INFO[suiviRes.statut]?.label || suiviRes.statut}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 gap-2.5 text-sm md:grid-cols-2 tabular-nums">
                  <div><strong>Client :</strong> {suiviRes.nom_client} ({suiviRes.telephone})</div>
                  <div><strong>Trajet :</strong> {suiviRes.gare_depart_nom} → {suiviRes.gare_arrivee_nom}</div>
                  <div><strong>Date de voyage :</strong> {formatDateFR(suiviRes.date_voyage)} à {suiviRes.heure_depart?.slice(0, 5)}</div>
                  <div><strong>Catégorie / Places :</strong> {suiviRes.tarif_categorie} × {suiviRes.nombre_places}</div>
                  <div><strong>Montant total :</strong> {formatNombre(suiviRes.montant_total)} Ar</div>
                  <div><strong>Avance versée :</strong> {formatNombre(suiviRes.acompte)} Ar · <strong>Reste :</strong> {formatNombre(Math.max(0, Number(suiviRes.montant_total) - Number(suiviRes.acompte)))} Ar</div>
                  <div>
                    <strong>Paiement :</strong> {libelleModePaiement(suiviRes.mode_paiement)}
                    {suiviRes.reference_paiement ? (
                      <> · Réf. <span className="font-mono font-bold text-violet-600 dark:text-violet-300">{suiviRes.reference_paiement}</span></>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <strong>Validation caissier :</strong>
                    {suiviRes.paiement_verifie ? (
                      <Badge variant="success">
                        <CheckCircleIcon size={12} /> Transaction validée
                      </Badge>
                    ) : (
                      <Badge variant="warning">En attente de vérification</Badge>
                    )}
                  </div>
                </div>
                <div>
                  <Button type="button" size="sm" onClick={() => setBon(suiviRes)}>
                    <PrintIcon size={14} /> Imprimer le bon
                  </Button>
                </div>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </Card>

      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
    </div>
  );
}
