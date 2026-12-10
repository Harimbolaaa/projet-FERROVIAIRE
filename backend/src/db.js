const { PRIX_DEFAUT } = require("./utils/prixDefaut");
const { GRILLE, TYPES, DESIGNATIONS_DEFAUT } = require("./utils/tarifsMarchandise");
const { createMockDb } = require("./mockDb");
const { Pool, types } = require("pg");
require("dotenv").config();

// Les colonnes DATE restent des chaînes "AAAA-MM-JJ" : sans cela, pg les convertit
// en objet Date et la sérialisation JSON décale le jour selon le fuseau horaire.
types.setTypeParser(1082, (v) => v);

function isLocalDbTarget() {
  const url = process.env.DATABASE_URL || "";
  const host = process.env.DB_HOST || "";
  if (url) {
    try {
      const parsed = new URL(url);
      return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    } catch {
      return false;
    }
  }
  return host === "localhost" || host === "127.0.0.1";
}

function buildPgSslConfig() {
  const pgSslMode = (process.env.PGSSLMODE || "").toLowerCase();
  const dbSsl = (process.env.DB_SSL || "").toLowerCase();
  if (pgSslMode === "disable" || dbSsl === "false" || dbSsl === "0") {
    return false;
  }
  if (dbSsl === "true" || dbSsl === "1") {
    return { rejectUnauthorized: false };
  }
  if (process.env.DATABASE_URL || process.env.DYNO || process.env.NODE_ENV === "production") {
    return isLocalDbTarget() ? false : { rejectUnauthorized: false };
  }
  return false;
}

const hasPgConfig = Boolean(process.env.DATABASE_URL || process.env.DB_HOST);
let usingMockDb = !hasPgConfig;

let activePool = hasPgConfig
  ? new Pool(
      process.env.DATABASE_URL
        ? {
            connectionString: process.env.DATABASE_URL,
            ssl: buildPgSslConfig(),
            connectionTimeoutMillis: 10000,
          }
        : {
            host: process.env.DB_HOST,
            port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            ssl: buildPgSslConfig(),
            connectionTimeoutMillis: 10000,
          }
    )
  : createMockDb();

if (hasPgConfig && typeof activePool.on === "function") {
  activePool.on("error", (err) => {
    console.error("[PostgreSQL] Erreur inattendue sur le pool :", err.message);
  });
}

const pool = {
  query: (...args) => activePool.query(...args),
  connect: (...args) => activePool.connect(...args),
  end: (...args) => (typeof activePool.end === "function" ? activePool.end(...args) : Promise.resolve()),
};

function getDbInfo() {
  return {
    type: usingMockDb ? "memory" : "postgres",
    persistent: !usingMockDb,
  };
}

async function initSchema() {
  if (!hasPgConfig) {
    usingMockDb = true;
    console.warn("[Base de données] PostgreSQL non configuré (DATABASE_URL/DB_HOST absent) — mode mémoire temporaire actif.");
    return;
  }
  let client;
  try {
    client = await activePool.connect();
  } catch (err) {
    if (process.env.ALLOW_MOCK_FALLBACK === "true") {
      console.warn("[Base de données] PostgreSQL inaccessible (" + err.message + ") — bascule sur la base en mémoire.");
      activePool = createMockDb();
      usingMockDb = true;
      return;
    }
    console.error("[PostgreSQL] Connexion impossible :", err.message);
    console.error("[PostgreSQL] Vérifiez DATABASE_URL (et SSL) dans vos variables d'environnement.");
    throw err;
  }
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
      INSERT INTO parametres_marchandise (cle, valeur) VALUES ('piqure_montant', '1000') ON CONFLICT (cle) DO NOTHING;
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
      await client.query(
        "INSERT INTO types_marchandise (nom, tva_taux) VALUES ($1,$2) ON CONFLICT (nom) DO NOTHING",
        [t.nom, t.tva_taux ?? 20]
      );
    }
    const tvaInit = await client.query("SELECT valeur FROM parametres_marchandise WHERE cle='tva_rules_v1'");
    if (!tvaInit.rows.length) {
      await client.query("UPDATE types_marchandise SET tva_taux = 0 WHERE LOWER(nom) = 'carburant'");
      await client.query("UPDATE types_marchandise SET tva_taux = 20 WHERE LOWER(nom) IN ('ppn','encombrant','éponge','eponge')");
      await client.query("UPDATE parametres_marchandise SET valeur = '1000' WHERE cle = 'piqure_montant' AND (valeur = '0' OR valeur = '')");
      await client.query("INSERT INTO parametres_marchandise (cle, valeur) VALUES ('tva_rules_v1', '1') ON CONFLICT (cle) DO NOTHING");
    }
    const garesZonesInit = await client.query("SELECT valeur FROM parametres_marchandise WHERE cle='gares_zones_v1'");
    if (!garesZonesInit.rows.length) {
      await client.query("UPDATE gares SET nom = 'Amboanjobe' WHERE UPPER(code) = 'ABJ' AND LOWER(nom) = 'amboanjombe'");
      await client.query("UPDATE gares SET code = 'MHB' WHERE LOWER(nom) = 'mahabako' AND UPPER(code) = 'MBK' AND NOT EXISTS (SELECT 1 FROM gares x WHERE UPPER(x.code) = 'MHB')");
      const zonesGares = [
        { code: "FIA", zone: 1 }, { code: "VHM", zone: 1 }, { code: "SBV", zone: 1 }, { code: "APT", zone: 1 }, { code: "RNM", zone: 1 }, { code: "ADV", zone: 1 },
        { code: "MDR", zone: 2 }, { code: "TLG", zone: 2 }, { code: "ABJ", zone: 2 }, { code: "MPT", zone: 2 }, { code: "ION", zone: 2 },
        { code: "MHB", zone: 3 }, { code: "FNB", zone: 3 },
      ];
      for (const g of zonesGares) {
        await client.query(
          "UPDATE gares SET zone_id = (SELECT id FROM zones WHERE numero=$2 ORDER BY id LIMIT 1) WHERE UPPER(code)=$1 AND EXISTS (SELECT 1 FROM zones WHERE numero=$2)",
          [g.code, g.zone]
        );
      }
      await client.query("INSERT INTO parametres_marchandise (cle, valeur) VALUES ('gares_zones_v1', '1') ON CONFLICT (cle) DO NOTHING");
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

    // Gestion des clients, départs/capacités et réservations.
    await client.query(`
      ALTER TABLE clients ADD COLUMN IF NOT EXISTS telephone TEXT;
      ALTER TABLE clients ADD COLUMN IF NOT EXISTS numero_cin TEXT;
      ALTER TABLE clients ADD COLUMN IF NOT EXISTS email TEXT;
      ALTER TABLE clients ADD COLUMN IF NOT EXISTS type_client TEXT NOT NULL DEFAULT 'resident';
      ALTER TABLE clients ADD COLUMN IF NOT EXISTS notes TEXT;
      CREATE INDEX IF NOT EXISTS clients_telephone_idx ON clients (telephone);

      ALTER TABLE passagers ADD COLUMN IF NOT EXISTS client_id INT REFERENCES clients(id) ON DELETE SET NULL;

      CREATE TABLE IF NOT EXISTS parametres_voyageurs (
        cle TEXT PRIMARY KEY,
        valeur TEXT NOT NULL
      );
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('capacite_1ere_defaut', '32') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('capacite_2eme_defaut', '80') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('delai_expiration_heures', '24') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('numero_mvola', '034 00 000 00') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('numero_orange_money', '032 00 000 00') ON CONFLICT (cle) DO NOTHING;
      INSERT INTO parametres_voyageurs (cle, valeur) VALUES ('numero_airtel_money', '033 00 000 00') ON CONFLICT (cle) DO NOTHING;

      CREATE TABLE IF NOT EXISTS departs (
        id SERIAL PRIMARY KEY,
        date DATE NOT NULL,
        heure TIME NOT NULL DEFAULT '07:00',
        sens TEXT NOT NULL DEFAULT 'Fianarantsoa → Manakara',
        capacite_1ere INT NOT NULL DEFAULT 32,
        capacite_2eme INT NOT NULL DEFAULT 80,
        statut TEXT NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert','complet','annule','parti')),
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS departs_date_idx ON departs (date);

      CREATE TABLE IF NOT EXISTS reservations (
        id SERIAL PRIMARY KEY,
        reference TEXT NOT NULL UNIQUE,
        client_id INT REFERENCES clients(id) ON DELETE SET NULL,
        nom_client TEXT NOT NULL,
        telephone TEXT NOT NULL,
        numero_cin TEXT,
        date_voyage DATE NOT NULL,
        heure_depart TIME DEFAULT '07:00',
        depart_id INT REFERENCES departs(id) ON DELETE SET NULL,
        gare_depart_id INT REFERENCES gares(id) ON DELETE SET NULL,
        gare_arrivee_id INT REFERENCES gares(id) ON DELETE SET NULL,
        zone_id INT REFERENCES zones(id) ON DELETE SET NULL,
        tarif_id INT REFERENCES tarifs(id) ON DELETE SET NULL,
        billet TEXT NOT NULL DEFAULT 'FIXE',
        nombre_places INT NOT NULL DEFAULT 1,
        prix_unitaire NUMERIC(12,2) NOT NULL DEFAULT 0,
        montant_total NUMERIC(12,2) NOT NULL DEFAULT 0,
        acompte NUMERIC(12,2) NOT NULL DEFAULT 0,
        mode_paiement TEXT NOT NULL DEFAULT 'especes',
        reference_paiement TEXT,
        paiement_verifie BOOLEAN NOT NULL DEFAULT FALSE,
        statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','confirmee','convertie','annulee','expiree')),
        source TEXT NOT NULL DEFAULT 'guichet' CHECK (source IN ('guichet','en_ligne')),
        date_expiration TIMESTAMPTZ,
        passager_id INT REFERENCES passagers(id) ON DELETE SET NULL,
        agent_id INT REFERENCES users(id) ON DELETE SET NULL,
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      ALTER TABLE reservations ADD COLUMN IF NOT EXISTS mode_paiement TEXT NOT NULL DEFAULT 'especes';
      ALTER TABLE reservations ADD COLUMN IF NOT EXISTS reference_paiement TEXT;
      ALTER TABLE reservations ADD COLUMN IF NOT EXISTS paiement_verifie BOOLEAN NOT NULL DEFAULT FALSE;
      CREATE INDEX IF NOT EXISTS reservations_date_idx ON reservations (date_voyage);
      CREATE INDEX IF NOT EXISTS reservations_statut_idx ON reservations (statut);
      CREATE INDEX IF NOT EXISTS reservations_tel_idx ON reservations (telephone);

      CREATE TABLE IF NOT EXISTS conversations (
        id SERIAL PRIMARY KEY,
        telephone TEXT NOT NULL,
        telephone_key TEXT NOT NULL UNIQUE,
        client_nom TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS conversations_updated_idx ON conversations (updated_at DESC);

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        conversation_id INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        sender_type TEXT NOT NULL CHECK (sender_type IN ('client','caissier')),
        sender_id INT REFERENCES users(id) ON DELETE SET NULL,
        sender_name TEXT NOT NULL,
        sujet TEXT,
        contenu TEXT NOT NULL,
        lu_par_caissier BOOLEAN NOT NULL DEFAULT FALSE,
        lu_par_client BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages (conversation_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS messages_unread_caissier_idx ON messages (lu_par_caissier) WHERE sender_type = 'client';

      CREATE TABLE IF NOT EXISTS messages_internes (
        id SERIAL PRIMARY KEY,
        canal TEXT NOT NULL CHECK (canal IN ('caissier','marchandise','groupe')),
        sender_id INT REFERENCES users(id) ON DELETE SET NULL,
        sender_role TEXT NOT NULL CHECK (sender_role IN ('caissier','marchandise','admin')),
        sender_name TEXT NOT NULL,
        sujet TEXT,
        contenu TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS messages_internes_canal_idx ON messages_internes (canal, created_at ASC, id ASC);

      CREATE TABLE IF NOT EXISTS messages_internes_lectures (
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        canal TEXT NOT NULL CHECK (canal IN ('caissier','marchandise','groupe')),
        last_read_id INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (user_id, canal)
      );

      CREATE TABLE IF NOT EXISTS designations_marchandise (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        nom TEXT NOT NULL,
        actif BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (type, nom)
      );
      CREATE INDEX IF NOT EXISTS designations_marchandise_type_idx ON designations_marchandise (type);
      CREATE UNIQUE INDEX IF NOT EXISTS designations_marchandise_type_nom_lower_idx ON designations_marchandise (type, LOWER(nom));
    `);

    for (const [type, noms] of Object.entries(DESIGNATIONS_DEFAUT)) {
      for (const nom of noms) {
        await client.query(
          "INSERT INTO designations_marchandise (type, nom, actif) VALUES ($1,$2,TRUE) ON CONFLICT DO NOTHING",
          [type, nom]
        );
      }
    }

    // Grille tarifaire : un prix par catégorie et par zone (zones 1 à 3).
    await appliquerGrilleTarifs(client);

    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  console.log("[PostgreSQL] Connecté et schéma prêt.");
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

module.exports = { pool, initSchema, appliquerGrilleTarifs, getDbInfo };
