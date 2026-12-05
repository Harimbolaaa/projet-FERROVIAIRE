import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import api, { messageErreur } from "../api";

// Redirection automatique selon le rôle renvoyé par le serveur.
const accueil = (role) => {
  if (role === "admin") return "/admin";
  if (role === "marchandise") return "/marchandise";
  return "/caissier/saisie";
};

// Message laissé par api.js quand la session a expiré.
const lireMessageSession = () => sessionStorage.getItem("loginMessage") || "";

// Un seul formulaire de connexion : identifiant + mot de passe, vérifiés par le serveur.
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(lireMessageSession);
  const [loading, setLoading] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { sessionStorage.removeItem("loginMessage"); }, []);

  // Déjà connecté : inutile de repasser par le formulaire.
  if (user) return <Navigate to={accueil(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await api.post("/auth/login", { username, password });
      login(r.data.token, r.data.user);
      navigate(accueil(r.data.user.role));
    } catch (err) {
      setError(messageErreur(err, "Erreur de connexion"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <div className="login-brand-badge">FCE</div>
          <div className="login-brand-text">
            <h1>Gare FCE Fianarantsoa</h1>
            <p>Connexion</p>
          </div>
        </div>

        {error && <div className="login-error">{error}</div>}

        <div className="form-row">
          <label htmlFor="login-username">Identifiant</label>
          <input
            id="login-username"
            className="login-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Nom d'utilisateur"
            autoComplete="username"
            autoFocus
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="login-password">Mot de passe</label>
          <input
            id="login-password"
            className="login-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            autoComplete="current-password"
            required
          />
        </div>
        <button className="btn login-submit" type="submit" disabled={loading}>
          {loading ? "Connexion..." : "Se connecter"}
        </button>

        <div className="login-demo">
          Démo — caissier / caissier123 · marchandise / marchandise123 · admin / admin123
        </div>
      </form>
    </div>
  );
}
