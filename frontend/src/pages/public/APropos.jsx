import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import Pagination from "../../components/Pagination";
import {
  TicketIcon,
  MapPinIcon,
  TrainIcon,
  LoginIcon,
  ArrowRightIcon,
  LayersIcon,
} from "../../components/Icons";

const LIMIT = 15;

export default function APropos() {
  const [infos, setInfos] = useState({ gares: [], zones: [], tarifs: [] });
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get("/public/reservations/infos")
      .then((r) => setInfos(r.data))
      .catch(() => {});
  }, []);

  const categories = Array.from(new Set((infos.tarifs || []).map((t) => t.categorie)));
  const gares = infos.gares || [];
  const safePage = Math.min(page, Math.max(1, Math.ceil(gares.length / LIMIT)));
  const pageGares = gares.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  return (
    <div>
      {/* En-tête À propos avec emblème FCE */}
      <section className="pub-about-hero">
        <div className="pub-container pub-about-hero-grid">
          <div>
            <div className="pub-eyebrow">
              <TrainIcon size={15} />
              <span>À propos · Chemin de fer Fianarantsoa – Côte Est</span>
            </div>
            <h1 className="pub-h1" style={{ fontSize: "clamp(1.85rem, 3vw, 2.55rem)" }}>
              Un trait d'union ferroviaire depuis 1936.
            </h1>
            <p className="pub-lead" style={{ marginBottom: 18 }}>
              Inaugurée en 1936, la ligne FCE relie Fianarantsoa, capitale des Hauts Plateaux du
              Betsileo, au port de Manakara sur la côte Est. Sur 163 kilomètres, le train dessert
              les vallées, forêts tropicales et gares rurales qui dépendent quotidiennement de ce
              corridor pour les déplacements et l'approvisionnement.
            </p>
            <div className="pub-cta-row" style={{ marginBottom: 0 }}>
              <Link to="/reserver" className="btn pub-btn-lg">
                <TicketIcon size={16} /> Réserver un billet
              </Link>
              <Link to="/login" className="btn secondary pub-btn-lg">
                <LoginIcon size={16} /> Se connecter (Personnel)
              </Link>
            </div>
          </div>

          <div className="pub-emblem-panel">
            <img
              src="/assets/aistudio/logo_fce_7d432e60.png"
              alt="Logo officiel FCE — Depuis 1936, Efa Ela Nitaterana ... Sady Mbola Hianteherana"
              referrerPolicy="no-referrer"
            />
            <div className="pub-emblem-caption">
              Emblème officiel FCE · Depuis 1936
            </div>
          </div>
        </div>
      </section>

      {/* Galerie photographique FCE */}
      <section className="pub-section">
        <div className="pub-container">
          <div className="pub-section-head">
            <div>
              <h2 className="pub-h2">La gare et ses trains en images</h2>
              <p className="pub-sub">
                Vues de la Gare FCE de Fianarantsoa et du matériel ferroviaire en service sur la ligne.
              </p>
            </div>
          </div>

          <div className="pub-gallery-grid">
            <figure className="pub-gallery-card">
              <div className="pub-gallery-photo">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-06_at_08.10.27_578db7c1.jpeg"
                  alt="Façade architecturale et horloge centrale de la Gare FCE Fianarantsoa"
                  referrerPolicy="no-referrer"
                />
              </div>
              <figcaption>
                <strong>Architecture de la gare</strong>
                La façade emblématique de Fianarantsoa avec sa toiture traditionnelle et son horloge FCE.
              </figcaption>
            </figure>

            <figure className="pub-gallery-card">
              <div className="pub-gallery-photo">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-06_at_08.10.28__1__1694d594.jpeg"
                  alt="Voyageurs réunis sous les arcades devant les guichets de la Gare FCE"
                  referrerPolicy="no-referrer"
                />
              </div>
              <figcaption>
                <strong>Vie de gare et guichets</strong>
                L'accueil des voyageurs sous les arcades avant l'enregistrement et l'embarquement.
              </figcaption>
            </figure>

            <figure className="pub-gallery-card">
              <div className="pub-gallery-photo">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-06_at_08.10.28_c07caeaf.jpeg"
                  alt="Locomotive BB 247 attelée aux voitures voyageurs à quai"
                  referrerPolicy="no-referrer"
                />
              </div>
              <figcaption>
                <strong>Matériel de traction FCE</strong>
                La locomotive BB 247 prête au départ en tête des voitures voyageurs et fourgons.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Gares et zones desservies (données réelles) */}
      <section className="pub-section alt">
        <div className="pub-container">
          <div className="pub-section-head">
            <div>
              <h2 className="pub-h2">Gares, zones et classes tarifaires</h2>
              <p className="pub-sub">
                Liste active des gares et zones configurées pour la billetterie et la réservation en ligne.
              </p>
            </div>
            <Link to="/reserver" className="btn">
              Réserver un trajet <ArrowRightIcon size={15} />
            </Link>
          </div>

          {gares.length > 0 ? (
            <>
              <div className="pub-stations-grid">
                {pageGares.map((g) => (
                  <div key={g.id} className="pub-station-card">
                    <div className="pub-station-top">
                      <span className="pub-station-name icon-inline">
                        <MapPinIcon size={14} /> {g.nom}
                      </span>
                      <span className="pub-station-code">{g.code}</span>
                    </div>
                    <div className="pub-station-zone">
                      {g.zone_numero ? `Zone ${g.zone_numero}${g.zone_nom ? ` · ${g.zone_nom}` : ""}` : "Gare du réseau FCE"}
                    </div>
                  </div>
                ))}
              </div>
              <Pagination page={safePage} limit={LIMIT} total={gares.length} onChange={setPage} />
            </>
          ) : (
            <p className="hint">Chargement des gares du réseau...</p>
          )}

          {categories.length > 0 && (
            <div style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
              <div className="hint with-icon">
                <LayersIcon size={15} />
                <span>
                  Catégories disponibles : <strong>{categories.join(" · ")}</strong>
                </span>
              </div>
              <Link to="/reserver?onglet=suivi" className="pub-card-link" style={{ marginTop: 0, paddingTop: 0 }}>
                Vérifier une réservation existante <ArrowRightIcon size={14} />
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
