import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import { aujourdhui, formatDateFR, formatNombre } from "../../utils/dates";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12 space-y-10">
      {/* Bento Hero Section */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <Card className="lg:col-span-6 flex flex-col justify-between p-7 sm:p-9">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
              <TrainIcon size={15} />
              <span>Ligne Fianarantsoa – Côte Est · Depuis 1936</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl xl:text-[2.65rem] leading-[1.12]">
              Voyagez au cœur des Hautes Terres jusqu'à l'océan Indien.
            </h1>

            <p className="text-base leading-relaxed text-muted-foreground">
              Bienvenue à la Gare FCE Fianarantsoa. Consultez les disponibilités du jour,
              préparez votre demande de réservation en ligne et retirez votre billet
              directement au guichet.
            </p>
          </div>

          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/reserver">
                  <TicketIcon size={17} />
                  <span>Réserver une place</span>
                  <ArrowRightIcon size={16} />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/a-propos">
                  <CompassIcon size={17} />
                  <span>À propos de la FCE</span>
                </Link>
              </Button>
            </div>

            <Separator />

            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
              <MapPinIcon size={14} className="text-primary" />
              <span>Fianarantsoa → Manakara · 163 km de liaison ferroviaire</span>
              <span>·</span>
              <Link to="/reserver?onglet=suivi" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                <SearchIcon size={13} /> Suivre un dossier
              </Link>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-6 overflow-hidden p-2.5 flex flex-col justify-between">
          <div className="relative h-72 sm:h-80 lg:h-[22rem] w-full overflow-hidden rounded-[1.25rem]">
            <img
              src="/images/gare-train-quai.jpg"
              alt="Gare FCE Fianarantsoa et train voyageurs à quai"
              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 text-white">
              <div className="text-lg font-bold tracking-tight">Gare FCE Fianarantsoa</div>
              <div className="text-xs text-slate-200/90">
                Efa Ela Nitaterana … Sady Mbola Hianteherana
              </div>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white/60 dark:bg-white/5 px-4 py-3 backdrop-blur-md">
              <div className="text-[11px] font-medium text-muted-foreground">
                Départ du jour ({formatDateFR(dateJour)})
              </div>
              <div className="mt-1 text-lg font-extrabold text-foreground tabular-nums">
                {heureDepart}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white/60 dark:bg-white/5 px-4 py-3 backdrop-blur-md">
              <div className="text-[11px] font-medium text-muted-foreground">
                Places disponibles
              </div>
              <div className="mt-1 text-lg font-extrabold text-primary tabular-nums">
                {totalRestantes !== null
                  ? `${formatNombre(totalRestantes)} / ${formatNombre(totalCapacite)}`
                  : "Chargement..."}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white/60 dark:bg-white/5 px-4 py-3 backdrop-blur-md">
              <div className="text-[11px] font-medium text-muted-foreground">
                Gares desservies
              </div>
              <div className="mt-1 text-lg font-extrabold text-foreground tabular-nums">
                {infos.gares.length ? `${infos.gares.length} gares actives` : "Réseau FCE"}
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* Bento Metrics Strip */}
      <section aria-label="Repères du réseau" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="text-3xl font-extrabold tracking-tight text-primary tabular-nums">1936</div>
          <div className="mt-1.5 text-xs font-medium text-muted-foreground">
            Année de mise en service de la ligne
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums">163 km</div>
          <div className="mt-1.5 text-xs font-medium text-muted-foreground">
            De Fianarantsoa à Manakara
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
            {infos.gares.length > 0 ? formatNombre(infos.gares.length) : "—"}
          </div>
          <div className="mt-1.5 text-xs font-medium text-muted-foreground">
            Gares et haltes ouvertes à la billetterie
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-3xl font-extrabold tracking-tight text-orange-600 dark:text-orange-400 tabular-nums">
            {categoriesCount > 0 ? formatNombre(categoriesCount) : "—"}
          </div>
          <div className="mt-1.5 text-xs font-medium text-muted-foreground">
            Classes et catégories tarifaires
          </div>
        </Card>
      </section>

      {/* Asymmetric Showcase Bento Grid */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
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
            <div className="h-72 sm:h-96 overflow-hidden">
              <img
                src="/images/locomotive-bb247.jpg"
                alt="Locomotive FCE BB 247 et voitures voyageurs à quai à Fianarantsoa"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
              />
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
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Faire une demande de réservation <ArrowRightIcon size={15} />
              </Link>
            </CardContent>
          </Card>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <Card className="overflow-hidden flex-1 flex flex-col">
              <div className="h-48 overflow-hidden">
                <img
                  src="/images/gare-entree-r4.jpg"
                  alt="Voyageurs devant les arcades de la Gare FCE Fianarantsoa"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
              <CardContent className="flex flex-1 flex-col justify-between p-6">
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-foreground">
                    Accueil en gare & Validation guichet
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Les agents de billetterie confirment votre dossier à Fianarantsoa, enregistrent
                    les acomptes et éditent les billets officiels dès votre arrivée en gare.
                  </p>
                </div>
                <Link
                  to="/a-propos"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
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
                    <PackageIcon size={18} className="text-orange-500" />
                    <span>Expéditions & Fret ferroviaire</span>
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    En parallèle du trafic passagers, la gare assure l'enregistrement des colis,
                    denrées et marchandises à destination de l'ensemble du corridor FCE, avec
                    facturation et suivi d'acheminement.
                  </p>
                </div>
                <Link
                  to="/a-propos"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  En savoir plus sur la ligne <ArrowRightIcon size={15} />
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 3-Step Bento Grid */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Comment réserver votre billet
          </h2>
          <p className="text-sm text-muted-foreground">
            Un parcours direct en trois étapes, sans inscription préalable.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-6 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-primary">
              01 · Choix du trajet
            </div>
            <h3 className="text-lg font-bold text-foreground">
              Sélectionnez date, gares et classe
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Vérifiez en direct le nombre de places restantes pour le départ souhaité et
              consultez le tarif calculé automatiquement selon la zone.
            </p>
          </Card>

          <Card className="p-6 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-primary">
              02 · Bon de réservation
            </div>
            <h3 className="text-lg font-bold text-foreground">
              Obtenez votre référence RES-…
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Dès l'envoi, vous recevez un code unique et un bon imprimable indiquant le trajet,
              le nombre de places et le montant à régler.
            </p>
          </Card>

          <Card className="p-6 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-primary">
              03 · Suivi & Guichet
            </div>
            <h3 className="text-lg font-bold text-foreground">
              Retirez votre billet le jour du départ
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Suivez l'avancement de votre dossier à tout moment avec votre référence et votre
              téléphone avant le retrait au guichet FCE.
            </p>
          </Card>
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ClockIcon size={16} className="text-primary shrink-0" />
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
      </section>
    </div>
  );
}
