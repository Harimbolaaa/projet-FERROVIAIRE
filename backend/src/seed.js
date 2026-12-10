require("dotenv").config();
const bcrypt = require("bcryptjs");
const { pool, initSchema, appliquerGrilleTarifs, getDbInfo } = require("./db");

async function seed() {
  await initSchema();
  const dbInfo = getDbInfo();
  const allowMock = process.argv.includes("--allow-mock");
  if (!dbInfo.persistent && !allowMock) {
    console.error(
      "[Seed] ERREUR : PostgreSQL n'est pas configuré (mode mémoire temporaire actif). " +
        "Configurez DATABASE_URL (ex. Heroku Postgres) avant d'exécuter le seed, " +
        "ou passez --allow-mock pour un test local temporaire."
    );
    process.exit(1);
  }
  // zones
  const zonesData = [
    { numero: 1, nom: "Zone 1" },
    { numero: 2, nom: "Zone 2" },
    { numero: 3, nom: "Zone 3" },
    { numero: 4, nom: "Zone 4" },
  ];
  for (const z of zonesData) {
    await pool.query("INSERT INTO zones (numero,nom) VALUES ($1,$2) ON CONFLICT (numero) DO NOTHING", [z.numero, z.nom]);
  }
  const zr = await pool.query("SELECT * FROM zones ORDER BY numero");
  const zoneByNum = {};
  zr.rows.forEach(z => { zoneByNum[z.numero] = z.id; });

  // gares with code and zone
  // Zones des gares : Zone 1 (6 gares), Zone 2 (5 gares), Zone 3 (2 gares).
  const garesData = [
    { nom: "Fianarantsoa", code: "FIA", zone: 1 },
    { nom: "Vohimasina", code: "VHM", zone: 1 },
    { nom: "Sahambavy", code: "SBV", zone: 1 },
    { nom: "Ampitambe", code: "APT", zone: 1 },
    { nom: "Ranomena", code: "RNM", zone: 1 },
    { nom: "Andrambovato", code: "ADV", zone: 1 },
    { nom: "Madiorano", code: "MDR", zone: 2 },
    { nom: "Tolongoina", code: "TLG", zone: 2 },
    { nom: "Amboanjobe", code: "ABJ", zone: 2 },
    { nom: "Manampatrana", code: "MPT", zone: 2 },
    { nom: "Ionilahy", code: "ION", zone: 2 },
    { nom: "Mahabako", code: "MHB", zone: 3 },
    { nom: "Fenomby", code: "FNB", zone: 3 },
  ];
  for (const g of garesData) {
    // Pas de doublon si la gare existe déjà, sous ce code ou sous ce nom.
    await pool.query(
      `INSERT INTO gares (nom,code,zone_id)
       SELECT $1,$2,$3 WHERE NOT EXISTS (SELECT 1 FROM gares WHERE code=$2 OR LOWER(nom)=LOWER($1))`,
      [g.nom, g.code, zoneByNum[g.zone]]
    );
    // Gare déjà présente (ancien code FNR pour Fianarantsoa, zone manquante ou différente) : mise en conformité.
    await pool.query("UPDATE gares SET code=$2, zone_id=$3 WHERE LOWER(nom)=LOWER($1) AND (code<>$2 OR zone_id IS DISTINCT FROM $3) AND NOT EXISTS (SELECT 1 FROM gares x WHERE x.code=$2 AND LOWER(x.nom)<>LOWER($1))", [g.nom, g.code, zoneByNum[g.zone]]);
  }

  // tarifs categories
  const tarifsData = [
    { categorie: "1ère classe", montant: 0 },
    { categorie: "2ème classe", montant: 0 },
    { categorie: "Réservation Résident", montant: 0 },
    { categorie: "Réservation Non Résident", montant: 0 },
  ];
  for (const t of tarifsData) {
    const exists = await pool.query("SELECT id FROM tarifs WHERE categorie=$1", [t.categorie]);
    if (exists.rows.length === 0) {
      await pool.query("INSERT INTO tarifs (categorie,montant) VALUES ($1,$2)", [t.categorie, t.montant]);
    }
  }

  // grille tarifaire par catégorie et par zone (voir utils/prixDefaut.js)
  await appliquerGrilleTarifs(pool);

  // users
  const users = [
    { username: "caissier", password: "caissier123", role: "caissier", nom: "Caissier" },
    { username: "marchandise", password: "marchandise123", role: "marchandise", nom: "Administrateur des marchandises" },
    { username: "admin", password: "admin123", role: "admin", nom: "Administrateur" },
  ];
  for (const u of users) {
    const exists = await pool.query("SELECT id FROM users WHERE username=$1", [u.username]);
    if (exists.rows.length === 0) {
      const hash = await bcrypt.hash(u.password, 10);
      await pool.query("INSERT INTO users (username,password_hash,role,nom) VALUES ($1,$2,$3,$4)", [u.username, hash, u.role, u.nom]);
      console.log(`Compte créé : ${u.username} (${u.role})`);
    } else {
      console.log(`Compte déjà présent, inchangé : ${u.username}`);
    }
  }
  console.log(`Seed terminé avec succès sur : ${dbInfo.type} (persistant=${dbInfo.persistent})`);
  await pool.end();
  process.exit(0);
}

seed().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});