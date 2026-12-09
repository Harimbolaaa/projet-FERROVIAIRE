import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useToast } from "../ToastContext";
import api, { messageErreur } from "../api";
import ThemeSwitch from "../components/ThemeSwitch";
import AuroraBackground from "@/components/AuroraBackground";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
    <div className="relative flex min-h-screen items-center justify-center p-4 sm:p-6">
      <AuroraBackground />

      <div className="glass-bento-frame relative z-10 w-full max-w-[440px]">
        <div className="halftone-dots-cobalt pointer-events-none absolute inset-0 opacity-25 dark:opacity-70" aria-hidden="true" />
        <div className="halftone-dots-copper pointer-events-none absolute inset-0 opacity-25 dark:opacity-65" aria-hidden="true" />

        <div className="relative z-10 p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-md ring-1 ring-slate-900/10">
                <img
                  src="/logo-fce.png"
                  alt="Logo officiel FCE"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-foreground leading-tight">
                  Gare FCE Fianarantsoa
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Espace personnel · Connexion
                </p>
              </div>
            </div>
            <ThemeSwitch />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-600 dark:text-red-300">
              <AlertIcon size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="login-username"><UserIcon size={13} /> Identifiant</Label>
              <div className="relative flex items-center">
                <UserIcon size={15} className="pointer-events-none absolute left-3.5 text-muted-foreground" />
                <Input
                  id="login-username"
                  className="pl-10"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nom d'utilisateur"
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="login-password"><LockIcon size={13} /> Mot de passe</Label>
              <div className="relative flex items-center">
                <LockIcon size={15} className="pointer-events-none absolute left-3.5 text-muted-foreground" />
                <Input
                  id="login-password"
                  className="pl-10 pr-10"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mot de passe"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-slate-900/10 dark:hover:bg-white/10 hover:text-primary transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              <LoginIcon size={16} />
              {loading ? "Connexion..." : "Se connecter"}
            </Button>
          </form>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
            >
              <ArrowLeftIcon size={14} /> Retour à la page d'accueil
            </Link>
          </div>

          <Separator />

          <div className="rounded-xl border border-dashed border-slate-900/15 dark:border-white/12 bg-white/45 dark:bg-white/[0.02] px-3.5 py-2.5 text-[11px] leading-relaxed text-muted-foreground text-center">
            Démo — caissier / caissier123 · marchandise / marchandise123 · admin / admin123
          </div>
        </div>
      </div>
    </div>
  );
}
