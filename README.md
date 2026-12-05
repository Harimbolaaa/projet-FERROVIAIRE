# Gare FCE Fianarantsoa — Application de gestion des voyageurs

Application web (backend Express.js + frontend Vite/React + PostgreSQL) pour la gare FCE Fianarantsoa.

## Fonctionnalités

- **Connexion unique** : un seul formulaire (identifiant + mot de passe). Le serveur vérifie le compte et le rôle, et le frontend redirige selon le rôle : caissier → saisie des billets, marchandise → espace marchandises, admin → administration.
- **Profil Caissier** : enregistrement (CRUD) des passagers/réservations (nom, téléphone), bouton Ticket pour revoir le ticket de chaque enregistrement (nom du client inclus), historique, bilan avec graphiques triables, paramètres (gares, zones, tarifs).
- **Profil Administrateur des marchandises** : ajout d'une expédition = une **facture** (un client, un trajet, plusieurs articles : désignation, type PPN / Carburant / Encombrant / Éponge / Divers, sigle, poids). La **zone** se calcule seule à partir des gares (|zone départ − zone arrivée| + 1), le tarif par kg dépend du type et de la zone, la piqûre est une valeur fixe saisie par l'admin (NET À PAYER = TOTAL HT + piqûre). **Aucune TVA** dans cet espace. Chaque article porte un **nombre de colis**, affiché sur la facture. La facture (aperçu, **impression** ou **PDF**) compte 11 lignes par page, avec Facture 2, 3… automatiquement au-delà, et affiche Nombre de colis, TOTAL HT, Piqûre, NET À PAYER (Ar). Historique en consultation seule (filtres date / mois / année), bilan avec un seul histogramme sans montant (poids dans le temps, empilé selon client, gare de départ, gare d'arrivée, zone, type ou désignation, avec filtres sur ces six variables). Historique : bouton « Supprimer » qui purge tout l'historique (double confirmation). Pas de menu Paramètres. Les anciennes expéditions restent visibles dans l'historique.
- **Admin — menu « Paramètres Marchandises »** (admin seulement) : zones (ajout, modification, désactivation, suppression), gares, types de marchandise (statut Actif / Inactif, sans TVA), grille des tarifs par kg (type × zone active), piqûre (montant fixe en Ar).
- **Profil Admin** : menu **Bilan voyageurs** (un seul histogramme dans le temps, par jour / mois / année : montant par gare de départ, gare d'arrivée, zone et catégorie, côte à côte ou une variable à la fois, avec filtres sur ces quatre variables), menu **Paramètres Voyageurs**, statistiques complètes (journalier, mensuel, semestriel, annuel, plage manuelle), export Excel / PDF, paramètres, gestion des comptes, et menus **Statistiques Voyageurs** et **Statistiques Marchandises** (même principe : période obligatoire, impression, export PDF et Excel) et **Bilan Marchandises** en lecture seule (histogramme unique dans le temps (jour / mois / année) : poids empilé selon gare de départ, gare d'arrivée, zone, désignation ou type, courbe du montant, filtres sur toutes ces variables) (avec filtre par caissier).
- Plusieurs comptes par profil : chaque vente ou expédition garde le nom du compte qui l'a saisie.
- Thème clair / sombre / automatique.

### Calcul du prix

- La zone d'un trajet est calculée à partir des zones des deux gares : `|zone départ − zone arrivée| + 1`.
- Dans Paramètres, un tarif donne le prix unitaire d'une catégorie pour une zone. Un tarif « Global » (sans zone) sert pour les zones qui n'ont pas de prix propre.
- Prix par défaut : si aucun prix n'est renseigné dans Paramètres (tarif absent ou à 0 Ar), le montant est calculé à partir de `backend/src/utils/prixDefaut.js` (prix par catégorie et par zone, à remplir une fois avec la grille FCE). La 2ème classe vaut automatiquement la 1ère classe moins 5 000 Ar. Un prix saisi dans Paramètres passe toujours avant.
- À la saisie, le montant est proposé automatiquement (`prix × nombre de passagers`) et reste modifiable.
- Une gare, un tarif ou un compte déjà utilisé dans des ventes se **désactive** au lieu de se supprimer, pour garder l'historique.

## Prérequis

- Node.js 18+
- PostgreSQL 14+ (service démarré)

## Installation

### 1. Base de données

Créer un utilisateur et une base :

```sql
CREATE USER gare WITH PASSWORD 'garepass';
CREATE DATABASE gare_fce OWNER gare;
GRANT ALL PRIVILEGES ON DATABASE gare_fce TO gare;
```

### 2. Backend

```bash
cd backend
npm install
# configurer backend/.env (voir .env.example)
npm run seed   # crée le schéma si besoin, puis les zones, gares, catégories et comptes de démonstration
npm start
```

Le backend crée le schéma automatiquement au démarrage (port 4000). Le seed peut être relancé sans créer de doublons.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev     # dev sur http://localhost:5173
# ou
npm run build   # build servi par le backend sur http://localhost:4000
```

## Comptes de démonstration

| Identifiant | Mot de passe | Rôle |
| --- | --- | --- |
| `caissier` | `caissier123` | Caissier |
| `marchandise` | `marchandise123` | Administrateur des marchandises |
| `admin` | `admin123` | Admin |

Les autres comptes se créent depuis le menu **Utilisateurs** de l'admin (rôles : Caissier, Administrateur des marchandises, Admin).

### Droits d'accès

| Route API | Rôles autorisés |
| --- | --- |
| `/api/passagers`, `/api/stats` | caissier, admin |
| `/api/tarifs`, `/api/zones` (lecture) | caissier, admin |
| `/api/tarifs`, `/api/zones` (écriture) | admin |
| `/api/gares` (lecture) | caissier, marchandise, admin |
| `/api/gares` (écriture) | admin |
| `/api/marchandises` (lecture et bilan) | marchandise, admin |
| `/api/factures` (lecture) | marchandise, admin |
| `/api/factures` (ajout, modification, suppression) | marchandise |
| `/api/parametre-marchandise` (tarifs par kg, piqûre fixe) | admin |
| `/api/types-marchandise` (lecture) | marchandise, admin |
| `/api/types-marchandise` (écriture) | admin |
| `/api/users` | admin |

La route `POST /api/auth/register` a été supprimée (elle permettait de créer un compte sans être connecté).

## Mise à jour d'une installation existante

```bash
cd backend && npm install && npm run seed   # met la base à niveau et ajoute la gare de Fianarantsoa
cd ../frontend && npm install && npm run build
cd ../backend && npm start
```

La base est mise à niveau automatiquement au démarrage du backend (aucune donnée n'est supprimée) :
colonnes `actif`, fusion des zones en double, index, table `marchandises` et nouvelle contrainte de rôle (`marchandise`).

## Lancement rapide (production locale)

1. Démarrer PostgreSQL.
2. `cd backend && npm start`
3. Ouvrir http://localhost:4000

(Assurez-vous d'avoir lancé `npm run build` dans frontend au moins une fois.)
## Tarifs des billets voyageurs

Le montant d'un billet n'est jamais saisi : il se calcule (prix unitaire × nombre de passagers) dès que la zone du trajet (déduite des gares) et la catégorie sont connues. Grille initiale, créée au démarrage du backend et par `npm run seed` (un prix déjà modifié par l'admin n'est jamais écrasé) :

| Catégorie | Zone 1 | Zone 2 | Zone 3 |
| --- | --- | --- | --- |
| 1ère classe | 12 500 | 20 000 | 30 000 |
| Réservation résident | 20 000 | 30 000 | 50 000 |
| Réservation non résident | 70 000 | 80 000 | 90 000 |

La page **Paramètres** (zones, gares, tarifs) est réservée à l'admin : le caissier n'y a plus accès, mais garde Ajout, Historique et Bilan.


Le logo de la facture se dépose dans `frontend/public/logo-fce.png` (cartouche « FCE » par défaut). La mise en page suit un modèle FCE standard et sera ajustée sur la photo du modèle officiel.
