import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import api, { messageErreur } from "../api";
import ThemeSwitch from "../components/ThemeSwitch";
import {
  UserIcon,
  LockIcon,
  LoginIcon,
  AlertIcon,
  ArrowLeftIcon,
  EyeIcon,
  EyeOffIcon,
} from "../components/Icons";

// Redirection automatique selon le rôle renvoyé par le serveur.
const accueil = (role) => {
  if (role === "admin") return "/admin";
  if (role === "marchandise") return "/marchandise";
  return "/caissier/saisie";
};

// Message laissé par api.js quand la session a expiré.
const lireMessageSession = () => sessionStorage.getItem("loginMessage") || "";

// Formulaire de connexion réservé au personnel de la gare.
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(lireMessageSession);
  const [loading, setLoading] = useState(false);
  const { user, login } = useAuth();
  const toast = useToast();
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
      toast?.succes(`Bienvenue, ${r.data.user.nom || r.data.user.username}`, { titre: "Connexion réussie" });
      navigate(accueil(r.data.user.role));
    } catch (err) {
      const msg = messageErreur(err, "Erreur de connexion");
      setError(msg);
      toast?.erreur(msg, { titre: "Échec de connexion" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="login-logo-box">
              <img
                src="/assets/aistudio/logo_fce_7d432e60.png"
                alt="Logo officiel FCE"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="login-brand-text">
              <h1>Gare FCE Fianarantsoa</h1>
              <p>Espace personnel · Connexion</p>
            </div>
          </div>
          <ThemeSwitch />
        </div>

        {error && <div className="login-error"><AlertIcon size={16} /><span>{error}</span></div>}

        <div className="form-row">
          <label htmlFor="login-username"><UserIcon size={13} /> Identifiant</label>
          <div className="input-icon-wrap">
            <UserIcon size={15} />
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
        </div>
        <div className="form-row">
          <label htmlFor="login-password"><LockIcon size={13} /> Mot de passe</label>
          <div className="input-icon-wrap has-right-btn">
            <LockIcon size={15} />
            <input
              id="login-password"
              className="login-input"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
            </button>
          </div>
        </div>
        <button className="btn login-submit" type="submit" disabled={loading}>
          <LoginIcon size={16} />
          {loading ? "Connexion..." : "Se connecter"}
        </button>

        <div style={{ marginTop: 14, textAlign: "center", fontSize: 13 }}>
          <Link to="/" className="icon-inline">
            <ArrowLeftIcon size={14} /> Retour à la page d'accueil
          </Link>
        </div>

        <div className="login-demo">
          Démo — caissier / caissier123 · marchandise / marchandise123 · admin / admin123
        </div>
      </form>
    </div>
  );
}
