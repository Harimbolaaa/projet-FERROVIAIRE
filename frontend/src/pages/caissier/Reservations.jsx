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
const STATUT_LABELS = {
  en_attente: "En attente",
  confirmee: "Confirmée",
  convertie: "Billet émis",
  annulee: "Annulée",
  expiree: "Expirée",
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

  const inputStyle = { minWidth: 80, padding: 6, fontSize: 13 };
  const selectStyle = { minWidth: 100, padding: 6, fontSize: 13 };

  return (
    <div>
      <div className="topbar">
        <h1><CalendarIcon size={22} /> Gestion des réservations clients</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn secondary sm" to={configPath}>
            <SettingsIcon size={14} /> Configurer Mobile Money & Places
          </Link>
          <button type="button" className="btn secondary sm" onClick={expirerEchues}>
            <RefreshIcon size={14} /> Expirer les échues
          </button>
        </div>
      </div>

      {configApi.data && (
        <div className="card" style={{ padding: "10px 16px", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, fontSize: 13 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <strong className="icon-inline"><SmartphoneIcon size={15} /> Paiement FCE actif :</strong>
              <span>MVola : <strong>{config.numero_mvola || "-"}</strong></span>
              <span>·</span>
              <span>Orange Money : <strong>{config.numero_orange_money || "-"}</strong></span>
              <span>·</span>
              <span>Airtel Money : <strong>{config.numero_airtel_money || "-"}</strong></span>
              <span>·</span>
              <span>Places défaut : <strong>{config.capacite_1ere_defaut || 32}</strong> (1ère) / <strong>{config.capacite_2eme_defaut || 80}</strong> (2ème)</span>
            </div>
            <Link to={configPath} className="btn sm secondary">
              <EditIcon size={13} /> Modifier
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="stat-head">
            <div>
              <div className="stat">{compteurs.en_attente || 0}</div>
              <div className="stat-label">En attente {compteurs.en_ligne ? `(${compteurs.en_ligne} en ligne)` : ""}</div>
            </div>
            <div className="stat-badge orange"><ClockIcon size={18} /></div>
          </div>
        </div>
        <div className="card">
          <div className="stat-head">
            <div>
              <div className="stat">{compteurs.confirmee || 0}</div>
              <div className="stat-label">Confirmées</div>
            </div>
            <div className="stat-badge success"><CheckCircleIcon size={18} /></div>
          </div>
        </div>
        <div className="card">
          <div className="stat-head">
            <div>
              <div className="stat">{formatNombre(liste.data?.totalPlaces)}</div>
              <div className="stat-label">Places (sélection)</div>
            </div>
            <div className="stat-badge"><UsersIcon size={18} /></div>
          </div>
        </div>
        <div className="card">
          <div className="stat-head">
            <div>
              <div className="stat">{formatNombre(liste.data?.totalReste)} Ar</div>
              <div className="stat-label">Reste à encaisser</div>
            </div>
            <div className="stat-badge purple"><WalletIcon size={18} /></div>
          </div>
        </div>
      </div>

      <div className="card" ref={formRef} style={editing ? { border: "2px solid var(--primary)" } : undefined}>
        <h3>{editing ? <><EditIcon size={17} /> Modifier la réservation</> : <><PlusIcon size={17} /> Nouvelle réservation guichet</>}</h3>
        <form onSubmit={submit}>
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Téléphone *</th>
                  <th>Nom client *</th>
                  <th>N° CIN</th>
                  <th>Date voyage *</th>
                  <th>Heure</th>
                  <th>Départ *</th>
                  <th>Arrivée *</th>
                  <th>Zone</th>
                  <th>Catégorie *</th>
                  <th>Billet</th>
                  <th>Places *</th>
                  <th>Places restantes</th>
                  <th>Mode paiement</th>
                  <th>Réf. Mobile Money</th>
                  <th>Acompte (Ar)</th>
                  <th>Reste</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><input style={inputStyle} type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherClient} placeholder="034..." required /></td>
                  <td><input style={inputStyle} value={form.nom_client} onChange={(e) => setForm({ ...form, nom_client: e.target.value })} placeholder="Nom complet" required /></td>
                  <td><input style={inputStyle} value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} placeholder="CIN" /></td>
                  <td><input style={inputStyle} type="date" value={form.date_voyage} onChange={(e) => setForm({ ...form, date_voyage: e.target.value })} required /></td>
                  <td><input style={inputStyle} type="time" value={form.heure_depart} onChange={(e) => setForm({ ...form, heure_depart: e.target.value })} /></td>
                  <td>
                    <select style={selectStyle} value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                    </select>
                  </td>
                  <td>
                    <select style={selectStyle} value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map((g) => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                    </select>
                  </td>
                  <td><span style={{ fontWeight: 600 }}>{zone ? "Zone " + zone.numero : "-"}</span></td>
                  <td>
                    <select style={selectStyle} value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                      <option value="">--</option>
                      {tarifsDispo.map((t) => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </select>
                  </td>
                  <td>
                    <select style={selectStyle} value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      {BILLETS.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </td>
                  <td><input style={{ ...inputStyle, minWidth: 55 }} type="number" min="1" step="1" value={form.nombre_places} onChange={(e) => setForm({ ...form, nombre_places: e.target.value })} required /></td>
                  <td>
                    <input
                      style={{
                        ...inputStyle,
                        minWidth: 95,
                        fontWeight: 700,
                        color: dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre_places) || 1))
                          ? "var(--danger)"
                          : "var(--success)",
                      }}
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
                  </td>
                  <td>
                    <select
                      style={selectStyle}
                      value={form.mode_paiement}
                      onChange={(e) => setForm({ ...form, mode_paiement: e.target.value })}
                    >
                      {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                  </td>
                  <td>
                    <input
                      style={{ ...inputStyle, minWidth: 110 }}
                      value={form.reference_paiement}
                      onChange={(e) => setForm({ ...form, reference_paiement: e.target.value })}
                      placeholder={estMobileMoney(form.mode_paiement) ? "Réf. transaction" : "Optionnel"}
                    />
                  </td>
                  <td><input style={{ ...inputStyle, minWidth: 80 }} type="number" min="0" step="1" value={form.acompte} onChange={(e) => setForm({ ...form, acompte: e.target.value })} /></td>
                  <td><input style={inputStyle} value={resteAPayer === null ? "" : formatNombre(resteAPayer)} readOnly placeholder="Auto" /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="form-row" style={{ marginTop: 10 }}>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes ou remarques (optionnel)..." />
          </div>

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
                <div className="hint">
                  Total : <strong>{formatNombre(montantTotal)} Ar</strong> ({formatNombre(prixUnit)} Ar × {Number(form.nombre_places) || 0}) · Acompte : {formatNombre(form.acompte)} Ar · Reste : <strong>{formatNombre(resteAPayer)} Ar</strong>
                </div>
              )}
            </div>
            <div style={{ whiteSpace: "nowrap", display: "flex", gap: 6 }}>
              {editing && <button className="btn secondary" type="button" onClick={reset}><XIcon size={15} /> Annuler</button>}
              <button className="btn" type="submit" disabled={envoi || montantTotal === null}>
                {editing ? <><SaveIcon size={15} /> Enregistrer</> : <><PlusIcon size={15} /> Créer réservation</>}
              </button>
            </div>
          </div>
        </form>
      </div>

      {confirmerModal && (
        <div className="card" style={{ border: "2px solid var(--success)" }}>
          <h3><SmartphoneIcon size={18} /> Valider le paiement & confirmer {confirmerModal.reference}</h3>
          <p className="hint" style={{ marginTop: 0 }}>
            Client : <strong>{confirmerModal.nom_client}</strong> · Montant total : <strong>{formatNombre(confirmerModal.montant_total)} Ar</strong>
          </p>
          <form onSubmit={validerConfirmation}>
            <div className="grid grid-3" style={{ alignItems: "end" }}>
              <div className="form-row">
                <label>Mode de paiement</label>
                <select
                  value={confirmerModal.mode_paiement}
                  onChange={(e) => setConfirmerModal({ ...confirmerModal, mode_paiement: e.target.value })}
                >
                  {MODES_PAIEMENT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              </div>
              <div className="form-row">
                <label>Avance reçue (Ar) — Max : {formatNombre(confirmerModal.montant_total)} Ar</label>
                <input
                  type="number"
                  min="0"
                  max={confirmerModal.montant_total}
                  step="1"
                  value={confirmerModal.acompte}
                  onChange={(e) => setConfirmerModal({ ...confirmerModal, acompte: e.target.value })}
                />
              </div>
              <div className="form-row">
                <label>Référence de transaction Mobile Money {estMobileMoney(confirmerModal.mode_paiement) ? "*" : ""}</label>
                <input
                  value={confirmerModal.reference_paiement}
                  onChange={(e) => setConfirmerModal({ ...confirmerModal, reference_paiement: e.target.value })}
                  placeholder="Ex: MV-241205-839201"
                  required={estMobileMoney(confirmerModal.mode_paiement)}
                />
              </div>
            </div>

            {estMobileMoney(confirmerModal.mode_paiement) && (
              <div className="form-row">
                {numeroPourOperateur(confirmerModal.mode_paiement, configNums) && (
                  <div className="hint" style={{ marginBottom: 8 }}>
                    Numéro {libelleModePaiement(confirmerModal.mode_paiement)} FCE destinataire :{" "}
                    <strong>{numeroPourOperateur(confirmerModal.mode_paiement, configNums)}</strong>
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

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="btn success"><CheckIcon size={15} /> Valider et confirmer</button>
              <button type="button" className="btn secondary" onClick={() => setConfirmerModal(null)}><XIcon size={15} /> Fermer</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3><FilterIcon size={17} /> Filtres</h3>
        <div className="grid grid-4">
          <div className="form-row"><label>Date de voyage</label><input type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} /></div>
          <div className="form-row">
            <label>Statut</label>
            <select value={filters.statut} onChange={(e) => changerFiltre({ statut: e.target.value })}>
              <option value="">Tous</option>
              {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-row">
            <label>Origine</label>
            <select value={filters.source} onChange={(e) => changerFiltre({ source: e.target.value })}>
              <option value="">Toutes</option>
              <option value="guichet">Guichet</option>
              <option value="en_ligne">Portail client (en ligne)</option>
            </select>
          </div>
          <div className="form-row">
            <label>Nom, tél, réf. ou transaction</label>
            <div className="input-icon-wrap">
              <SearchIcon size={15} />
              <input value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="RES-... / Réf. transaction / Nom" />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3><ClipboardListIcon size={17} /> Réservations ({total.toLocaleString("fr-FR")})</h3>
        {liste.error && <div className="hint warning">{liste.error}</div>}
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Origine</th>
                <th>Client</th>
                <th>Téléphone</th>
                <th>Voyage</th>
                <th>Trajet</th>
                <th>Catégorie</th>
                <th>Places</th>
                <th>Total (Ar)</th>
                <th>Paiement / Réf.</th>
                <th>Avance</th>
                <th>Reste</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={14} style={{ color: "var(--muted)" }}>{liste.loading ? "Chargement..." : "Aucune réservation."}</td></tr>
              )}
              {rows.map((r) => {
                const reste = Math.max(0, Number(r.montant_total) - Number(r.acompte));
                const active = r.statut === "en_attente" || r.statut === "confirmee";
                const mobile = estMobileMoney(r.mode_paiement);
                return (
                  <tr key={r.id} style={editing === r.id ? { background: "var(--primary-soft)" } : undefined}>
                    <td><strong>{r.reference}</strong></td>
                    <td><span className="tag" style={{ marginLeft: 0 }}>{r.source === "en_ligne" ? "En ligne" : "Guichet"}</span></td>
                    <td>{r.nom_client}</td>
                    <td>{r.telephone}</td>
                    <td>{formatDateFR(r.date_voyage)} {r.heure_depart?.slice(0, 5)}</td>
                    <td>{r.gare_depart_nom} → {r.gare_arrivee_nom}</td>
                    <td>{r.tarif_categorie}</td>
                    <td>{r.nombre_places}</td>
                    <td>{formatNombre(r.montant_total)}</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span style={{ fontWeight: 600, fontSize: 12 }}>{libelleModePaiement(r.mode_paiement)}</span>
                        {r.reference_paiement && <span className="pay-ref-code">{r.reference_paiement}</span>}
                        {mobile && (
                          r.paiement_verifie
                            ? <span className="pay-badge-ok"><CheckCircleIcon size={11} /> Vérifiée</span>
                            : <span className="pay-badge-wait">À vérifier</span>
                        )}
                      </div>
                    </td>
                    <td>{formatNombre(r.acompte)}</td>
                    <td><strong>{formatNombre(reste)}</strong></td>
                    <td><span className={"statut " + r.statut}>{STATUT_LABELS[r.statut] || r.statut}</span></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button type="button" className="btn sm secondary" onClick={() => setBon(r)}><ReceiptIcon size={13} /> Bon</button>{" "}
                      {r.statut === "en_attente" && (
                        <>
                          <button type="button" className="btn sm success" onClick={() => ouvrirConfirmation(r)}>
                            <CheckIcon size={13} /> {mobile ? "Valider paiement" : "Confirmer"}
                          </button>{" "}
                        </>
                      )}
                      {active && (
                        <>
                          <button type="button" className="btn sm" onClick={() => convertirBillet(r)}><TicketIcon size={13} /> Encaisser / Billet</button>{" "}
                          <button type="button" className="btn sm secondary" onClick={() => editRow(r)}><EditIcon size={13} /> Modifier</button>{" "}
                          <button type="button" className="btn sm danger" onClick={() => annulerRes(r)}><XIcon size={13} /> Annuler</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
      </div>

      {recu && <Recu recu={recu} onClose={() => setRecu(null)} />}
      {bon && <BonReservation reservation={bon} onClose={() => setBon(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
