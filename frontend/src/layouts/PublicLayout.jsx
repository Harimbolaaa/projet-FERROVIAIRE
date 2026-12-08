import { useState } from "react";
import { Outlet, NavLink, Link } from "react-router-dom";
import ThemeSwitch from "../components/ThemeSwitch";
import ClientMessenger from "../components/ClientMessenger";
import {
  HomeIcon,
  CompassIcon,
  TicketIcon,
  LoginIcon,
  MenuIcon,
  XIcon,
  MapPinIcon,
} from "../components/Icons";

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  const fermerMenu = () => setMenuOpen(false);

  return (
    <div className="pub-shell">
      <header className="pub-header">
        <div className="pub-container pub-header-inner">
          <Link to="/" className="pub-brand" onClick={fermerMenu}>
            <span className="pub-logo-chip">
              <img
                src="/assets/aistudio/logo_fce_7d432e60.png"
                alt="Logo officiel FCE depuis 1936"
                referrerPolicy="no-referrer"
              />
            </span>
            <span className="pub-brand-name">Gare FCE</span>
          </Link>

          <nav className="pub-nav" aria-label="Navigation principale">
            <NavLink to="/" end className={({ isActive }) => (isActive ? "pub-nav-link active" : "pub-nav-link")}>
              <HomeIcon size={15} />
              <span>Accueil</span>
            </NavLink>
            <NavLink to="/a-propos" className={({ isActive }) => (isActive ? "pub-nav-link active" : "pub-nav-link")}>
              <CompassIcon size={15} />
              <span>À propos</span>
            </NavLink>
            <NavLink to="/reserver" className={({ isActive }) => (isActive ? "pub-nav-link active" : "pub-nav-link")}>
              <TicketIcon size={15} />
              <span>Réservation</span>
            </NavLink>
          </nav>

          <div className="pub-actions">
            <ThemeSwitch />
            <Link to="/login" className="btn pub-login-btn">
              <LoginIcon size={15} />
              <span>Se connecter</span>
            </Link>
            <button
              type="button"
              className="pub-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="pub-mobile-nav">
            <div className="pub-container pub-mobile-nav-inner">
              <NavLink to="/" end onClick={fermerMenu} className={({ isActive }) => (isActive ? "pub-mobile-link active" : "pub-mobile-link")}>
                <HomeIcon size={16} /> Accueil
              </NavLink>
              <NavLink to="/a-propos" onClick={fermerMenu} className={({ isActive }) => (isActive ? "pub-mobile-link active" : "pub-mobile-link")}>
                <CompassIcon size={16} /> À propos
              </NavLink>
              <NavLink to="/reserver" onClick={fermerMenu} className={({ isActive }) => (isActive ? "pub-mobile-link active" : "pub-mobile-link")}>
                <TicketIcon size={16} /> Réservation
              </NavLink>
              <Link to="/login" onClick={fermerMenu} className="btn" style={{ width: "100%", marginTop: 6 }}>
                <LoginIcon size={16} /> Se connecter
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="pub-main">
        <Outlet />
      </main>

      <footer className="pub-footer">
        <div className="pub-container pub-footer-inner">
          <div className="pub-footer-brand">
            <span className="pub-logo-chip sm">
              <img
                src="/assets/aistudio/logo_fce_7d432e60.png"
                alt="Logo FCE"
                referrerPolicy="no-referrer"
              />
            </span>
            <div>
              <div className="pub-footer-title">Gare FCE Fianarantsoa</div>
              <div className="pub-footer-motto">
                Depuis 1936 · Efa Ela Nitaterana … Sady Mbola Hianteherana
              </div>
            </div>
          </div>

          <div className="pub-footer-links">
            <Link to="/">Accueil</Link>
            <Link to="/a-propos">À propos</Link>
            <Link to="/reserver">Réservation</Link>
            <Link to="/login">Se connecter</Link>
          </div>

          <div className="pub-footer-meta">
            <MapPinIcon size={14} />
            <span>Fianarantsoa – Manakara · Côte Est, Madagascar</span>
          </div>
        </div>
      </footer>
      <ClientMessenger />
    </div>
  );
}
