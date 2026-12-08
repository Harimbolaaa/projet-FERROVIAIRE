import { useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import {
  UsersIcon,
  UserPlusIcon,
  EditIcon,
  SaveIcon,
  XIcon,
  PowerIcon,
  TrashIcon,
  ShieldIcon,
  EyeIcon,
  EyeOffIcon,
} from "../../components/Icons";

const VIDE = { username: "", nom: "", role: "caissier", password: "" };
const TOUT = {};
const LIMIT = 15;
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
  const [showPassword, setShowPassword] = useState(false);
  const [page, setPage] = useState(1);
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const safePage = Math.min(page, Math.max(1, Math.ceil(users.length / LIMIT)));
  const pageUsers = users.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const vider = () => {
    setForm(VIDE);
    setEditing(null);
    setShowPassword(false);
  };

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
      editing ? "Compte modifié avec succès" : "Compte créé avec succès"
    );
    if (ok) vider();
  };

  const basculer = async (u) => {
    const ok = await confirmer({
      titre: u.actif ? "Désactiver le compte" : "Réactiver le compte",
      message: `${u.actif ? "Désactiver" : "Réactiver"} le compte « ${u.username} » ?`,
      ouiLabel: u.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: u.actif ? "warning" : "success",
    });
    if (!ok) return;
    action(() => api.put("/users/" + u.id, { actif: !u.actif }), u.actif ? "Compte désactivé" : "Compte réactivé");
  };

  const supprimer = async (u) => {
    const ok = await confirmer({
      titre: "Supprimer le compte",
      message: `Supprimer définitivement le compte « ${u.username} » ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    action(() => api.delete("/users/" + u.id), "Compte supprimé");
  };

  return (
    <div>
      <div className="topbar"><h1><UsersIcon size={22} /> Utilisateurs</h1></div>
      {liste.error && <div className="card hint warning">{liste.error}</div>}

      <div className="card" style={editing ? { border: "2px solid var(--primary)" } : undefined}>
        <h3>{editing ? <><EditIcon size={17} /> Modifier le compte</> : <><UserPlusIcon size={17} /> Nouveau compte</>}</h3>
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
              <div className="password-input-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={4}
                  autoComplete="new-password"
                  required={!editing}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                </button>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn sm" type="submit">{editing ? <><SaveIcon size={14} /> Enregistrer</> : <><UserPlusIcon size={14} /> Créer le compte</>}</button>
            {editing && <button className="btn sm secondary" type="button" onClick={vider}><XIcon size={14} /> Annuler</button>}
          </div>
        </form>
      </div>

      <div className="card">
        <h3><ShieldIcon size={17} /> Comptes ({users.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>Identifiant</th><th>Nom affiché</th><th>Rôle</th><th>Ventes / expéditions</th><th>État</th><th></th></tr></thead>
            <tbody>
              {pageUsers.map((u) => (
                <tr key={u.id} style={editing === u.id ? { background: "var(--primary-soft)" } : undefined}>
                  <td>{u.username}{u.id === moi?.id && <span className="tag">Vous</span>}</td>
                  <td>{u.nom || "-"}</td>
                  <td>{libelleRole(u.role)}</td>
                  <td>{u.nb_ventes}</td>
                  <td>{u.actif ? "Actif" : <span className="tag danger">Désactivé</span>}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => { setEditing(u.id); setForm({ username: u.username, nom: u.nom || "", role: u.role, password: "" }); setShowPassword(false); }}><EditIcon size={13} /> Modifier</button>
                    {u.id !== moi?.id && (
                      <>
                        <button className="btn sm secondary" onClick={() => basculer(u)}>
                          <PowerIcon size={13} /> {u.actif ? "Désactiver" : "Réactiver"}
                        </button>
                        <button className="btn sm danger" onClick={() => supprimer(u)}><TrashIcon size={13} /> Suppr</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan="6">Aucun compte</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination page={safePage} limit={LIMIT} total={users.length} onChange={setPage} />
      </div>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
