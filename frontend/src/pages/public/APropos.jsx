import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";
import Pagination from "../../components/Pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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

  const galerie = [
    {
      src: "/images/gare-train-quai.jpg",
      alt: "Gare FCE Fianarantsoa avec la locomotive BB 1502 et les voitures voyageurs à quai",
      title: "Gare et rame voyageurs à quai",
      desc: "La locomotive et les voitures FCE stationnées le long du quai principal de Fianarantsoa.",
      span: "md:col-span-3",
      height: "h-64 sm:h-72",
    },
    {
      src: "/images/gare-facade.jpg",
      alt: "Façade architecturale et horloge centrale de la Gare FCE Fianarantsoa",
      title: "Architecture de la gare",
      desc: "La façade emblématique de Fianarantsoa avec sa toiture traditionnelle et son horloge FCE.",
      span: "md:col-span-3",
      height: "h-64 sm:h-72",
    },
    {
      src: "/images/gare-entree-r4.jpg",
      alt: "Voyageurs réunis sous les arcades devant les guichets de la Gare FCE",
      title: "Vie de gare et guichets",
      desc: "L'accueil des voyageurs sous les arcades avant l'enregistrement et l'embarquement.",
      span: "md:col-span-2",
      height: "h-56",
    },
    {
      src: "/images/locomotive-bb247.jpg",
      alt: "Locomotive BB 247 attelée aux voitures voyageurs à quai",
      title: "Matériel de traction FCE",
      desc: "La locomotive BB 247 prête au départ en tête des voitures voyageurs et fourgons.",
      span: "md:col-span-2",
      height: "h-56",
    },
    {
      src: "/images/gare-barriere.jpg",
      alt: "Parvis et barrière d'accès de la Gare FCE Fianarantsoa",
      title: "Parvis de la gare",
      desc: "L'accès principal à la gare historique de Fianarantsoa, point de départ vers Manakara.",
      span: "md:col-span-2",
      height: "h-56",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:px-8 lg:py-10 space-y-8 sm:space-y-12">
      {/* Cadre Hero Glassmorphisme Architectural */}
      <section className="glass-bento-frame">
        <div className="halftone-dots-cobalt pointer-events-none absolute inset-0 opacity-25 dark:opacity-70" aria-hidden="true" />
        <div className="halftone-dots-copper pointer-events-none absolute inset-0 opacity-25 dark:opacity-65" aria-hidden="true" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col justify-between p-5 sm:p-10">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-violet-600 dark:text-violet-300">
                <TrainIcon size={14} />
                <span>À propos · Chemin de fer Fianarantsoa – Côte Est</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl leading-tight">
                Un trait d'union ferroviaire depuis 1936.
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                Inaugurée en 1936, la ligne FCE relie Fianarantsoa, capitale des Hauts Plateaux du
                Betsileo, au port de Manakara sur la côte Est. Sur 163 kilomètres, le train dessert
                les vallées, forêts tropicales et gares rurales qui dépendent quotidiennement de ce
                corridor pour les déplacements et l'approvisionnement.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/reserver">
                  <TicketIcon size={16} /> Réserver un billet
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/login">
                  <LoginIcon size={16} /> Se connecter (Personnel)
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-900/10 dark:border-white/[0.08] bg-white/30 dark:bg-white/[0.015] backdrop-blur-xl flex flex-col items-center justify-center p-5 sm:p-8 text-center">
            <div className="w-full max-w-xs overflow-hidden rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-900/10">
              <img
                src="/images/logo-fce-slogan.jpg"
                alt="Logo officiel FCE — Depuis 1936, Efa Ela Nitaterana ... Sady Mbola Hianteherana"
                className="mx-auto max-h-52 w-auto object-contain"
              />
            </div>
            <div className="mt-4 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Emblème officiel FCE · Depuis 1936
            </div>
          </div>
        </div>
      </section>

      {/* Galerie photographique en verre fumé */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            La gare et ses trains en images
          </h2>
          <p className="text-sm text-muted-foreground">
            Vues de la Gare FCE de Fianarantsoa et du matériel ferroviaire en service sur la ligne.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-6">
          {galerie.map((item) => (
            <Card key={item.src} className={`overflow-hidden flex flex-col ${item.span}`}>
              <div className={`${item.height} overflow-hidden`}>
                <img
                  src={item.src}
                  alt={item.alt}
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
              <CardContent className="p-5 space-y-1">
                <div className="text-base font-bold text-foreground">{item.title}</div>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Gares et zones */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Gares, zones et classes tarifaires
            </h2>
            <p className="text-sm text-muted-foreground">
              Liste active des gares et zones configurées pour la billetterie et la réservation en ligne.
            </p>
          </div>
          <Button asChild>
            <Link to="/reserver">
              Réserver un trajet <ArrowRightIcon size={15} />
            </Link>
          </Button>
        </div>

        {gares.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {pageGares.map((g) => (
                <Card key={g.id} className="p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                      <MapPinIcon size={14} className="text-violet-500 dark:text-violet-400 shrink-0" />
                      <span>{g.nom}</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-violet-600 dark:text-violet-300 shrink-0">{g.code}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {g.zone_numero ? `Zone ${g.zone_numero}${g.zone_nom ? ` · ${g.zone_nom}` : ""}` : "Gare du réseau FCE"}
                  </div>
                </Card>
              ))}
            </div>
            <Pagination page={safePage} limit={LIMIT} total={gares.length} onChange={setPage} />
          </>
        ) : (
          <Card className="p-6 text-sm text-muted-foreground">Chargement des gares du réseau...</Card>
        )}

        {categories.length > 0 && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <LayersIcon size={15} className="text-violet-500 dark:text-violet-400" />
                <span>
                  Catégories disponibles : <strong className="text-foreground">{categories.join(" · ")}</strong>
                </span>
              </div>
              <Link to="/reserver?onglet=suivi" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-300 hover:underline">
                Vérifier une réservation existante <ArrowRightIcon size={14} />
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
