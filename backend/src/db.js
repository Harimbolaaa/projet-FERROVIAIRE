const { PRIX_DEFAUT } = require("./utils/prixDefaut");
const { GRILLE, TYPES } = require("./utils/tarifsMarchandise");
const { Pool, types } = require("pg");
require("dotenv").config();

// Les colonnes DATE restent des chaînes "AAAA-MM-JJ" : sans cela, pg les convertit
// en objet Date et la sérialisation JSON décale le jour selon le fuseau horaire.
types.setTypeParser(1082, (v) => v);

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

async function initSchema() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS zones (
        id SERIAL PRIMARY KEY,
        numero INT NOT NULL,
        nom TEXT
      );
      CREATE TABLE IF NOT EXISTS gares (
        id SERIAL PRIMARY KEY,
        nom TEXT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        zone_id INT REFERENCES zones(id) ON DELETE SET NULL
      );
      CREATE TABLE IF NOT EXISTS tarifs (
        id SERIAL PRIMARY KEY,
        categorie TEXT NOT NULL,
        description TEXT,
        montant NUMERIC(12,2) NOT NULL DEFAULT 0,
        zone_id INT REFERENCES zones(id) ON DELETE SET NULL
      );
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CONSTRAINT users_role_check CHECK (role IN ('caissier','marchandise','admin')),
        nom TEXT
      );
      CREATE TABLE IF NOT EXISTS clients (
        id SERIAL PRIMARY KEY,
        nom TEXT NOT NULL,
        date_naissance DATE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS passagers (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        heure TIME,
        nom_passager TEXT,
        numero_cin TEXT,
        telephone TEXT,
        gare_depart_id INT REFERENCES gares(id) ON DELETE SET NULL,
        gare_arrivee_id INT REFERENCES gares(id) ON DELETE SET NULL,
        zone_id INT REFERENCES zones(id) ON DELETE SET NULL,
        tarif_id INT REFERENCES tarifs(id) ON DELETE SET NULL,
        billet TEXT,
        nombre INT NOT NULL DEFAULT 1,
        montant NUMERIC(12,2) NOT NULL DEFAULT 0,
        caissier_id INT REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS marchandises (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        heure TIME,
        gare_depart_id INT REFERENCES gares(id) ON DELETE SET NULL,
        gare_arrivee_id INT REFERENCES gares(id) ON DELETE SET NULL,
        expediteur_nom TEXT,
        expediteur_tel TEXT,
        destinataire_nom TEXT,
        destinataire_tel TEXT,
        type_marchandise TEXT,
        nature TEXT,
        nombre_colis INT NOT NULL DEFAULT 1,
        town NUMERIC(10,2),
        zone INT,
        poids_kg NUMERIC(10,2),
        montant NUMERIC(12,2) NOT NULL DEFAULT 0,
        statut TEXT NOT NULL DEFAULT 'enregistre' CHECK (statut IN ('enregistre','expedie','arrive','livre')),
        agent_id INT REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // --- Mises à niveau (sans effet si elles ont déjà été appliquées) ---

    // Gares, tarifs et comptes peuvent être désactivés au lieu d'être supprimés,
    // pour ne pas perdre l'historique des ventes qui les utilisent.
    await client.query(`
      ALTER TABLE gares  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE tarifs ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE users  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE zones  ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // Marchandises : type (1ère / 2ème classe), Town et zone (1 à 3), ajoutés après la première version.
    await client.query(`
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS type_marchandise TEXT;
      ALTER TABLE marchandises DROP CONSTRAINT IF EXISTS marchandises_type_marchandise_check;
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS town NUMERIC(10,2);
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS zone INT;
    `);

    // Référentiel du module marchandises (menu Paramètres Marchandises) : types, avec un statut actif / inactif.
    // Les types déjà saisis dans des expéditions sont repris dans la liste.
    await client.query(`
      CREATE TABLE IF NOT EXISTS types_marchandise (id SERIAL PRIMARY KEY, nom TEXT NOT NULL UNIQUE, actif BOOLEAN NOT NULL DEFAULT TRUE);
    `);

    // Factures de marchandises : un client, un trajet, plusieurs articles (lignes = table marchandises).
    // Types (PPN, Carburant...) avec leur TVA, tarif par kg selon type et zone, piqûre (montant fixe).
    await client.query(`
      CREATE TABLE IF NOT EXISTS factures (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        heure TIME,
        client TEXT,
        tel TEXT,
        gare_depart_id INT REFERENCES gares(id) ON DELETE SET NULL,
        gare_arrivee_id INT REFERENCES gares(id) ON DELETE SET NULL,
        zone INT,
        total_ht NUMERIC(14,2) NOT NULL DEFAULT 0,
        total_tva NUMERIC(14,2) NOT NULL DEFAULT 0,
        piqure_taux NUMERIC(6,2) NOT NULL DEFAULT 0,
        piqure NUMERIC(14,2) NOT NULL DEFAULT 0,
        net NUMERIC(14,2) NOT NULL DEFAULT 0,
        agent_id INT REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS factures_date_idx ON factures (date);
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS facture_id INT REFERENCES factures(id) ON DELETE CASCADE;
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS client TEXT;
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS tel TEXT;
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS sigle TEXT;
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS tarif_kg NUMERIC(12,2);
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS tva_taux NUMERIC(5,2);
      ALTER TABLE marchandises ADD COLUMN IF NOT EXISTS tva NUMERIC(14,2);
      CREATE INDEX IF NOT EXISTS marchandises_facture_idx ON marchandises (facture_id);
      ALTER TABLE types_marchandise ADD COLUMN IF NOT EXISTS tva_taux NUMERIC(5,2) NOT NULL DEFAULT 20;
      CREATE TABLE IF NOT EXISTS tarifs_marchandise (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        zone INT NOT NULL,
        tarif_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
        UNIQUE (type, zone)
      );
      CREATE TABLE IF NOT EXISTS parametres_marchandise (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
      INSERT INTO parametres_marchandise (cle, valeur) VALUES ('piqure_taux', '0') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_marchandise (cle, valeur) VALUES ('piqure_montant', '0') ON CONFLICT (cle) DO NOTHING;
    `);
    // Les zones se gèrent dans « Paramètres Marchandises » : la zone n'est plus limitée à 1-3.
    await client.query(`
      ALTER TABLE marchandises DROP CONSTRAINT IF EXISTS marchandises_zone_check;
      ALTER TABLE factures DROP CONSTRAINT IF EXISTS factures_zone_check;
      ALTER TABLE tarifs_marchandise DROP CONSTRAINT IF EXISTS tarifs_marchandise_zone_check;
    `);
    // Types de départ ; les anciens types (1ère / 2ème classe, déjà saisis) sont conservés mais désactivés,
    // une seule fois, à l'arrivée des nouveaux types.
    for (const t of TYPES) {
      await client.query("INSERT INTO types_marchandise (nom) VALUES ($1) ON CONFLICT (nom) DO NOTHING", [t.nom]);
    }
    await client.query(`
      UPDATE types_marchandise SET actif = FALSE
      WHERE nom IN ('1ère classe','2ème classe')
        AND NOT EXISTS (SELECT 1 FROM tarifs_marchandise)`);
    await client.query(`
      INSERT INTO types_marchandise (nom, actif)
        SELECT DISTINCT TRIM(type_marchandise), FALSE FROM marchandises WHERE NULLIF(TRIM(type_marchandise),'') IS NOT NULL
        ON CONFLICT (nom) DO NOTHING`);
    for (const [zone, parType] of Object.entries(GRILLE)) {
      for (const [type, tarif] of Object.entries(parType)) {
        await client.query(
          "INSERT INTO tarifs_marchandise (type, zone, tarif_kg) VALUES ($1,$2,$3) ON CONFLICT (type, zone) DO NOTHING",
          [type, Number(zone), tarif]
        );
      }
    }

    // Rôle « marchandise » : la contrainte des bases déjà installées n'autorise que
    // caissier et admin, et CREATE TABLE IF NOT EXISTS ne la modifie pas. On la recrée.
    await client.query(`
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
      ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('caissier','marchandise','admin'));
    `);

    // Zones en double (l'ancien seed en recréait à chaque lancement) : on garde la
    // plus ancienne de chaque numéro et on y rattache gares, tarifs et ventes.
    await client.query(`
      CREATE TEMP TABLE zones_doublons ON COMMIT DROP AS
        SELECT z.id AS ancien, k.garde
        FROM zones z
        JOIN (SELECT numero, MIN(id) AS garde FROM zones GROUP BY numero) k ON k.numero = z.numero
        WHERE z.id <> k.garde;
      UPDATE gares     g SET zone_id = d.garde FROM zones_doublons d WHERE g.zone_id = d.ancien;
      UPDATE tarifs    t SET zone_id = d.garde FROM zones_doublons d WHERE t.zone_id = d.ancien;
      UPDATE passagers p SET zone_id = d.garde FROM zones_doublons d WHERE p.zone_id = d.ancien;
      DELETE FROM zones z USING zones_doublons d WHERE z.id = d.ancien;
      CREATE UNIQUE INDEX IF NOT EXISTS zones_numero_key ON zones (numero);
    `);

    // Les listes et les statistiques filtrent toujours par date.
    await client.query("CREATE INDEX IF NOT EXISTS passagers_date_idx ON passagers (date)");
    // Le champ « Numéro CIN » est remplacé par « Téléphone » (l'ancienne colonne reste en base, sans être utilisée).
    await client.query("ALTER TABLE passagers ADD COLUMN IF NOT EXISTS telephone TEXT");
    await client.query("CREATE INDEX IF NOT EXISTS passagers_telephone_idx ON passagers (telephone)");
    await client.query("CREATE INDEX IF NOT EXISTS marchandises_date_idx ON marchandises (date)");

    // Grille tarifaire : un prix par catégorie et par zone (zones 1 à 3).
    await appliquerGrilleTarifs(client);

    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  console.log("Schema ready");
}

// Crée, pour chaque catégorie et chaque zone existante, le tarif de la grille FCE s'il manque,
// et renseigne ceux qui sont à 0 Ar. Un prix déjà modifié par l'admin dans Paramètres n'est jamais écrasé.
// (Appelée au démarrage et par le seed, une fois les zones créées.)
async function appliquerGrilleTarifs(db) {
  for (const [categorie, parZone] of Object.entries(PRIX_DEFAUT)) {
    for (const [numero, montant] of Object.entries(parZone)) {
      await db.query(
        `INSERT INTO tarifs (categorie, montant, zone_id)
         SELECT $1, $2, z.id FROM zones z
         WHERE z.numero = $3
           AND NOT EXISTS (SELECT 1 FROM tarifs t WHERE LOWER(t.categorie) = LOWER($1) AND t.zone_id = z.id)`,
        [categorie, montant, Number(numero)]
      );
      await db.query(
        `UPDATE tarifs t SET montant = $2 FROM zones z
         WHERE z.id = t.zone_id AND z.numero = $3 AND LOWER(t.categorie) = LOWER($1) AND t.montant = 0`,
        [categorie, montant, Number(numero)]
      );
    }
  }
}

module.exports = { pool, initSchema, appliquerGrilleTarifs };
