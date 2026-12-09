import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { aujourdhui, formatDateFR, formatNombre } from "../../utils/dates";
import {
  TicketIcon,
  ArrowRightIcon,
  MapPinIcon,
  ClockIcon,
  TrainIcon,
  PackageIcon,
  CompassIcon,
  SearchIcon,
} from "../../components/Icons";

export default function Accueil() {
  const [infos, setInfos] = useState({ gares: [], zones: [], tarifs: [] });
  const [dispo, setDispo] = useState(null);
  const dateJour = aujourdhui();

  useEffect(() => {
    api.get("/public/reservations/infos")
      .then((r) => setInfos(r.data))
      .catch(() => {});
    api.get("/public/reservations/disponibilite?date=" + encodeURIComponent(dateJour))
      .then((r) => setDispo(r.data))
      .catch(() => {});
  }, [dateJour]);

  const totalRestantes = dispo ? (dispo.restantes_1ere || 0) + (dispo.restantes_2eme || 0) : null;
  const totalCapacite = dispo ? (dispo.capacite_1ere || 0) + (dispo.capacite_2eme || 0) : null;
  const heureDepart = dispo?.depart?.heure ? dispo.depart.heure.slice(0, 5) : "07:00";
  const categoriesCount = new Set((infos.tarifs || []).map((t) => t.categorie)).size;

  return (
    <div>
      {/* Section Héro */}
      <section className="pub-hero-band">
        <div className="pub-container pub-hero-grid">
          <div className="pub-hero-copy">
            <div className="pub-eyebrow">
              <TrainIcon size={15} />
              <span>Ligne Fianarantsoa – Côte Est · Depuis 1936</span>
            </div>

            <h1 className="pub-h1">
              Voyagez au cœur des Hautes Terres jusqu'à l'océan Indien.
            </h1>

            <p className="pub-lead">
              Bienvenue à la Gare FCE Fianarantsoa. Consultez les disponibilités du jour,
              préparez votre demande de réservation en ligne et retirez votre billet
              directement au guichet.
            </p>

            <div className="pub-cta-row">
              <Link to="/reserver" className="btn pub-btn-lg">
                <TicketIcon size={17} />
                <span>Réserver une place</span>
                <ArrowRightIcon size={16} />
              </Link>
              <Link to="/a-propos" className="btn secondary pub-btn-lg">
                <CompassIcon size={17} />
                <span>À propos de la FCE</span>
              </Link>
            </div>

            <div className="pub-inline-note">
              <MapPinIcon size={14} />
              <span>Fianarantsoa → Manakara · 163 km de liaison ferroviaire</span>
              <span>·</span>
              <Link to="/reserver?onglet=suivi" className="icon-inline">
                <SearchIcon size={13} /> Suivre un dossier
              </Link>
            </div>
          </div>

          <div className="pub-hero-media">
            <div className="pub-hero-photo-wrap">
              <img
                src="/images/gare-train-quai.jpg"
                alt="Gare FCE Fianarantsoa et train voyageurs à quai"
              />
              <div className="pub-photo-scrim">
                <strong>Gare FCE Fianarantsoa</strong>
                <span>Efa Ela Nitaterana … Sady Mbola Hianteherana</span>
              </div>
            </div>
            <div className="pub-hero-meta-bar">
              <div className="pub-hero-meta-cell">
                <small>Départ du jour ({formatDateFR(dateJour)})</small>
                <strong>{heureDepart}</strong>
              </div>
              <div className="pub-hero-meta-cell">
                <small>Places disponibles</small>
                <strong>
                  {totalRestantes !== null
                    ? `${formatNombre(totalRestantes)} / ${formatNombre(totalCapacite)}`
                    : "Chargement..."}
                </strong>
              </div>
              <div className="pub-hero-meta-cell">
                <small>Gares desservies</small>
                <strong>{infos.gares.length ? `${infos.gares.length} gares actives` : "Réseau FCE"}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bande de repères réels */}
      <section className="pub-metrics-strip" aria-label="Repères du réseau">
        <div className="pub-container pub-metrics-grid">
          <div className="pub-metric-item">
            <div className="pub-metric-value">1936</div>
            <div className="pub-metric-label">Année de mise en service de la ligne</div>
          </div>
          <div className="pub-metric-item">
            <div className="pub-metric-value">163 km</div>
            <div className="pub-metric-label">De Fianarantsoa à Manakara</div>
          </div>
          <div className="pub-metric-item">
            <div className="pub-metric-value">
              {infos.gares.length > 0 ? formatNombre(infos.gares.length) : "—"}
            </div>
            <div className="pub-metric-label">Gares et haltes ouvertes à la billetterie</div>
          </div>
          <div className="pub-metric-item">
            <div className="pub-metric-value">
              {categoriesCount > 0 ? formatNombre(categoriesCount) : "—"}
            </div>
            <div className="pub-metric-label">Classes et catégories tarifaires</div>
          </div>
        </div>
      </section>

      {/* Vitrine Services & Photographies */}
      <section className="pub-section">
        <div className="pub-container">
          <div className="pub-section-head">
            <div>
              <h2 className="pub-h2">Un service ferroviaire complet</h2>
              <p className="pub-sub">
                Transport de voyageurs entre les Hauts Plateaux et la côte Est, accompagné d'une
                gestion structurée des réservations et des expéditions de marchandises.
              </p>
            </div>
            <Link to="/reserver" className="btn">
              <TicketIcon size={15} /> Ouvrir la réservation
            </Link>
          </div>

          <div className="pub-showcase-grid">
            <article className="pub-feature-card">
              <div className="pub-card-photo tall">
                <img
                  className="pos-loco"
                  src="/images/locomotive-bb247.jpg"
                  alt="Locomotive FCE BB 247 et voitures voyageurs à quai à Fianarantsoa"
                />
              </div>
              <div className="pub-card-body">
                <h3>Voyageurs & Réservation en ligne</h3>
                <p>
                  Choisissez votre date de voyage, vos gares de départ et d'arrivée ainsi que
                  votre classe (1ère ou 2ème classe). Votre demande génère immédiatement un code
                  de référence et un bon imprimable à présenter au guichet.
                </p>
                <Link to="/reserver" className="pub-card-link">
                  Faire une demande de réservation <ArrowRightIcon size={15} />
                </Link>
              </div>
            </article>

            <div className="pub-showcase-stack">
              <article className="pub-feature-card">
                <div className="pub-card-photo">
                  <img
                    src="/images/gare-entree-r4.jpg"
                    alt="Voyageurs devant les arcades de la Gare FCE Fianarantsoa"
                  />
                </div>
                <div className="pub-card-body">
                  <h3>Accueil en gare & Validation guichet</h3>
                  <p>
                    Les agents de billetterie confirment votre dossier à Fianarantsoa, enregistrent
                    les acomptes et éditent les billets officiels dès votre arrivée en gare.
                  </p>
                  <Link to="/a-propos" className="pub-card-link">
                    Découvrir les gares et zones <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </article>

              <article className="pub-feature-card">
                <div className="pub-card-photo">
                  <img
                    src="/images/gare-facade.jpg"
                    alt="Façade principale et horloge historique de la Gare FCE Fianarantsoa"
                  />
                </div>
                <div className="pub-card-body">
                  <h3 className="icon-inline">
                    <PackageIcon size={18} /> Expéditions & Fret ferroviaire
                  </h3>
                  <p>
                    En parallèle du trafic passagers, la gare assure l'enregistrement des colis,
                    denrées et marchandises à destination de l'ensemble du corridor FCE, avec
                    facturation et suivi d'acheminement.
                  </p>
                  <Link to="/a-propos" className="pub-card-link">
                    En savoir plus sur la ligne <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* Fonctionnement en 3 étapes */}
      <section className="pub-section alt">
        <div className="pub-container">
          <div className="pub-section-head">
            <div>
              <h2 className="pub-h2">Comment réserver votre billet</h2>
              <p className="pub-sub">
                Un parcours direct en trois étapes, sans inscription préalable.
              </p>
            </div>
          </div>

          <div className="pub-steps-grid">
            <div className="pub-step-card">
              <div className="pub-step-num">01 · Choix du trajet</div>
              <h3>Sélectionnez date, gares et classe</h3>
              <p>
                Vérifiez en direct le nombre de places restantes pour le départ souhaité et
                consultez le tarif calculé automatiquement selon la zone.
              </p>
            </div>
            <div className="pub-step-card">
              <div className="pub-step-num">02 · Bon de réservation</div>
              <h3>Obtenez votre référence RES-…</h3>
              <p>
                Dès l'envoi, vous recevez un code unique et un bon imprimable indiquant le trajet,
                le nombre de places et le montant à régler.
              </p>
            </div>
            <div className="pub-step-card">
              <div className="pub-step-num">03 · Suivi & Guichet</div>
              <h3>Retirez votre billet le jour du départ</h3>
              <p>
                Suivez l'avancement de votre dossier à tout moment avec votre référence et votre
                téléphone avant le retrait au guichet FCE.
              </p>
            </div>
          </div>

          <div style={{ marginTop: 28, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
            <div className="hint with-icon">
              <ClockIcon size={15} />
              <span>Vous avez déjà un code RES-… ? Consultez son statut directement en ligne.</span>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to="/reserver" className="btn">
                <TicketIcon size={15} /> Réserver maintenant
              </Link>
              <Link to="/reserver?onglet=suivi" className="btn secondary">
                <SearchIcon size={15} /> Suivre ma réservation
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
