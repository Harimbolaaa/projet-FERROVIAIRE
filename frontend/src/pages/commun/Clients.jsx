import { useMemo, useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { formatDateFR, formatNombre } from "../../utils/dates";
import { libelleModePaiement } from "../../utils/paiement";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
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
    <div>
      <div className="topbar"><h1><UsersIcon size={22} /> Répertoire des clients</h1></div>

      <div className="card" style={editing ? { border: "2px solid var(--primary)" } : undefined}>
        <h3>{editing ? <><EditIcon size={17} /> Modifier la fiche client</> : <><UserPlusIcon size={17} /> Nouveau client</>}</h3>
        <form onSubmit={submit}>
          <div className="grid grid-4">
            <div className="form-row"><label>Nom complet *</label><input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required /></div>
            <div className="form-row"><label>Téléphone</label><input type="tel" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} /></div>
            <div className="form-row"><label>N° CIN / Passeport</label><input value={form.numero_cin} onChange={(e) => setForm({ ...form, numero_cin: e.target.value })} /></div>
            <div className="form-row">
              <label>Profil</label>
              <select value={form.type_client} onChange={(e) => setForm({ ...form, type_client: e.target.value })}>
                <option value="resident">Résident</option>
                <option value="non_resident">Non Résident</option>
              </select>
            </div>
          </div>
          <div className="grid grid-3">
            <div className="form-row"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="form-row"><label>Date de naissance</label><input type="date" value={form.date_naissance} onChange={(e) => setForm({ ...form, date_naissance: e.target.value })} /></div>
            <div className="form-row"><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Remarque..." /></div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="submit" className="btn sm">
              {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><UserPlusIcon size={14} /> Ajouter client</>}
            </button>
            {editing && <button type="button" className="btn sm secondary" onClick={reset}><XIcon size={14} /> Annuler</button>}
          </div>
        </form>
      </div>

      {dossier && (
        <div className="card" style={{ border: "2px solid var(--primary)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}><EyeIcon size={17} /> Dossier client : {dossier.client.nom}</h3>
            <button type="button" className="btn sm secondary" onClick={() => setDossier(null)}><XIcon size={14} /> Fermer</button>
          </div>
          <p className="hint" style={{ marginTop: 0 }}>
            Téléphone : {dossier.client.telephone || "-"} · CIN : {dossier.client.numero_cin || "-"} · Profil : {dossier.client.type_client === "non_resident" ? "Non Résident" : "Résident"}
          </p>
          <div className="grid grid-2">
            <div>
              <h4><CalendarIcon size={15} /> Réservations ({dossierRes.length})</h4>
              {dossierRes.length === 0 ? <p className="hint">Aucune réservation.</p> : (
                <>
                  <table className="table">
                    <thead><tr><th>Réf.</th><th>Date</th><th>Trajet</th><th>Places</th><th>Paiement</th><th>Statut</th></tr></thead>
                    <tbody>
                      {pageRes.map((r) => (
                        <tr key={r.id}>
                          <td>{r.reference}</td>
                          <td>{formatDateFR(r.date_voyage)}</td>
                          <td>{r.gare_depart_nom} → {r.gare_arrivee_nom}</td>
                          <td>{r.nombre_places}</td>
                          <td>
                            {libelleModePaiement(r.mode_paiement)}
                            {r.reference_paiement ? ` (${r.reference_paiement})` : ""}
                          </td>
                          <td><span className={"statut " + r.statut}>{r.statut}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination page={safeResPage} limit={LIMIT} total={dossierRes.length} onChange={setResPage} />
                </>
              )}
            </div>
            <div>
              <h4><TicketIcon size={15} /> Billets / Voyages effectués ({dossierVoy.length})</h4>
              {dossierVoy.length === 0 ? <p className="hint">Aucun billet émis.</p> : (
                <>
                  <table className="table">
                    <thead><tr><th>Date</th><th>Trajet</th><th>Catégorie</th><th>Places</th><th>Montant</th></tr></thead>
                    <tbody>
                      {pageVoy.map((v) => (
                        <tr key={v.id}>
                          <td>{formatDateFR(v.date)}</td>
                          <td>{v.gare_depart_nom} → {v.gare_arrivee_nom}</td>
                          <td>{v.tarif_categorie}</td>
                          <td>{v.nombre}</td>
                          <td>{formatNombre(v.montant)} Ar</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination page={safeVoyPage} limit={LIMIT} total={dossierVoy.length} onChange={setVoyPage} />
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}><UsersIcon size={17} /> Clients enregistrés ({rows.length})</h3>
          <div className="input-icon-wrap" style={{ maxWidth: 280, width: "100%" }}>
            <SearchIcon size={15} />
            <input value={recherche} onChange={(e) => { setRecherche(e.target.value); setPage(1); }} placeholder="Rechercher nom, tél, CIN..." />
          </div>
        </div>
        {clientsApi.error && <div className="hint warning">{clientsApi.error}</div>}
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Téléphone</th>
                <th>CIN</th>
                <th>Profil</th>
                <th>Réservations</th>
                <th>Voyages</th>
                <th>Total dépensé</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={8} style={{ color: "var(--muted)" }}>{clientsApi.loading ? "Chargement..." : "Aucun client enregistré."}</td></tr>
              )}
              {pageRows.map((c) => (
                <tr key={c.id} style={editing === c.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td><strong>{c.nom}</strong></td>
                  <td>{c.telephone || "-"}</td>
                  <td>{c.numero_cin || "-"}</td>
                  <td>{c.type_client === "non_resident" ? "Non Résident" : "Résident"}</td>
                  <td>{c.nb_reservations || 0}</td>
                  <td>{c.nb_voyages || 0}</td>
                  <td>{formatNombre(c.total_depense)} Ar</td>
                  <td className="actions">
                    <button type="button" className="btn sm secondary" onClick={() => ouvrirDossier(c.id)}><EyeIcon size={13} /> Dossier</button>
                    <button
                      type="button"
                      className="btn sm"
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
                    </button>
                    {isAdmin && (
                      <button type="button" className="btn sm danger" onClick={() => supprimer(c)}><TrashIcon size={13} /> Suppr</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={safePage} limit={LIMIT} total={rows.length} onChange={setPage} />
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
