import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { aujourdhui, formatDateFR, formatNombre } from "../../utils/dates";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  TicketIcon,
  ArrowRightIcon,
  MapPinIcon,
  ClockIcon,
  TrainIcon,
  PackageIcon,
  SearchIcon,
} from "../../components/Icons";

const EQUALIZER_BARS = [
  [38, 72, 54, 88, 42, 66, 95, 50, 78, 60, 84],
  [52, 85, 44, 70, 92, 58, 46, 80, 65, 90, 55],
  [45, 62, 88, 52, 74, 94, 48, 70, 82, 56, 68],
  [65, 48, 76, 90, 55, 72, 84, 42, 68, 92, 58],
];

function MiniEqualizer({ pattern = 0 }) {
  const heights = EQUALIZER_BARS[pattern % EQUALIZER_BARS.length];
  return (
    <div className="flex h-6 items-end gap-[3px] opacity-55" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-[2.5px] rounded-full bg-slate-500/50 dark:bg-white/35"
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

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

  const metricRows = [
    {
      label: `DÉPART · ${formatDateFR(dateJour)}`,
      value: heureDepart,
      barGradient: "from-fuchsia-500 via-violet-500 to-purple-600",
      pattern: 0,
    },
    {
      label: "PLACES DISPONIBLES",
      value: totalRestantes !== null ? `${formatNombre(totalRestantes)}/${formatNombre(totalCapacite)}` : "—",
      barGradient: "from-amber-400 via-orange-500 to-amber-700",
      pattern: 1,
    },
    {
      label: "GARES ACTIVES",
      value: infos.gares.length > 0 ? `${formatNombre(infos.gares.length)}` : "—",
      barGradient: "from-sky-400 via-blue-500 to-indigo-600",
      pattern: 2,
    },
    {
      label: "CATÉGORIES & DISTANCE",
      value: categoriesCount > 0 ? `${formatNombre(categoriesCount)} · 163 km` : "163 km",
      barGradient: "from-violet-400 via-indigo-500 to-blue-600",
      pattern: 3,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:px-8 lg:py-10 space-y-8 sm:space-y-10">
      {/* Cadre Glassmorphisme Architectural unifié (fidèle au design de référence) */}
      <section className="glass-bento-frame">
        {/* Trame halftone interne coin supérieur droit & inférieur gauche */}
        <div className="halftone-dots-cobalt pointer-events-none absolute inset-0 opacity-30 dark:opacity-75" aria-hidden="true" />
        <div className="halftone-dots-copper pointer-events-none absolute inset-0 opacity-30 dark:opacity-70" aria-hidden="true" />

        {/* Partie supérieure : Hero Split asymétrique */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
          {/* Colonne gauche : Grand titre + actions pilules */}
          <div className="lg:col-span-7 flex flex-col justify-between p-5 sm:p-10 lg:p-14">
            <div className="space-y-5 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">
                <TrainIcon size={14} />
                <span>Ligne Fianarantsoa – Côte Est · Depuis 1936</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] leading-[1.08]">
                Voyagez au cœur des Hautes Terres jusqu'à l'océan Indien.
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground max-w-md">
                Consultez les disponibilités du jour à la Gare FCE Fianarantsoa, réservez
                votre place en ligne et suivez votre dossier jusqu'au retrait au guichet.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Button asChild size="lg">
                  <Link to="/reserver">
                    <span>Réserver une place</span>
                    <ArrowRightIcon size={16} />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/a-propos">
                    <span>À propos de la FCE</span>
                  </Link>
                </Button>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPinIcon size={13} className="text-violet-500 dark:text-violet-400" />
                Fianarantsoa → Manakara · 163 km
              </span>
              <span>·</span>
              <Link to="/reserver?onglet=suivi" className="inline-flex items-center gap-1 font-semibold text-violet-600 dark:text-violet-300 hover:underline">
                <SearchIcon size={12} /> Suivre un dossier RES-…
              </Link>
            </div>
          </div>

          {/* Colonne droite : Panneau métriques superposées style référence */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-900/10 dark:border-white/[0.08] bg-white/30 dark:bg-white/[0.015] backdrop-blur-xl flex flex-col justify-between">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-900/10 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                DISPONIBILITÉ EN DIRECT
              </span>
              <span className="text-[11px] font-medium text-muted-foreground tabular-nums shrink-0">
                FCE · 1936
              </span>
            </div>

            <div className="divide-y divide-slate-900/10 dark:divide-white/[0.08] flex-1 flex flex-col justify-center">
              {metricRows.map((row) => (
                <div
                  key={row.label}
                  className="relative flex items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-6 transition-colors hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.02]"
                >
                  {/* Fin trait lumineux vertical 2px sur le bord gauche */}
                  <span
                    className={`absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b ${row.barGradient}`}
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {row.label}
                    </div>
                    <MiniEqualizer pattern={row.pattern} />
                  </div>

                  <div className="text-right font-light tracking-tight text-xl sm:text-3xl xl:text-[2.15rem] text-foreground tabular-nums whitespace-nowrap">
                    {row.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Partie inférieure du cadre unifié : Grille 3 colonnes séparée par des hairlines 1px */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 border-t border-slate-900/10 dark:border-white/[0.08] divide-y md:divide-y-0 md:divide-x divide-slate-900/10 dark:divide-white/[0.08]">
          <div className="p-5 sm:p-9 space-y-2.5 bg-gradient-to-tr from-orange-500/10 via-transparent to-transparent dark:from-orange-600/18">
            <h2 className="text-lg font-bold tracking-tight text-foreground leading-snug">
              01 · Choix du trajet et calcul tarifaire automatique
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Sélectionnez votre date de départ, vos gares d'origine et de destination ainsi que votre classe pour voir les places restantes en direct.
            </p>
          </div>

          <div className="p-5 sm:p-9 space-y-2.5">
            <h2 className="text-lg font-bold tracking-tight text-foreground leading-snug">
              02 · Référence RES-… et avance Mobile Money sécurisée
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Validez votre demande avec MVola, Orange Money ou Airtel Money et obtenez immédiatement votre bon de réservation imprimable.
            </p>
          </div>

          <div className="p-5 sm:p-9 space-y-2.5 bg-gradient-to-tl from-violet-600/10 via-transparent to-transparent dark:from-violet-600/18">
            <h2 className="text-lg font-bold tracking-tight text-foreground leading-snug">
              03 · Suivi du dossier et retrait du billet au guichet
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Suivez la confirmation de votre dossier en ligne à tout moment avant de retirer vos billets officiels à la Gare FCE Fianarantsoa.
            </p>
          </div>
        </div>
      </section>

      {/* Galerie Bento asymétrique avec photographies officielles de la Gare FCE */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Un service ferroviaire complet
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Transport de voyageurs entre les Hauts Plateaux et la côte Est, accompagné d'une
              gestion structurée des réservations et des expéditions de marchandises.
            </p>
          </div>
          <Button asChild>
            <Link to="/reserver">
              <TicketIcon size={15} /> Ouvrir la réservation
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7 overflow-hidden flex flex-col">
            <div className="relative h-72 sm:h-96 overflow-hidden">
              <img
                src="/images/gare-train-quai.jpg"
                alt="Gare FCE Fianarantsoa et train voyageurs à quai"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05040d]/85 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <div className="text-base font-bold">Gare FCE Fianarantsoa</div>
                <div className="text-xs text-slate-200/90">
                  Efa Ela Nitaterana … Sady Mbola Hianteherana
                </div>
              </div>
            </div>
            <CardContent className="flex flex-1 flex-col justify-between p-6 sm:p-7">
              <div className="space-y-2.5">
                <h3 className="text-xl font-bold text-foreground">
                  Voyageurs & Réservation en ligne
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Choisissez votre date de voyage, vos gares de départ et d'arrivée ainsi que
                  votre classe (1ère ou 2ème classe). Votre demande génère immédiatement un code
                  de référence et un bon imprimable à présenter au guichet.
                </p>
              </div>
              <Link
                to="/reserver"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:underline"
              >
                Faire une demande de réservation <ArrowRightIcon size={15} />
              </Link>
            </CardContent>
          </Card>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <Card className="overflow-hidden flex-1 flex flex-col">
              <div className="h-48 overflow-hidden">
                <img
                  src="/images/locomotive-bb247.jpg"
                  alt="Locomotive FCE BB 247 et voitures voyageurs à quai à Fianarantsoa"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
              <CardContent className="flex flex-1 flex-col justify-between p-6">
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-foreground">
                    Accueil en gare & Validation guichet
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Les agents de billetterie confirment votre dossier à Fianarantsoa, vérifient
                    les acomptes Mobile Money et éditent vos billets officiels dès votre arrivée.
                  </p>
                </div>
                <Link
                  to="/a-propos"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:underline"
                >
                  Découvrir les gares et zones <ArrowRightIcon size={15} />
                </Link>
              </CardContent>
            </Card>

            <Card className="overflow-hidden flex-1 flex flex-col">
              <div className="h-48 overflow-hidden">
                <img
                  src="/images/gare-facade.jpg"
                  alt="Façade principale et horloge historique de la Gare FCE Fianarantsoa"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
              <CardContent className="flex flex-1 flex-col justify-between p-6">
                <div className="space-y-2">
                  <h3 className="flex items-center gap-2 text-lg font-bold text-foreground">
                    <PackageIcon size={18} className="text-orange-400" />
                    <span>Expéditions & Fret ferroviaire</span>
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    En parallèle du trafic passagers, la gare assure l'enregistrement des colis,
                    denrées et marchandises vers tout le corridor FCE avec suivi et facturation.
                  </p>
                </div>
                <Link
                  to="/a-propos"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:underline"
                >
                  En savoir plus sur la ligne <ArrowRightIcon size={15} />
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Bandeau rapide de suivi */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-7">
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <ClockIcon size={16} className="text-violet-500 dark:text-violet-400 shrink-0" />
          <span>Vous avez déjà un code RES-… ? Consultez son statut directement en ligne.</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild>
            <Link to="/reserver">
              <TicketIcon size={15} /> Réserver maintenant
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/reserver?onglet=suivi">
              <SearchIcon size={15} /> Suivre ma réservation
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
