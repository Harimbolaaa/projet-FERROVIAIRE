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
  en_attente: { label: "En attente de validation au guichet", cls: "en_attente" },
  confirmee: { label: "Confirmée", cls: "confirmee" },
  convertie: { label: "Billet émis", cls: "convertie" },
  annulee: { label: "Annulée", cls: "annulee" },
  expiree: { label: "Expirée", cls: "expiree" },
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
    <div className="pub-container pub-reserver-wrap">
      <div className="pub-reserver-banner">
        <div className="pub-reserver-banner-copy">
          <div className="pub-eyebrow" style={{ marginBottom: 8 }}>
            <TicketIcon size={15} />
            <span>Portail client FCE · Sans création de compte</span>
          </div>
          <h1>Réservation de billets en ligne</h1>
          <p>
            Réservez vos places à l'avance sur la ligne Fianarantsoa – Côte Est, réglez une avance
            supérieure à 10% via Mobile Money et présentez votre référence pour validation au guichet.
          </p>
        </div>
        <div className="pub-reserver-banner-photo">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-12-06_at_08.10.28_c07caeaf.jpeg"
            alt="Train FCE BB 247 prêt au départ à la Gare FCE Fianarantsoa"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      <div className="card" style={{ borderRadius: 16, padding: 24, marginBottom: 0 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={onglet === "nouvelle" ? "btn" : "btn secondary"}
              onClick={() => changerOnglet("nouvelle")}
            >
              <PlusIcon size={15} /> Nouvelle réservation
            </button>
            <button
              type="button"
              className={onglet === "suivi" ? "btn" : "btn secondary"}
              onClick={() => changerOnglet("suivi")}
            >
              <SearchIcon size={15} /> Suivre ma réservation
            </button>
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("fce:open-chat", {
                  detail: { telephone: form.telephone || suiviTel || "" },
                })
              )
            }
          >
            <MessageCircleIcon size={15} /> Réclamation / Contacter le caissier
          </button>
        </div>

        {onglet === "nouvelle" && (
          <>
            {creee ? (
              <div className="card" style={{ borderColor: "var(--success)", background: "var(--bg)", marginBottom: 0 }}>
                <h3 style={{ color: "var(--success)" }}><CheckCircleIcon size={19} /> Demande de réservation enregistrée</h3>
                <p className="hint" style={{ marginTop: 0 }}>
                  Conservez précieusement votre référence pour le suivi et la vérification de votre paiement Mobile Money au guichet :
                </p>
                <div style={{ fontSize: 22, fontWeight: 800, color: "var(--primary)", marginBottom: 12 }}>
                  {creee.reference}
                </div>
                <div className="grid grid-2" style={{ marginBottom: 14, fontSize: 13 }}>
                  <div><strong>Client :</strong> {creee.nom_client} ({creee.telephone})</div>
                  <div><strong>Trajet :</strong> {creee.gare_depart_nom} → {creee.gare_arrivee_nom}</div>
                  <div><strong>Date de voyage :</strong> {formatDateFR(creee.date_voyage)} à {creee.heure_depart?.slice(0, 5)}</div>
                  <div><strong>Catégorie / Places :</strong> {creee.tarif_categorie} × {creee.nombre_places}</div>
                  <div>
                    <strong>Paiement Mobile Money :</strong> {libelleModePaiement(creee.mode_paiement)} · Réf.{" "}
                    <span className="pay-ref-code">{creee.reference_paiement}</span>
                  </div>
                  <div>
                    <strong>Total :</strong> {formatNombre(creee.montant_total)} Ar ·{" "}
                    <strong>Avance déclarée :</strong> {formatNombre(creee.acompte)} Ar ·{" "}
                    <strong>Reste au guichet :</strong>{" "}
                    {formatNombre(Math.max(0, Number(creee.montant_total) - Number(creee.acompte)))} Ar
                  </div>
                  <div><strong>Statut :</strong> En attente de validation du paiement par le caissier</div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn" onClick={() => setBon(creee)}><PrintIcon size={15} /> Imprimer le bon de réservation</button>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => {
                      setSuiviRef(creee.reference);
                      setSuiviTel(creee.telephone);
                      setSuiviRes(creee);
                      changerOnglet("suivi");
                    }}
                  >
                    <EyeIcon size={15} /> Voir le suivi
                  </button>
                  <button type="button" className="btn secondary" onClick={() => setCreee(null)}><PlusIcon size={15} /> Faire une autre demande</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit}>
                {erreur && <div className="login-error"><AlertIcon size={16} /><span>{erreur}</span></div>}
                <div className="grid grid-3">
                  <div className="form-row">
                    <label><CalendarIcon size={13} /> Date de voyage *</label>
                    <input type="date" min={aujourdhui()} value={form.date_voyage} onChange={(e) => setForm({ ...form, date_voyage: e.target.value })} required />
                  </div>
                  <div className="form-row">
                    <label><MapPinIcon size={13} /> Gare de départ *</label>
                    <select value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                      <option value="">-- Choisir --</option>
                      {infos.gares.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-row">
                    <label><MapPinIcon size={13} /> Gare d'arrivée *</label>
                    <select value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                      <option value="">-- Choisir --</option>
                      {infos.gares.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-4">
                  <div className="form-row">
                    <label>Catégorie *</label>
                    <select value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                      <option value="">-- Choisir --</option>
                      {tarifsDispo.map((t) => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </select>
                  </div>
                  <div className="form-row">
                    <label>Type de billet</label>
                    <select value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      <option value="FIXE">FIXE</option>
                      <option value="PPS">PPS</option>
                    </select>
                  </div>
                  <div className="form-row">
                    <label>Nombre de places *</label>
                    <input type="number" min="1" max={dispo ? Math.max(1, dispo.restantes_classe) : 50} step="1" value={form.nombre_places} onChange={(e) => setForm({ ...form, nombre_places: e.target.value })} required />
                  </div>
                  <div className="form-row">
                    <label>Places disponibles restantes</label>
                    <input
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
                      style={{
                        fontWeight: 700,
                        color: departBloque || placesInsuffisantes ? "var(--danger)" : "var(--success)",
                      }}
                    />
                  </div>
                </div>

                {dispo && (
                  <div className={placesInsuffisantes || departBloque ? "hint warning" : "hint"} style={{ marginBottom: 12 }}>
                    {departBloque
                      ? `Départ du ${formatDateFR(form.date_voyage)} indisponible (statut : ${dispo.statut_depart}).`
                      : placesInsuffisantes
                        ? `Capacité insuffisante : seulement ${dispo.restantes_classe} place(s) disponible(s) pour cette classe.`
                        : `Places disponibles le ${formatDateFR(form.date_voyage)} pour cette classe : ${dispo.restantes_classe} / ${dispo.capacite_classe}${placesRestantesApres !== null ? ` · Après votre demande : ${placesRestantesApres} restante(s)` : ""}`}
                  </div>
                )}

                <div className="grid grid-3">
                  <div className="form-row">
                    <label>Nom complet *</label>
                    <input value={form.nom_client} onChange={(e) => setForm({ ...form, nom_client: e.target.value })} placeholder="Nom et prénom" required />
                  </div>
                  <div className="form-row">
                    <label>Téléphone *</label>
                    <input type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} placeholder="Ex: 034 00 000 00" required />
                  </div>
                  <div className="form-row">
                    <label>N° CIN / Passeport (optionnel)</label>
                    <input value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} placeholder="Pièce d'identité" />
                  </div>
                </div>

                <div className="form-row">
                  <label>Remarque (optionnel)</label>
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Précision utile pour le guichet..." />
                </div>

                <div className="pay-panel">
                  <div className="pay-panel-head">
                    <div className="pay-panel-title">
                      <SmartphoneIcon size={17} />
                      <span>Paiement de l'avance (Mobile Money)</span>
                    </div>
                    <span className="pay-panel-rule">
                      Avance minimale requise : &gt; 10%
                      {montantTotal !== null ? ` (plus de ${formatNombre(dixPourCent)} Ar)` : ""}
                    </span>
                  </div>

                  <div className="form-row">
                    <label>Type de paiement Mobile Money *</label>
                    <div className="pay-methods-grid" role="group" aria-label="Type de paiement Mobile Money">
                      {MODES_MOBILE_MONEY.map((m) => {
                        const actif = form.mode_paiement === m.id;
                        const num = numeroPourOperateur(m.id, infos.paiement_numeros);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            className={"pay-method-btn" + (actif ? " active" : "")}
                            aria-pressed={actif}
                            onClick={() => setForm({ ...form, mode_paiement: m.id })}
                          >
                            <span className="pay-method-left">
                              <span className="pay-method-dot" style={{ background: m.couleur }} />
                              <span>
                                <span className="pay-method-name">{m.label}</span>
                                <span className="pay-method-sub">Code {m.ussdMenu} · {m.prefixes}</span>
                                {num && <span className="pay-method-phone">N° FCE : {num}</span>}
                              </span>
                            </span>
                            {actif && <span className="pay-method-check"><CheckIcon size={16} /></span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {modeActif ? (
                    <div className="pay-guide-box" style={{ borderLeftColor: modeActif.couleur }}>
                      <div className="pay-guide-head">
                        <span className="pay-guide-title">
                          <InfoIcon size={15} />
                          <span>Instructions de transfert {modeActif.label} ({modeActif.operateur})</span>
                        </span>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <span className="pay-ussd-chip">Menu : {modeActif.ussdMenu}</span>
                          {modeActif.ussdRaccourci !== modeActif.ussdMenu && (
                            <span className="pay-ussd-chip">Raccourci : {modeActif.ussdRaccourci}</span>
                          )}
                        </div>
                      </div>
                      <div className="pay-guide-number-row">
                        <PhoneIcon size={14} />
                        <span>Numéro {modeActif.label} FCE à créditer :</span>
                        <span className="pay-guide-number">{numeroActif || "Non configuré"}</span>
                        {numeroActif && (
                          <button
                            type="button"
                            className="btn sm secondary"
                            onClick={() => copierNumero(numeroActif, modeActif.label)}
                          >
                            <CopyIcon size={12} /> Copier
                          </button>
                        )}
                      </div>
                      <ol className="pay-guide-steps">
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
                    <div className="hint" style={{ marginBottom: 14 }}>
                      Sélectionnez MVola, Orange Money ou Airtel Money ci-dessus pour afficher le numéro destinataire FCE et les étapes USSD du transfert.
                    </div>
                  )}

                  <div className="grid grid-2">
                    <div className="form-row" style={{ marginBottom: 0 }}>
                      <label><WalletIcon size={13} /> Montant d'avance payé (Ar) *</label>
                      <input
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
                          <div className="pay-preset-row">
                            <button type="button" className="pay-preset-btn" onClick={() => appliquerPourcentage(20)}>20%</button>
                            <button type="button" className="pay-preset-btn" onClick={() => appliquerPourcentage(50)}>50%</button>
                            <button type="button" className="pay-preset-btn" onClick={() => appliquerPourcentage(100)}>100% (Total)</button>
                          </div>
                          {form.acompte !== "" && !avanceValide ? (
                            <div className="hint warning" style={{ marginTop: 6 }}>
                              {avanceSaisie > montantTotal
                                ? `L'avance ne peut pas dépasser le montant total (${formatNombre(montantTotal)} Ar).`
                                : `L'avance doit être strictement supérieure à 10% (${formatNombre(dixPourCent)} Ar).`}
                            </div>
                          ) : form.acompte !== "" && avanceValide ? (
                            <div className="hint" style={{ marginTop: 6, color: "var(--success)" }}>
                              Avance de {pctAvance}% valide · Reste à payer au guichet : <strong>{formatNombre(resteAPayer)} Ar</strong>
                            </div>
                          ) : (
                            <div className="hint" style={{ marginTop: 6 }}>
                              Total : {formatNombre(montantTotal)} Ar · Minimum strict (&gt; 10%) : plus de {formatNombre(dixPourCent)} Ar.
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="form-row" style={{ marginBottom: 0 }}>
                      <label><TicketIcon size={13} /> Référence de transaction Mobile Money *</label>
                      <input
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
                      <div className="hint" style={{ marginTop: 6 }}>
                        Indiquez l'identifiant reçu par SMS après votre transfert. Il sera vérifié par le caissier pour valider la réservation.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="form-actions">
                  <div className="form-hints">
                    {tarif && montantTotal !== null && (
                      <div className="hint">
                        {zone ? `Zone ${zone.numero} · ` : ""}{tarif.categorie} : {formatNombre(prixUnit)} Ar × {Number(form.nombre_places) || 0} = <strong>{formatNombre(montantTotal)} Ar</strong>
                        {avanceValide ? ` · Avance : ${formatNombre(avanceSaisie)} Ar · Reste au guichet : ${formatNombre(resteAPayer)} Ar` : ""}
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="btn"
                    disabled={envoi || montantTotal === null || (dispo && (dispo.restantes_classe < (Number(form.nombre_places) || 1) || ["annule", "complet", "parti"].includes(dispo.statut_depart)))}
                  >
                    <SendIcon size={15} /> {envoi ? "Envoi..." : "Envoyer ma demande"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {onglet === "suivi" && (
          <div>
            <form onSubmit={rechercherSuivi} style={{ marginBottom: 16 }}>
              <div className="grid grid-3" style={{ alignItems: "end" }}>
                <div className="form-row" style={{ marginBottom: 0 }}>
                  <label>Code de référence *</label>
                  <input value={suiviRef} onChange={(e) => setSuiviRef(e.target.value)} placeholder="RES-..." required />
                </div>
                <div className="form-row" style={{ marginBottom: 0 }}>
                  <label>Téléphone *</label>
                  <input type="tel" value={suiviTel} onChange={(e) => setSuiviTel(e.target.value)} placeholder="Téléphone utilisé" required />
                </div>
                <div>
                  <button type="submit" className="btn" disabled={suiviBusy} style={{ width: "100%" }}>
                    <SearchIcon size={15} /> {suiviBusy ? "Recherche..." : "Vérifier le statut"}
                  </button>
                </div>
              </div>
            </form>

            {suiviErr && <div className="login-error"><AlertIcon size={16} /><span>{suiviErr}</span></div>}

            {suiviRes && (
              <div className="card" style={{ background: "var(--bg)", marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                  <strong className="icon-inline" style={{ fontSize: 16 }}><TicketIcon size={16} /> {suiviRes.reference}</strong>
                  <span className={"statut " + (STATUT_INFO[suiviRes.statut]?.cls || "")}>
                    {STATUT_INFO[suiviRes.statut]?.label || suiviRes.statut}
                  </span>
                </div>
                <div className="grid grid-2" style={{ fontSize: 13 }}>
                  <div><strong>Client :</strong> {suiviRes.nom_client} ({suiviRes.telephone})</div>
                  <div><strong>Trajet :</strong> {suiviRes.gare_depart_nom} → {suiviRes.gare_arrivee_nom}</div>
                  <div><strong>Date de voyage :</strong> {formatDateFR(suiviRes.date_voyage)} à {suiviRes.heure_depart?.slice(0, 5)}</div>
                  <div><strong>Catégorie / Places :</strong> {suiviRes.tarif_categorie} × {suiviRes.nombre_places}</div>
                  <div><strong>Montant total :</strong> {formatNombre(suiviRes.montant_total)} Ar</div>
                  <div><strong>Avance versée :</strong> {formatNombre(suiviRes.acompte)} Ar · <strong>Reste :</strong> {formatNombre(Math.max(0, Number(suiviRes.montant_total) - Number(suiviRes.acompte)))} Ar</div>
                  <div>
                    <strong>Paiement :</strong> {libelleModePaiement(suiviRes.mode_paiement)}
                    {suiviRes.reference_paiement ? (
                      <> · Réf. <span className="pay-ref-code">{suiviRes.reference_paiement}</span></>
                    ) : null}
                  </div>
                  <div>
                    <strong>Validation caissier :</strong>{" "}
                    {suiviRes.paiement_verifie
                      ? <span className="pay-badge-ok"><CheckCircleIcon size={13} /> Transaction validée</span>
                      : <span className="pay-badge-wait">En attente de vérification</span>}
                  </div>
                </div>
                <div style={{ marginTop: 12 }}>
                  <button type="button" className="btn sm" onClick={() => setBon(suiviRes)}><PrintIcon size={14} /> Imprimer le bon</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
    </div>
  );
}
