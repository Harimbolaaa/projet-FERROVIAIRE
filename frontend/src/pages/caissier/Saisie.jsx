import { useEffect, useMemo, useRef, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { aujourdhui, heureActuelle, formatNombre } from "../../utils/dates";
import { zoneDuTrajet, tarifsPourZone, memeCategorie, prixUnitaire } from "../../utils/tarifs";
import { useAuth } from "../../AuthContext";
import Recu from "../../components/Recu";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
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
// Date et heure locales du moment (l'ancienne date par défaut était en UTC).
const nouveau = () => ({ date: aujourdhui(), heure: heureActuelle(), nom_passager: "", telephone: "", gare_depart_id: "", gare_arrivee_id: "", tarif_id: "", billet: "FIXE", nombre: 1 });
const memeId = (a, b) => String(a) === String(b);

export default function Saisie() {
  const { user } = useAuth();
  const [gares, setGares] = useState([]);
  const [zones, setZones] = useState([]);
  const [tarifs, setTarifs] = useState([]);
  // Prix par défaut, utilisés quand Paramètres n'a pas de prix pour la catégorie et la zone.
  const [defauts, setDefauts] = useState({});
  const [form, setForm] = useState(nouveau);
  const [editing, setEditing] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [dispo, setDispo] = useState(null);
  // Reçu du dernier billet enregistré : affiché automatiquement, fermé par le caissier.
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

  // --- Liste des enregistrements (paginée, filtres appliqués dès la saisie) ---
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

  // --- Zone, tarif et montant déduits du formulaire ---
  const gareDepart = gares.find((g) => memeId(g.id, form.gare_depart_id));
  const gareArrivee = gares.find((g) => memeId(g.id, form.gare_arrivee_id));
  const zone = zoneDuTrajet(gareDepart, gareArrivee, zones);
  // Une seule ligne par catégorie : le prix de la zone du trajet, sinon le prix "Global".
  const tarifsDispo = tarifsPourZone(tarifs, zone?.id, editing ? form.tarif_id : null);
  // Si le trajet change de zone, on garde la catégorie choisie avec le tarif de la nouvelle zone.
  const tarif = tarifsDispo.find((t) => memeId(t.id, form.tarif_id)) || memeCategorie(tarifs, tarifsDispo, form.tarif_id);
  const prixUnit = prixUnitaire(tarif, zone, defauts);
  // Le montant n'est pas saisi : il se calcule dès que la zone (déduite des gares) et la catégorie sont connues.
  const montant = prixUnit > 0 ? prixUnit * (Number(form.nombre) || 0) : null;
  const garesSansZone = [gareDepart, gareArrivee].filter((g) => g && !g.zone_numero);

  // Gares proposées : les gares actives, plus celles déjà présentes dans la vente en cours de modification.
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
      // Le montant est recalculé par le serveur : on n'envoie que le tarif et le nombre.
      const payload = { ...form, tarif_id: tarif?.id || "" };
      const r = editing ? await api.put("/passagers/" + editing, payload) : await api.post("/passagers", payload);
      succes(r.data.message || (editing ? "Modification réussie" : "Ajout réussi"));
      // Nouveau billet : le reçu s'affiche tout de suite, sans clic supplémentaire.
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
      // Dernière ligne de la page supprimée : on revient à la page précédente.
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression échouée"));
    }
  };

  // Passager déjà venu : son nom est retrouvé à partir du numéro de téléphone.
  const chercherTelephone = async () => {
    const tel = form.telephone.trim();
    if (!tel || form.nom_passager.trim()) return;
    try {
      const r = await api.get("/passagers/telephone/" + encodeURIComponent(tel));
      const nom = r.data.nom_passager;
      if (nom) setForm((f) => (f.nom_passager.trim() ? f : { ...f, nom_passager: nom }));
    } catch {
      // simple aide à la saisie : sans réponse, le caissier tape le nom
    }
  };

  // Bouton « Ticket » : affiche le ticket d'un enregistrement de la liste (même ticket qu'à l'ajout).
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

  const inputStyle = { minWidth: 80, padding: 6, fontSize: 13 };
  const selectStyle = { minWidth: 100, padding: 6, fontSize: 13 };

  return (
    <div>
      <div className="topbar"><h1><TicketIcon size={22} /> Ajout d'un enregistrement</h1></div>
      <div className="card" ref={formRef} style={editing ? { border: "2px solid var(--primary)" } : undefined}>
        <h3>{editing ? <><EditIcon size={17} /> Modifier l'enregistrement</> : <><PlusIcon size={17} /> Nouvel enregistrement</>}</h3>
        <form onSubmit={submit}>
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Nom du passager</th>
                  <th>Téléphone</th>
                  <th>Date</th>
                  <th>Heure</th>
                  <th>Gare de départ</th>
                  <th>Gare d'arrivée</th>
                  <th>Zone</th>
                  <th>Catégorie</th>
                  <th>Billet</th>
                  <th>Nombre du passager</th>
                  <th>Places restantes</th>
                  <th>Montant</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><input ref={nomRef} style={inputStyle} value={form.nom_passager} onChange={(e) => setForm({ ...form, nom_passager: e.target.value })} placeholder="Nom" /></td>
                  <td><input style={inputStyle} type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} onBlur={chercherTelephone} placeholder="Téléphone" title="Pour un passager déjà enregistré, le nom est retrouvé à partir du téléphone" /></td>
                  <td><input style={inputStyle} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></td>
                  <td><input style={inputStyle} type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} /></td>
                  <td>
                    <select style={selectStyle} value={form.gare_depart_id} onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>{g.nom} ({g.code})</option>)}
                    </select>
                  </td>
                  <td>
                    <select style={selectStyle} value={form.gare_arrivee_id} onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })} required>
                      <option value="">--</option>
                      {garesDispo.map(g => <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>{g.nom} ({g.code})</option>)}
                    </select>
                  </td>
                  <td><span style={{ fontWeight: 600 }}>{zone ? "Zone " + zone.numero : "-"}</span></td>
                  <td>
                    <select style={selectStyle} value={tarif?.id ?? ""} onChange={(e) => setForm({ ...form, tarif_id: e.target.value })} required>
                      <option value="">--</option>
                      {tarifsDispo.map(t => <option key={t.id} value={t.id}>{t.categorie}</option>)}
                    </select>
                  </td>
                  <td>
                    <select style={selectStyle} value={form.billet} onChange={(e) => setForm({ ...form, billet: e.target.value })}>
                      {BILLETS.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </td>
                  <td><input style={{ ...inputStyle, minWidth: 60 }} type="number" min="1" step="1" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></td>
                  <td>
                    <input
                      style={{
                        ...inputStyle,
                        minWidth: 95,
                        fontWeight: 700,
                        color: dispo && (["annule", "complet", "parti"].includes(dispo.statut_depart) || dispo.restantes_classe < (Number(form.nombre) || 1))
                          ? "var(--danger)"
                          : "var(--success)",
                      }}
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
                  </td>
                  <td><input style={inputStyle} value={montant === null ? "" : formatNombre(montant)} readOnly placeholder="Automatique" title="Calculé selon la zone et la catégorie" /></td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Sous le tableau : détail du calcul du montant, alertes et boutons.
              Les boutons sont ici (et non dans une dernière colonne) pour rester visibles
              sans défilement horizontal sur un écran étroit. */}
          <div className="form-actions">
            <div className="form-hints">
              {garesSansZone.length > 0 && (
                <div className="hint warning">
                  Zone non définie : {garesSansZone.map((g) => g.nom).join(" et ")} n'{garesSansZone.length > 1 ? "ont" : "a"} pas de zone.
                  Demandez à l'administrateur de la compléter pour que la zone et le prix se calculent.
                </div>
              )}
              {tarif && montant !== null && (
                <div className="hint">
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
            <div style={{ whiteSpace: "nowrap", display: "flex", gap: 6 }}>
              {editing && <button className="btn secondary" type="button" onClick={reset}><XIcon size={15} /> Annuler</button>}
              <button className="btn" type="submit" disabled={envoi || montant === null}>
                {editing ? <><SaveIcon size={15} /> Enregistrer</> : <><PlusIcon size={15} /> Ajouter</>}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h3><FilterIcon size={17} /> Filtres</h3>
        <div className="grid grid-3">
          <div className="form-row"><label>Date</label><input type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} /></div>
          <div className="form-row">
            <label>Nom du passager ou téléphone</label>
            <div className="input-icon-wrap">
              <SearchIcon size={15} />
              <input value={filters.nom} onChange={(e) => changerFiltre({ nom: e.target.value })} placeholder="Rechercher..." />
            </div>
          </div>
          <div className="form-row">
            <label>Zone</label>
            <select value={filters.zone} onChange={(e) => changerFiltre({ zone: e.target.value })}>
              <option value="">Toutes</option>
              {zones.map(z => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <h3><ClipboardListIcon size={17} /> Enregistrements ({total.toLocaleString("fr-FR")})</h3>
        {liste.error && <div className="hint warning">{liste.error}</div>}
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Nom du passager</th><th>Téléphone</th><th>Date</th><th>Heure</th><th>Gare de départ</th><th>Gare d'arrivée</th><th>Zone</th><th>Catégorie</th><th>Billet</th><th>Nombre du passager</th><th>Montant</th><th>Caissier</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={13} style={{ color: "var(--muted)" }}>{liste.loading ? "Chargement..." : "Aucun enregistrement."}</td></tr>
              )}
              {rows.map(r => (
                <tr key={r.id} style={editing === r.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td>{r.nom_passager || "-"}</td>
                  <td>{r.telephone || "-"}</td>
                  <td>{r.date?.slice(0, 10)}</td>
                  <td>{r.heure || "-"}</td>
                  <td>{r.gare_depart_nom || "-"}</td>
                  <td>{r.gare_arrivee_nom || "-"}</td>
                  <td>{r.zone_numero ? "Zone " + r.zone_numero : "-"}</td>
                  <td>{r.tarif_categorie || "-"}</td>
                  <td>{r.billet || "-"}</td>
                  <td>{r.nombre}</td>
                  <td>{formatNombre(r.montant)}</td>
                  <td>{r.caissier_nom || "-"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn sm secondary" onClick={() => voirTicket(r)}><ReceiptIcon size={13} /> Ticket</button>{" "}
                    <button className="btn sm" onClick={() => editRow(r)}><EditIcon size={13} /> Modifier</button>{" "}
                    <button className="btn sm danger" onClick={() => deleteRow(r)}><TrashIcon size={13} /> Suppr</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
      </div>

      {recu && <Recu recu={recu} onClose={fermerRecu} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
