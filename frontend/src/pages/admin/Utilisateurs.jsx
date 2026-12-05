import { useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";

const VIDE = { username: "", nom: "", role: "caissier", password: "" };
const TOUT = {};
const ROLES = [
  { key: "caissier", label: "Caissier" },
  { key: "marchandise", label: "Administrateur des marchandises" },
  { key: "admin", label: "Admin" },
];
const libelleRole = (role) => ROLES.find((r) => r.key === role)?.label || role;

// Gestion des comptes (admin). Chaque compte a un identifiant (pour le suivi des ventes et
// des expéditions), mais la connexion se fait par profil + mot de passe : deux comptes actifs
// du même profil ne peuvent donc pas avoir le même mot de passe.
export default function Utilisateurs() {
  const { user: moi } = useAuth();
  const liste = useApi("/users", TOUT);
  const users = liste.data || [];
  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const { status, succes, erreur, fermer } = useStatus();

  const vider = () => { setForm(VIDE); setEditing(null); };

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      liste.reload();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (editing ? api.put("/users/" + editing, form) : api.post("/users", form)),
      editing ? "Compte modifié" : "Compte créé"
    );
    if (ok) vider();
  };

  const supprimer = (u) => {
    if (!confirm(`Supprimer le compte « ${u.username} » ?`)) return;
    action(() => api.delete("/users/" + u.id), "Compte supprimé");
  };

  return (
    <div>
      <div className="topbar"><h1>Utilisateurs</h1></div>
      {liste.error && <div className="card hint warning">{liste.error}</div>}

      <div className="card" style={editing ? { border: "2px solid var(--primary)" } : undefined}>
        <h3>{editing ? "Modifier le compte" : "Nouveau compte"}</h3>
        <form onSubmit={submit}>
          <div className="grid grid-4">
            <div className="form-row"><label>Identifiant</label><input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" required /></div>
            <div className="form-row"><label>Nom affiché</label><input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Nom et prénom" /></div>
            <div className="form-row">
              <label>Rôle</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
            </div>
            <div className="form-row">
              <label>{editing ? "Nouveau mot de passe (vide = inchangé)" : "Mot de passe"}</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={4} autoComplete="new-password" required={!editing} />
            </div>
          </div>
          <button className="btn sm" type="submit">{editing ? "Enregistrer" : "Créer le compte"}</button>
          {editing && <button className="btn sm secondary" type="button" onClick={vider} style={{ marginLeft: 6 }}>Annuler</button>}
        </form>
      </div>

      <div className="card">
        <h3>Comptes ({users.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>Identifiant</th><th>Nom affiché</th><th>Rôle</th><th>Ventes / expéditions</th><th>État</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={editing === u.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td>{u.username}{u.id === moi?.id && <span className="tag">Vous</span>}</td>
                  <td>{u.nom || "-"}</td>
                  <td>{libelleRole(u.role)}</td>
                  <td>{u.nb_ventes}</td>
                  <td>{u.actif ? "Actif" : <span className="tag danger">Désactivé</span>}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setEditing(u.id); setForm({ username: u.username, nom: u.nom || "", role: u.role, password: "" }); }}>Modifier</button>
                    {u.id !== moi?.id && (
                      <>
                        <button className="btn sm secondary" onClick={() => action(() => api.put("/users/" + u.id, { actif: !u.actif }), u.actif ? "Compte désactivé" : "Compte réactivé")}>
                          {u.actif ? "Désactiver" : "Réactiver"}
                        </button>
                        <button className="btn sm danger" onClick={() => supprimer(u)}>Suppr</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
