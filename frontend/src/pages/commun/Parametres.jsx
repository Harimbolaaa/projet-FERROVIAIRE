import { useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import {
  SettingsIcon,
  LayersIcon,
  MapPinIcon,
  TagIcon,
  PlusIcon,
  SaveIcon,
  XIcon,
  EditIcon,
  TrashIcon,
  PowerIcon,
} from "../../components/Icons";

const ZONE_VIDE = { numero: "", nom: "" };
const GARE_VIDE = { nom: "", code: "", zone_id: "" };
const TARIF_VIDE = { categorie: "", description: "", montant: 0, zone_id: "" };
const LIMIT = 15;

const inactif = { opacity: 0.55 };
const TOUT = {};

const MESSAGES = {
  "/zones": { nom: "cette zone", ajout: "Zone ajoutée", modif: "Zone modifiée", suppr: "Zone supprimée" },
  "/gares": { nom: "cette gare", ajout: "Gare ajoutée", modif: "Gare modifiée", suppr: "Gare supprimée", off: "Gare désactivée", on: "Gare réactivée" },
  "/tarifs": { nom: "ce tarif", ajout: "Tarif ajouté", modif: "Tarif modifié", suppr: "Tarif supprimé", off: "Tarif désactivé", on: "Tarif réactivé" },
};

// Paramètres (zones, gares, tarifs), communs au caissier et à l'admin.
// Chaque ligne peut être modifiée. Une gare ou un tarif déjà utilisé dans des ventes
// se désactive au lieu de se supprimer, pour ne pas vider l'historique.
export default function Parametres() {
  const garesApi = useApi("/gares", TOUT);
  const zonesApi = useApi("/zones", TOUT);
  const tarifsApi = useApi("/tarifs", TOUT);
  const gares = garesApi.data || [];
  const zones = zonesApi.data || [];
  const tarifs = tarifsApi.data || [];
  const erreurChargement = garesApi.error || zonesApi.error || tarifsApi.error;
  const [zForm, setZForm] = useState(ZONE_VIDE);
  const [gForm, setGForm] = useState(GARE_VIDE);
  const [tForm, setTForm] = useState(TARIF_VIDE);
  // id de la ligne en cours de modification (null = ajout)
  const [zEdit, setZEdit] = useState(null);
  const [gEdit, setGEdit] = useState(null);
  const [tEdit, setTEdit] = useState(null);
  const [zPage, setZPage] = useState(1);
  const [gPage, setGPage] = useState(1);
  const [tPage, setTPage] = useState(1);
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const load = () => { garesApi.reload(); zonesApi.reload(); tarifsApi.reload(); };

  // Exécute une action, affiche le résultat (succès ou message d'erreur du serveur) et recharge.
  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      load();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const enregistrer = (chemin, id, form, vider) => async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (id ? api.put(`${chemin}/${id}`, form) : api.post(chemin, form)),
      id ? MESSAGES[chemin].modif : MESSAGES[chemin].ajout
    );
    if (ok) vider();
  };

  const supprimer = async (chemin, id, label) => {
    const okConfirm = await confirmer({
      titre: "Confirmer la suppression",
      message: `Supprimer ${label || MESSAGES[chemin].nom} ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!okConfirm) return;
    const ok = await action(() => api.delete(`${chemin}/${id}`), MESSAGES[chemin].suppr);
    if (!ok) return;
    // La ligne supprimée était en cours de modification : on vide son formulaire.
    if (chemin === "/zones" && zEdit === id) viderZone();
    if (chemin === "/gares" && gEdit === id) viderGare();
    if (chemin === "/tarifs" && tEdit === id) viderTarif();
  };

  const basculer = async (chemin, ligne, label) => {
    const okConfirm = await confirmer({
      titre: ligne.actif ? "Désactiver" : "Réactiver",
      message: `${ligne.actif ? "Désactiver" : "Réactiver"} ${label || MESSAGES[chemin].nom} ?`,
      ouiLabel: ligne.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: ligne.actif ? "warning" : "success",
    });
    if (!okConfirm) return;
    action(() => api.put(`${chemin}/${ligne.id}`, { actif: !ligne.actif }), ligne.actif ? MESSAGES[chemin].off : MESSAGES[chemin].on);
  };

  const viderZone = () => { setZForm(ZONE_VIDE); setZEdit(null); };
  const viderGare = () => { setGForm(GARE_VIDE); setGEdit(null); };
  const viderTarif = () => { setTForm(TARIF_VIDE); setTEdit(null); };

  const categories = [...new Set(tarifs.map((t) => t.categorie))];
  // Tarifs regroupés par catégorie, le prix "Global" en premier puis les zones.
  const tarifsTries = [...tarifs].sort(
    (a, b) => categories.indexOf(a.categorie) - categories.indexOf(b.categorie) || (a.zone_numero || 0) - (b.zone_numero || 0)
  );

  const safeZPage = Math.min(zPage, Math.max(1, Math.ceil(zones.length / LIMIT)));
  const safeGPage = Math.min(gPage, Math.max(1, Math.ceil(gares.length / LIMIT)));
  const safeTPage = Math.min(tPage, Math.max(1, Math.ceil(tarifsTries.length / LIMIT)));
  const pageZones = zones.slice((safeZPage - 1) * LIMIT, safeZPage * LIMIT);
  const pageGares = gares.slice((safeGPage - 1) * LIMIT, safeGPage * LIMIT);
  const pageTarifs = tarifsTries.slice((safeTPage - 1) * LIMIT, safeTPage * LIMIT);

  return (
    <div>
      <div className="topbar"><h1><SettingsIcon size={22} /> Paramètres Voyageurs</h1></div>
      {erreurChargement && <div className="card hint warning">{erreurChargement}</div>}
      <div className="grid grid-2">
        <div className="card">
          <h3><LayersIcon size={17} /> Zones ({zones.length})</h3>
          <form onSubmit={enregistrer("/zones", zEdit, zForm, viderZone)} style={{ marginBottom: 12 }}>
            <div className="grid grid-2">
              <div className="form-row"><label>Numéro</label><input type="number" min="1" step="1" value={zForm.numero} onChange={(e) => setZForm({ ...zForm, numero: e.target.value })} required /></div>
              <div className="form-row"><label>Nom</label><input value={zForm.nom} onChange={(e) => setZForm({ ...zForm, nom: e.target.value })} /></div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn sm" type="submit">{zEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter zone</>}</button>
              {zEdit && <button className="btn sm secondary" type="button" onClick={viderZone}><XIcon size={14} /> Annuler</button>}
            </div>
          </form>
          <table className="table">
            <thead><tr><th>Numéro</th><th>Nom</th><th></th></tr></thead>
            <tbody>
              {pageZones.map(z => (
                <tr key={z.id} style={zEdit === z.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td style={z.actif ? undefined : inactif}>{z.numero}{!z.actif && <span className="tag">Inactive</span>}</td><td style={z.actif ? undefined : inactif}>{z.nom}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setZEdit(z.id); setZForm({ numero: z.numero, nom: z.nom || "" }); }}><EditIcon size={13} /> Modifier</button>
                    <button className="btn sm danger" onClick={() => supprimer("/zones", z.id, `la zone ${z.numero}`)}><TrashIcon size={13} /> Suppr</button>
                  </td>
                </tr>
              ))}
              {zones.length === 0 && <tr><td colSpan={3} style={{ color: "var(--muted)" }}>Aucune zone.</td></tr>}
            </tbody>
          </table>
          <Pagination page={safeZPage} limit={LIMIT} total={zones.length} onChange={setZPage} />
        </div>

        <div className="card">
          <h3><MapPinIcon size={17} /> Gares ({gares.length})</h3>
          <form onSubmit={enregistrer("/gares", gEdit, gForm, viderGare)} style={{ marginBottom: 12 }}>
            <div className="form-row"><label>Nom</label><input value={gForm.nom} onChange={(e) => setGForm({ ...gForm, nom: e.target.value })} required /></div>
            <div className="grid grid-2">
              <div className="form-row"><label>Code</label><input value={gForm.code} onChange={(e) => setGForm({ ...gForm, code: e.target.value.toUpperCase() })} required /></div>
              <div className="form-row">
                <label>Zone</label>
                <select value={gForm.zone_id} onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })} required>
                  <option value="">--</option>
                  {zones.filter((z) => z.actif || z.id === gForm.zone_id).map(z => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn sm" type="submit">{gEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter gare</>}</button>
              {gEdit && <button className="btn sm secondary" type="button" onClick={viderGare}><XIcon size={14} /> Annuler</button>}
            </div>
          </form>
          <table className="table">
            <thead><tr><th>Nom</th><th>Code</th><th>Zone</th><th></th></tr></thead>
            <tbody>
              {pageGares.map(g => (
                <tr key={g.id} style={gEdit === g.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td style={g.actif ? undefined : inactif}>{g.nom}{!g.actif && <span className="tag">Inactive</span>}</td>
                  <td style={g.actif ? undefined : inactif}>{g.code}</td>
                  <td>{g.zone_numero ? "Zone " + g.zone_numero : <span className="tag danger">Zone manquante</span>}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setGEdit(g.id); setGForm({ nom: g.nom, code: g.code, zone_id: g.zone_id || "" }); }}><EditIcon size={13} /> Modifier</button>
                    <button className="btn sm secondary" onClick={() => basculer("/gares", g, `la gare « ${g.nom} »`)}><PowerIcon size={13} /> {g.actif ? "Désactiver" : "Réactiver"}</button>
                    <button className="btn sm danger" onClick={() => supprimer("/gares", g.id, `la gare « ${g.nom} »`)}><TrashIcon size={13} /> Suppr</button>
                  </td>
                </tr>
              ))}
              {gares.length === 0 && <tr><td colSpan={4} style={{ color: "var(--muted)" }}>Aucune gare.</td></tr>}
            </tbody>
          </table>
          <Pagination page={safeGPage} limit={LIMIT} total={gares.length} onChange={setGPage} />
        </div>
      </div>

      <div className="card">
        <h3><TagIcon size={17} /> Tarifs par catégorie ({tarifsTries.length})</h3>
        <p className="hint" style={{ marginTop: 0 }}>
          Prix unitaire d'une catégorie pour une zone de trajet. Un tarif « Global » s'applique aux zones qui n'ont pas de prix propre.
          À la saisie, le montant est calculé automatiquement : prix × nombre de passagers.
        </p>
        <form onSubmit={enregistrer("/tarifs", tEdit, tForm, viderTarif)} style={{ marginBottom: 12 }}>
          <div className="grid grid-4">
            <div className="form-row">
              <label>Catégorie</label>
              <input list="categories-existantes" value={tForm.categorie} onChange={(e) => setTForm({ ...tForm, categorie: e.target.value })} required />
              <datalist id="categories-existantes">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
            <div className="form-row"><label>Description</label><input value={tForm.description} onChange={(e) => setTForm({ ...tForm, description: e.target.value })} /></div>
            <div className="form-row"><label>Montant (prix unitaire)</label><input type="number" min="0" step="0.01" value={tForm.montant} onChange={(e) => setTForm({ ...tForm, montant: e.target.value })} /></div>
            <div className="form-row">
              <label>Zone (optionnel)</label>
              <select value={tForm.zone_id} onChange={(e) => setTForm({ ...tForm, zone_id: e.target.value })}>
                <option value="">Global</option>
                {zones.map(z => <option key={z.id} value={z.id}>Zone {z.numero}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn sm" type="submit">{tEdit ? <><SaveIcon size={14} /> Enregistrer</> : <><PlusIcon size={14} /> Ajouter tarif</>}</button>
            {tEdit && <button className="btn sm secondary" type="button" onClick={viderTarif}><XIcon size={14} /> Annuler</button>}
          </div>
        </form>
        <table className="table">
          <thead><tr><th>Catégorie</th><th>Description</th><th>Montant</th><th>Zone</th><th></th></tr></thead>
          <tbody>
            {pageTarifs.map(t => (
              <tr key={t.id} style={tEdit === t.id ? { background: "var(--primary-soft)" } : undefined}>
                <td style={t.actif ? undefined : inactif}>{t.categorie}{!t.actif && <span className="tag">Inactif</span>}</td>
                <td style={t.actif ? undefined : inactif}>{t.description}</td>
                <td style={t.actif ? undefined : inactif}>{Number(t.montant) > 0 ? formatNombre(t.montant) : <span className="tag danger">Prix non défini</span>}</td>
                <td style={t.actif ? undefined : inactif}>{t.zone_numero ? "Zone " + t.zone_numero : "Global"}</td>
                <td className="actions">
                  <button className="btn sm" onClick={() => { setTEdit(t.id); setTForm({ categorie: t.categorie, description: t.description || "", montant: Number(t.montant), zone_id: t.zone_id || "" }); }}><EditIcon size={13} /> Modifier</button>
                  <button className="btn sm secondary" onClick={() => basculer("/tarifs", t, `le tarif « ${t.categorie} »`)}><PowerIcon size={13} /> {t.actif ? "Désactiver" : "Réactiver"}</button>
                  <button className="btn sm danger" onClick={() => supprimer("/tarifs", t.id, `le tarif « ${t.categorie} »`)}><TrashIcon size={13} /> Suppr</button>
                </td>
              </tr>
            ))}
            {tarifsTries.length === 0 && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>Aucun tarif.</td></tr>}
          </tbody>
        </table>
        <Pagination page={safeTPage} limit={LIMIT} total={tarifsTries.length} onChange={setTPage} />
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
