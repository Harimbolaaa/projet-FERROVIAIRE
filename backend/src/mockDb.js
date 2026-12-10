const bcrypt = require("bcryptjs");
const { PRIX_DEFAUT } = require("./utils/prixDefaut");
const { GRILLE, TYPES, DESIGNATIONS_DEFAUT } = require("./utils/tarifsMarchandise");

function createMockDb() {
  let seq = {
    zones: 1,
    gares: 1,
    tarifs: 1,
    users: 1,
    clients: 1,
    passagers: 1,
    marchandises: 1,
    types_marchandise: 1,
    designations_marchandise: 1,
    tarifs_marchandise: 1,
    factures: 1,
    departs: 1,
    reservations: 1,
    conversations: 1,
    messages: 1,
    messages_internes: 1,
  };

  const state = {
    zones: [],
    gares: [],
    tarifs: [],
    users: [],
    clients: [],
    passagers: [],
    marchandises: [],
    types_marchandise: [],
    designations_marchandise: [],
    tarifs_marchandise: [],
    parametres_marchandise: [
      { cle: "piqure_taux", valeur: "0" },
      { cle: "piqure_montant", valeur: "1000" },
    ],
    parametres_voyageurs: [
      { cle: "capacite_1ere_defaut", valeur: "32" },
      { cle: "capacite_2eme_defaut", valeur: "80" },
      { cle: "delai_expiration_heures", valeur: "24" },
      { cle: "numero_mvola", valeur: "034 00 000 00" },
      { cle: "numero_orange_money", valeur: "032 00 000 00" },
      { cle: "numero_airtel_money", valeur: "033 00 000 00" },
    ],
    factures: [],
    departs: [],
    reservations: [],
    conversations: [],
    messages: [],
    messages_internes: [],
    messages_internes_lectures: [],
  };

  // Seed zones
  for (let numero = 1; numero <= 4; numero++) {
    state.zones.push({ id: seq.zones++, numero, nom: `Zone ${numero}`, actif: true });
  }
  const zoneByNum = Object.fromEntries(state.zones.map((z) => [z.numero, z.id]));

  // Seed gares
  const garesSeed = [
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
  for (const g of garesSeed) {
    state.gares.push({
      id: seq.gares++,
      nom: g.nom,
      code: g.code,
      zone_id: zoneByNum[g.zone],
      actif: true,
    });
  }

  // Seed tarifs
  const categories = ["1ère classe", "2ème classe", "Réservation Résident", "Réservation Non Résident"];
  for (const categorie of categories) {
    for (const numero of [1, 2, 3]) {
      let montant = 0;
      if (PRIX_DEFAUT[categorie]) {
        montant = PRIX_DEFAUT[categorie][numero] || 0;
      } else if (categorie === "2ème classe") {
        montant = Math.max((PRIX_DEFAUT["1ère classe"][numero] || 0) - 5000, 0);
      }
      state.tarifs.push({
        id: seq.tarifs++,
        categorie,
        description: null,
        montant,
        zone_id: zoneByNum[numero],
        actif: true,
      });
    }
  }

  // Seed users
  const usersSeed = [
    { username: "caissier", password: "caissier123", role: "caissier", nom: "Caissier" },
    { username: "marchandise", password: "marchandise123", role: "marchandise", nom: "Administrateur des marchandises" },
    { username: "admin", password: "admin123", role: "admin", nom: "Administrateur" },
  ];
  for (const u of usersSeed) {
    state.users.push({
      id: seq.users++,
      username: u.username,
      password_hash: bcrypt.hashSync(u.password, 10),
      role: u.role,
      nom: u.nom,
      actif: true,
    });
  }

  // Seed types_marchandise & tarifs_marchandise
  for (const t of TYPES) {
    state.types_marchandise.push({
      id: seq.types_marchandise++,
      nom: t.nom,
      actif: true,
      tva_taux: t.tva_taux ?? 20,
    });
  }
  for (const [zone, parType] of Object.entries(GRILLE)) {
    for (const [type, tarif_kg] of Object.entries(parType)) {
      state.tarifs_marchandise.push({
        id: seq.tarifs_marchandise++,
        type,
        zone: Number(zone),
        tarif_kg,
      });
    }
  }
  for (const [type, noms] of Object.entries(DESIGNATIONS_DEFAUT)) {
    for (const nom of noms) {
      state.designations_marchandise.push({
        id: seq.designations_marchandise++,
        type,
        nom,
        actif: true,
        created_at: new Date().toISOString(),
      });
    }
  }

  const byId = (arr, id) => arr.find((x) => x.id === Number(id)) || null;
  const formatPeriode = (dateStr, fmt) => {
    const s = String(dateStr || "").slice(0, 10);
    if (fmt === "YYYY") return s.slice(0, 4);
    if (fmt === "YYYY-MM") return s.slice(0, 7);
    return s;
  };
  const ilikeMatch = (val, pattern) => {
    if (val == null) return false;
    const needle = String(pattern).replace(/^%|%$/g, "").toLowerCase();
    return String(val).toLowerCase().includes(needle);
  };

  function filterPassagers(sql, params) {
    const whereMatch = sql.match(/WHERE\s+([\s\S]*?)(?:ORDER BY|GROUP BY|LIMIT|$)/i);
    if (!whereMatch) return [...state.passagers];
    const w = whereMatch[1];
    return state.passagers.filter((p) => {
      const checks = [];
      let m;
      if ((m = w.match(/p\.date\s*>=\s*\$(\d+)/))) checks.push(p.date >= params[Number(m[1]) - 1]);
      if ((m = w.match(/p\.date\s*<=\s*\$(\d+)/))) checks.push(p.date <= params[Number(m[1]) - 1]);
      if ((m = w.match(/p\.date\s*=\s*\$(\d+)/))) checks.push(p.date === params[Number(m[1]) - 1]);
      if ((m = w.match(/p\.zone_id\s*=\s*\$(\d+)/))) checks.push(p.zone_id === Number(params[Number(m[1]) - 1]));
      if ((m = w.match(/p\.caissier_id\s*=\s*\$(\d+)/))) checks.push(p.caissier_id === Number(params[Number(m[1]) - 1]));
      if ((m = w.match(/p\.nom_passager\s+ILIKE\s+\$(\d+)/))) {
        const pat = params[Number(m[1]) - 1];
        checks.push(ilikeMatch(p.nom_passager, pat) || ilikeMatch(p.telephone, pat));
      }
      return checks.every(Boolean);
    });
  }

  function filterMarchandises(sql, params) {
    const whereMatch = sql.match(/WHERE\s+([\s\S]*?)(?:ORDER BY|GROUP BY|LIMIT|$)/i);
    if (!whereMatch) return [...state.marchandises];
    const w = whereMatch[1];
    return state.marchandises.filter((item) => {
      const checks = [];
      let m;
      if ((m = w.match(/m\.date\s*>=\s*\$(\d+)/))) checks.push(item.date >= params[Number(m[1]) - 1]);
      if ((m = w.match(/m\.date\s*<=\s*\$(\d+)/))) checks.push(item.date <= params[Number(m[1]) - 1]);
      if ((m = w.match(/m\.date\s*=\s*\$(\d+)/))) checks.push(item.date === params[Number(m[1]) - 1]);
      if ((m = w.match(/EXTRACT\(MONTH FROM m\.date\)\s*=\s*\$(\d+)/))) {
        checks.push(Number(String(item.date).slice(5, 7)) === Number(params[Number(m[1]) - 1]));
      }
      if ((m = w.match(/EXTRACT\(YEAR FROM m\.date\)\s*=\s*\$(\d+)/))) {
        checks.push(Number(String(item.date).slice(0, 4)) === Number(params[Number(m[1]) - 1]));
      }
      if ((m = w.match(/m\.statut\s*=\s*\$(\d+)/))) checks.push(item.statut === params[Number(m[1]) - 1]);
      if ((m = w.match(/m\.gare_depart_id\s*=\s*\$(\d+)/))) {
        const gid = Number(params[Number(m[1]) - 1]);
        checks.push(item.gare_depart_id === gid || item.gare_arrivee_id === gid);
      }
      if ((m = w.match(/m\.agent_id\s*=\s*\$(\d+)/))) checks.push(item.agent_id === Number(params[Number(m[1]) - 1]));
      if ((m = w.match(/m\.expediteur_nom\s+ILIKE\s+\$(\d+)/))) {
        const pat = params[Number(m[1]) - 1];
        checks.push(
          ilikeMatch(item.expediteur_nom, pat) ||
          ilikeMatch(item.destinataire_nom, pat) ||
          ilikeMatch(item.client, pat)
        );
      }
      return checks.every(Boolean);
    });
  }

  function joinPassager(p) {
    const gd = byId(state.gares, p.gare_depart_id);
    const ga = byId(state.gares, p.gare_arrivee_id);
    const z = byId(state.zones, p.zone_id);
    const t = byId(state.tarifs, p.tarif_id);
    const u = byId(state.users, p.caissier_id);
    return {
      ...p,
      gare_depart_nom: gd?.nom || null,
      gare_depart_code: gd?.code || null,
      gare_arrivee_nom: ga?.nom || null,
      gare_arrivee_code: ga?.code || null,
      zone_numero: z?.numero ?? null,
      tarif_categorie: t?.categorie || null,
      caissier_nom: u ? (u.nom || u.username) : null,
    };
  }

  function joinMarchandise(m) {
    const gd = byId(state.gares, m.gare_depart_id);
    const ga = byId(state.gares, m.gare_arrivee_id);
    const u = byId(state.users, m.agent_id);
    return {
      ...m,
      gare_depart_nom: gd?.nom || null,
      gare_depart_code: gd?.code || null,
      gare_arrivee_nom: ga?.nom || null,
      gare_arrivee_code: ga?.code || null,
      agent_nom: u ? (u.nom || u.username) : null,
    };
  }

  function joinFacture(f) {
    const gd = byId(state.gares, f.gare_depart_id);
    const ga = byId(state.gares, f.gare_arrivee_id);
    const u = byId(state.users, f.agent_id);
    const lignes = state.marchandises.filter((m) => m.facture_id === f.id).sort((a, b) => a.id - b.id);
    const sigles = [...new Set(lignes.map((l) => String(l.sigle || "").trim()).filter(Boolean))].join(", ") || null;
    const designations = lignes.map((l) => String(l.nature || "").trim()).filter(Boolean).join(", ") || null;
    const types = [...new Set(lignes.map((l) => String(l.type_marchandise || "").trim()).filter(Boolean))].join(", ") || null;
    const totalPoids = Math.round(lignes.reduce((s, l) => s + (Number(l.poids_kg) || 0), 0) * 100) / 100;
    return {
      id: f.id,
      date: f.date,
      heure: f.heure,
      client: f.client,
      tel: f.tel,
      zone: f.zone,
      gare_depart_id: f.gare_depart_id,
      gare_arrivee_id: f.gare_arrivee_id,
      gare_depart_nom: gd?.nom || null,
      gare_arrivee_nom: ga?.nom || null,
      total_ht: Number(f.total_ht) || 0,
      total_tva: Number(f.total_tva) || 0,
      piqure: Number(f.piqure) || 0,
      net: Number(f.net) || 0,
      agent_id: f.agent_id,
      agent_nom: u ? (u.nom || u.username) : null,
      nb_lignes: lignes.length,
      total_colis: lignes.reduce((s, l) => s + (Number(l.nombre_colis) || 0), 0),
      sigles,
      designations,
      types,
      total_poids: totalPoids,
    };
  }

  async function query(rawSql, params = []) {
    const sql = rawSql.replace(/\s+/g, " ").trim();
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql)) {
      return { rows: [], rowCount: 0 };
    }

    // --- AUTH & USERS ---
    if (/^SELECT \* FROM users WHERE username=\$1$/i.test(sql)) {
      const u = state.users.find((x) => x.username === params[0]);
      return { rows: u ? [{ ...u }] : [], rowCount: u ? 1 : 0 };
    }
    if (/^SELECT id, username, role, nom, actif FROM users WHERE id=\$1$/i.test(sql)) {
      const u = byId(state.users, params[0]);
      return {
        rows: u ? [{ id: u.id, username: u.username, role: u.role, nom: u.nom, actif: u.actif }] : [],
        rowCount: u ? 1 : 0,
      };
    }
    if (/^SELECT \* FROM users WHERE id=\$1$/i.test(sql)) {
      const u = byId(state.users, params[0]);
      return { rows: u ? [{ ...u }] : [], rowCount: u ? 1 : 0 };
    }
    if (/FROM users u WHERE u\.role = 'marchandise'/i.test(sql)) {
      const rows = state.users
        .filter((u) => u.role === "marchandise" || state.marchandises.some((m) => m.agent_id === u.id))
        .map((u) => ({ id: u.id, nom: u.nom || u.username }))
        .sort((a, b) => a.nom.localeCompare(b.nom));
      return { rows, rowCount: rows.length };
    }
    if (/FROM users u WHERE u\.role = 'caissier'/i.test(sql)) {
      const rows = state.users
        .filter((u) => u.role === "caissier" || state.passagers.some((p) => p.caissier_id === u.id))
        .map((u) => ({ id: u.id, nom: u.nom || u.username }))
        .sort((a, b) => a.nom.localeCompare(b.nom));
      return { rows, rowCount: rows.length };
    }
    if (/FROM users u ORDER BY u\.role, u\.username/i.test(sql)) {
      const rows = state.users
        .map((u) => ({
          id: u.id,
          username: u.username,
          nom: u.nom,
          role: u.role,
          actif: u.actif,
          nb_ventes:
            state.passagers.filter((p) => p.caissier_id === u.id).length +
            state.marchandises.filter((m) => m.agent_id === u.id).length,
        }))
        .sort((a, b) => a.role.localeCompare(b.role) || a.username.localeCompare(b.username));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id FROM users WHERE LOWER\(username\)=LOWER\(\$1\) AND id <> \$2$/i.test(sql)) {
      const u = state.users.find(
        (x) => x.username.toLowerCase() === String(params[0]).toLowerCase() && x.id !== Number(params[1])
      );
      return { rows: u ? [{ id: u.id }] : [], rowCount: u ? 1 : 0 };
    }
    if (/SELECT COUNT\(\*\)::int AS n FROM users WHERE role='admin' AND actif AND id <> \$1/i.test(sql)) {
      const n = state.users.filter((u) => u.role === "admin" && u.actif && u.id !== Number(params[0])).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^INSERT INTO users \(username,password_hash,role,nom\)/i.test(sql)) {
      const row = {
        id: seq.users++,
        username: params[0],
        password_hash: params[1],
        role: params[2],
        nom: params[3],
        actif: true,
      };
      state.users.push(row);
      return { rows: [{ id: row.id, username: row.username, nom: row.nom, role: row.role, actif: row.actif }], rowCount: 1 };
    }
    if (/^UPDATE users SET username=\$1, nom=\$2, role=\$3, actif=\$4, password_hash=\$5 WHERE id=\$6/i.test(sql)) {
      const u = byId(state.users, params[5]);
      if (!u) return { rows: [], rowCount: 0 };
      u.username = params[0];
      u.nom = params[1];
      u.role = params[2];
      u.actif = Boolean(params[3]);
      u.password_hash = params[4];
      return { rows: [{ id: u.id, username: u.username, nom: u.nom, role: u.role, actif: u.actif }], rowCount: 1 };
    }
    if (/SELECT \(\(SELECT COUNT\(\*\) FROM passagers WHERE caissier_id=\$1\) \+ \(SELECT COUNT\(\*\) FROM marchandises WHERE agent_id=\$1\)\)::int AS n/i.test(sql)) {
      const id = Number(params[0]);
      const n = state.passagers.filter((p) => p.caissier_id === id).length + state.marchandises.filter((m) => m.agent_id === id).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^DELETE FROM users WHERE id=\$1$/i.test(sql)) {
      const before = state.users.length;
      state.users = state.users.filter((u) => u.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.users.length };
    }

    // --- ZONES ---
    if (/^SELECT \* FROM zones( WHERE actif)? ORDER BY numero$/i.test(sql)) {
      const actifOnly = /WHERE actif/i.test(sql);
      const rows = state.zones.filter((z) => !actifOnly || z.actif).sort((a, b) => a.numero - b.numero).map((z) => ({ ...z }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id FROM zones WHERE numero=\$1 ORDER BY id LIMIT 1$/i.test(sql)) {
      const z = state.zones.filter((x) => x.numero === Number(params[0])).sort((a, b) => a.id - b.id)[0];
      return { rows: z ? [{ id: z.id }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^SELECT id, numero FROM zones WHERE numero <= \$1 ORDER BY numero DESC LIMIT 1$/i.test(sql)) {
      const z = state.zones.filter((x) => x.numero <= Number(params[0])).sort((a, b) => b.numero - a.numero)[0];
      return { rows: z ? [{ id: z.id, numero: z.numero }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^SELECT id FROM zones WHERE numero=\$1 AND id <> \$2$/i.test(sql)) {
      const z = state.zones.find((x) => x.numero === Number(params[0]) && x.id !== Number(params[1]));
      return { rows: z ? [{ id: z.id }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^SELECT 1 FROM zones WHERE numero=\$1$/i.test(sql)) {
      const z = state.zones.find((x) => x.numero === Number(params[0]));
      return { rows: z ? [{ "?column?": 1 }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^SELECT \* FROM zones WHERE id=\$1$/i.test(sql)) {
      const z = byId(state.zones, params[0]);
      return { rows: z ? [{ ...z }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^SELECT numero FROM zones WHERE id=\$1$/i.test(sql)) {
      const z = byId(state.zones, params[0]);
      return { rows: z ? [{ numero: z.numero }] : [], rowCount: z ? 1 : 0 };
    }
    if (/^INSERT INTO zones \(numero,nom,actif\)/i.test(sql)) {
      const row = { id: seq.zones++, numero: Number(params[0]), nom: params[1], actif: Boolean(params[2]) };
      state.zones.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE zones SET numero=\$1,nom=\$2,actif=\$3 WHERE id=\$4/i.test(sql)) {
      const z = byId(state.zones, params[3]);
      if (!z) return { rows: [], rowCount: 0 };
      z.numero = Number(params[0]);
      z.nom = params[1];
      z.actif = Boolean(params[2]);
      return { rows: [{ ...z }], rowCount: 1 };
    }
    if (/SELECT \(SELECT COUNT\(\*\) FROM gares WHERE zone_id=\$1\)::int AS gares/i.test(sql)) {
      const id = Number(params[0]);
      const num = Number(params[1]);
      return {
        rows: [{
          gares: state.gares.filter((g) => g.zone_id === id).length,
          tarifs: state.tarifs.filter((t) => t.zone_id === id).length,
          ventes: state.passagers.filter((p) => p.zone_id === id).length,
          marchandises: state.marchandises.filter((m) => m.zone === num).length,
        }],
        rowCount: 1,
      };
    }
    if (/^DELETE FROM zones WHERE id=\$1$/i.test(sql)) {
      const before = state.zones.length;
      state.zones = state.zones.filter((z) => z.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.zones.length };
    }

    // --- GARES ---
    if (/FROM gares g LEFT JOIN zones z ON g\.zone_id=z\.id WHERE g\.id = ANY\(\$1\)/i.test(sql)) {
      const ids = (params[0] || []).map(Number);
      const rows = state.gares
        .filter((g) => ids.includes(g.id))
        .map((g) => {
          const z = byId(state.zones, g.zone_id);
          return { id: g.id, nom: g.nom, numero: z?.numero ?? null };
        });
      return { rows, rowCount: rows.length };
    }
    if (/FROM gares g LEFT JOIN zones z ON g\.zone_id=z\.id/i.test(sql)) {
      const actifOnly = /WHERE g\.actif/i.test(sql);
      const rows = state.gares
        .filter((g) => !actifOnly || g.actif)
        .map((g) => {
          const z = byId(state.zones, g.zone_id);
          return { ...g, zone_numero: z?.numero ?? null, zone_nom: z?.nom ?? null };
        })
        .sort((a, b) => {
          const af = a.nom === "Fianarantsoa" ? 0 : 1;
          const bf = b.nom === "Fianarantsoa" ? 0 : 1;
          return af - bf || a.id - b.id;
        });
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT nom FROM gares WHERE UPPER\(code\)=\$1 AND id <> \$2$/i.test(sql)) {
      const g = state.gares.find((x) => x.code.toUpperCase() === String(params[0]).toUpperCase() && x.id !== Number(params[1]));
      return { rows: g ? [{ nom: g.nom }] : [], rowCount: g ? 1 : 0 };
    }
    if (/^SELECT \* FROM gares WHERE id=\$1$/i.test(sql)) {
      const g = byId(state.gares, params[0]);
      return { rows: g ? [{ ...g }] : [], rowCount: g ? 1 : 0 };
    }
    if (/^INSERT INTO gares \(nom,code,zone_id,actif\)/i.test(sql)) {
      const row = {
        id: seq.gares++,
        nom: params[0],
        code: params[1],
        zone_id: params[2] ? Number(params[2]) : null,
        actif: Boolean(params[3]),
      };
      state.gares.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE gares SET nom=\$1,code=\$2,zone_id=\$3,actif=\$4 WHERE id=\$5/i.test(sql)) {
      const g = byId(state.gares, params[4]);
      if (!g) return { rows: [], rowCount: 0 };
      g.nom = params[0];
      g.code = params[1];
      g.zone_id = params[2] ? Number(params[2]) : null;
      g.actif = Boolean(params[3]);
      return { rows: [{ ...g }], rowCount: 1 };
    }
    if (/SELECT \(SELECT COUNT\(\*\) FROM passagers WHERE gare_depart_id=\$1 OR gare_arrivee_id=\$1\) \+ \(SELECT COUNT\(\*\) FROM marchandises WHERE gare_depart_id=\$1 OR gare_arrivee_id=\$1\) AS n/i.test(sql)) {
      const id = Number(params[0]);
      const n =
        state.passagers.filter((p) => p.gare_depart_id === id || p.gare_arrivee_id === id).length +
        state.marchandises.filter((m) => m.gare_depart_id === id || m.gare_arrivee_id === id).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^DELETE FROM gares WHERE id=\$1$/i.test(sql)) {
      const before = state.gares.length;
      state.gares = state.gares.filter((g) => g.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.gares.length };
    }

    // --- TARIFS ---
    if (/FROM tarifs t LEFT JOIN zones z ON t\.zone_id=z\.id/i.test(sql)) {
      const actifOnly = /WHERE t\.actif/i.test(sql);
      const rows = state.tarifs
        .filter((t) => !actifOnly || t.actif)
        .map((t) => ({ ...t, zone_numero: byId(state.zones, t.zone_id)?.numero ?? null }))
        .sort((a, b) => a.id - b.id);
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id FROM tarifs WHERE LOWER\(categorie\)=LOWER\(\$1\) AND COALESCE\(zone_id,0\)=\$2 AND id <> \$3$/i.test(sql)) {
      const t = state.tarifs.find(
        (x) =>
          x.categorie.toLowerCase() === String(params[0]).toLowerCase() &&
          (x.zone_id || 0) === Number(params[1]) &&
          x.id !== Number(params[2])
      );
      return { rows: t ? [{ id: t.id }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^SELECT \* FROM tarifs WHERE id=\$1$/i.test(sql)) {
      const t = byId(state.tarifs, params[0]);
      return { rows: t ? [{ ...t }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^SELECT \* FROM tarifs WHERE LOWER\(categorie\)=LOWER\(\$1\) AND actif AND \(zone_id=\$2 OR zone_id IS NULL\)/i.test(sql)) {
      const cat = String(params[0]).toLowerCase();
      const zid = params[1] == null ? null : Number(params[1]);
      const matches = state.tarifs
        .filter((t) => t.categorie.toLowerCase() === cat && t.actif && (t.zone_id === zid || t.zone_id === null))
        .sort((a, b) => (a.zone_id === null ? 1 : 0) - (b.zone_id === null ? 1 : 0) || a.id - b.id);
      return { rows: matches.length ? [{ ...matches[0] }] : [], rowCount: matches.length ? 1 : 0 };
    }
    if (/^SELECT categorie FROM tarifs WHERE actif GROUP BY categorie ORDER BY MIN\(id\)$/i.test(sql)) {
      const seen = new Set();
      const rows = [];
      for (const t of [...state.tarifs].sort((a, b) => a.id - b.id)) {
        if (t.actif && !seen.has(t.categorie)) {
          seen.add(t.categorie);
          rows.push({ categorie: t.categorie });
        }
      }
      return { rows, rowCount: rows.length };
    }
    if (/^INSERT INTO tarifs \(categorie,description,montant,zone_id,actif\)/i.test(sql)) {
      const row = {
        id: seq.tarifs++,
        categorie: params[0],
        description: params[1],
        montant: Number(params[2]) || 0,
        zone_id: params[3] ? Number(params[3]) : null,
        actif: Boolean(params[4]),
      };
      state.tarifs.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE tarifs SET categorie=\$1,description=\$2,montant=\$3,zone_id=\$4,actif=\$5 WHERE id=\$6/i.test(sql)) {
      const t = byId(state.tarifs, params[5]);
      if (!t) return { rows: [], rowCount: 0 };
      t.categorie = params[0];
      t.description = params[1];
      t.montant = Number(params[2]) || 0;
      t.zone_id = params[3] ? Number(params[3]) : null;
      t.actif = Boolean(params[4]);
      return { rows: [{ ...t }], rowCount: 1 };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM passagers WHERE tarif_id=\$1$/i.test(sql)) {
      const n = state.passagers.filter((p) => p.tarif_id === Number(params[0])).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^DELETE FROM tarifs WHERE id=\$1$/i.test(sql)) {
      const before = state.tarifs.length;
      state.tarifs = state.tarifs.filter((t) => t.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.tarifs.length };
    }

    // --- CLIENTS ---
    if (/FROM clients c/i.test(sql)) {
      const whereMatch = sql.match(/WHERE\s+\(c\.nom ILIKE \$1/i);
      const list = state.clients.filter((c) => {
        if (!whereMatch) return true;
        const pat = params[0];
        return ilikeMatch(c.nom, pat) || ilikeMatch(c.telephone, pat) || ilikeMatch(c.numero_cin, pat);
      });
      const rows = list
        .map((c) => {
          const voyages = state.passagers.filter((p) => p.client_id === c.id);
          return {
            ...c,
            nb_reservations: state.reservations.filter((r) => r.client_id === c.id).length,
            nb_voyages: voyages.length,
            total_depense: voyages.reduce((s, p) => s + (Number(p.montant) || 0), 0),
          };
        })
        .sort((a, b) => String(a.nom).localeCompare(String(b.nom)) || b.id - a.id);
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT \* FROM clients ORDER BY nom$/i.test(sql)) {
      const rows = [...state.clients].sort((a, b) => String(a.nom).localeCompare(String(b.nom)));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id, nom, telephone, numero_cin, email, type_client FROM clients WHERE TRIM\(telephone\)=TRIM\(\$1\)/i.test(sql)) {
      const tel = String(params[0] || "").trim();
      const c = [...state.clients].filter((x) => String(x.telephone || "").trim() === tel).sort((a, b) => b.id - a.id)[0];
      return {
        rows: c ? [{ id: c.id, nom: c.nom, telephone: c.telephone, numero_cin: c.numero_cin, email: c.email, type_client: c.type_client }] : [],
        rowCount: c ? 1 : 0,
      };
    }
    if (/FROM clients WHERE id=\$1$/i.test(sql)) {
      const c = byId(state.clients, params[0]);
      return { rows: c ? [{ ...c }] : [], rowCount: c ? 1 : 0 };
    }
    if (/^SELECT \(\(SELECT COUNT\(\*\) FROM reservations WHERE client_id=\$1\) \+ \(SELECT COUNT\(\*\) FROM passagers WHERE client_id=\$1\)\)::int AS n$/i.test(sql)) {
      const id = Number(params[0]);
      const n = state.reservations.filter((r) => r.client_id === id).length + state.passagers.filter((p) => p.client_id === id).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^INSERT INTO clients \(nom, telephone, numero_cin, email, type_client, date_naissance, notes\)/i.test(sql)) {
      const row = {
        id: seq.clients++,
        nom: params[0],
        telephone: params[1] || null,
        numero_cin: params[2] || null,
        email: params[3] || null,
        type_client: params[4] || "resident",
        date_naissance: params[5] || null,
        notes: params[6] || null,
        created_at: new Date().toISOString(),
      };
      state.clients.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^INSERT INTO clients \(nom,date_naissance\)/i.test(sql)) {
      const row = {
        id: seq.clients++,
        nom: params[0],
        telephone: null,
        numero_cin: null,
        email: null,
        type_client: "resident",
        date_naissance: params[1] || null,
        notes: null,
        created_at: new Date().toISOString(),
      };
      state.clients.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE clients SET nom=\$1, telephone=\$2, numero_cin=\$3, email=\$4, type_client=\$5, date_naissance=\$6, notes=\$7 WHERE id=\$8/i.test(sql)) {
      const c = byId(state.clients, params[7]);
      if (!c) return { rows: [], rowCount: 0 };
      Object.assign(c, {
        nom: params[0],
        telephone: params[1] || null,
        numero_cin: params[2] || null,
        email: params[3] || null,
        type_client: params[4] || "resident",
        date_naissance: params[5] || null,
        notes: params[6] || null,
      });
      return { rows: [{ ...c }], rowCount: 1 };
    }
    if (/^UPDATE clients SET nom=\$1,date_naissance=\$2 WHERE id=\$3/i.test(sql)) {
      const c = byId(state.clients, params[2]);
      if (!c) return { rows: [], rowCount: 0 };
      c.nom = params[0];
      c.date_naissance = params[1] || null;
      return { rows: [{ ...c }], rowCount: 1 };
    }
    if (/^DELETE FROM clients WHERE id=\$1$/i.test(sql)) {
      const before = state.clients.length;
      state.clients = state.clients.filter((c) => c.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.clients.length };
    }

    // --- PASSAGERS ---
    if (/^SELECT nom_passager FROM passagers WHERE telephone=\$1/i.test(sql)) {
      const match = [...state.passagers]
        .filter((p) => p.telephone === params[0] && p.nom_passager != null)
        .sort((a, b) => b.id - a.id)[0];
      return { rows: match ? [{ nom_passager: match.nom_passager }] : [], rowCount: match ? 1 : 0 };
    }
    if (/^SELECT p\.id, TO_CHAR\(p\.date,'YYYY-MM-DD'\) AS date/i.test(sql)) {
      let list = filterPassagers(sql, params)
        .map(joinPassager)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      const limMatch = sql.match(/LIMIT (\d+) OFFSET (\d+)/i);
      if (limMatch) {
        const limit = Number(limMatch[1]);
        const offset = Number(limMatch[2]);
        list = list.slice(offset, offset + limit);
      }
      return { rows: list, rowCount: list.length };
    }
    if (/^SELECT COUNT\(\*\)::int AS total, COALESCE\(SUM\(p\.nombre\),0\)::int AS passagers, COALESCE\(SUM\(p\.montant\),0\)::float8 AS montant FROM passagers p/i.test(sql)) {
      const list = filterPassagers(sql, params);
      return {
        rows: [{
          total: list.length,
          passagers: list.reduce((s, p) => s + (Number(p.nombre) || 0), 0),
          montant: list.reduce((s, p) => s + (Number(p.montant) || 0), 0),
        }],
        rowCount: 1,
      };
    }
    if (/^INSERT INTO passagers/i.test(sql)) {
      const row = {
        id: seq.passagers++,
        date: params[0],
        heure: params[1],
        nom_passager: params[2],
        telephone: params[3],
        gare_depart_id: params[4],
        gare_arrivee_id: params[5],
        zone_id: params[6],
        tarif_id: params[7],
        billet: params[8],
        nombre: Number(params[9]) || 1,
        montant: Number(params[10]) || 0,
        caissier_id: params[11],
        client_id: params[12] ?? null,
        created_at: new Date().toISOString(),
      };
      state.passagers.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE passagers SET date=\$1/i.test(sql)) {
      const p = byId(state.passagers, params[11]);
      if (!p) return { rows: [], rowCount: 0 };
      Object.assign(p, {
        date: params[0],
        heure: params[1],
        nom_passager: params[2],
        telephone: params[3],
        gare_depart_id: params[4],
        gare_arrivee_id: params[5],
        zone_id: params[6],
        tarif_id: params[7],
        billet: params[8],
        nombre: Number(params[9]) || 1,
        montant: Number(params[10]) || 0,
      });
      return { rows: [{ ...p }], rowCount: 1 };
    }
    if (/^DELETE FROM passagers WHERE id=\$1$/i.test(sql)) {
      const before = state.passagers.length;
      state.passagers = state.passagers.filter((p) => p.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.passagers.length };
    }

    // --- STATS PASSAGERS ---
    if (/COUNT\(DISTINCT p\.gare_depart_id\)::int AS gares, MIN\(p\.date\) AS debut, MAX\(p\.date\) AS fin FROM passagers p/i.test(sql)) {
      const list = filterPassagers(sql, params);
      const dates = list.map((p) => p.date).filter(Boolean).sort();
      return {
        rows: [{
          passagers: list.reduce((s, p) => s + (Number(p.nombre) || 0), 0),
          montant: list.reduce((s, p) => s + (Number(p.montant) || 0), 0),
          reservations: list.length,
          gares: new Set(list.map((p) => p.gare_depart_id).filter(Boolean)).size,
          debut: dates[0] || null,
          fin: dates[dates.length - 1] || null,
        }],
        rowCount: 1,
      };
    }
    if (/^SELECT COALESCE\(SUM\(p\.nombre\),0\)::int AS passagers, COALESCE\(SUM\(p\.montant\),0\)::float8 AS montant, COUNT\(\*\)::int AS reservations FROM passagers p/i.test(sql)) {
      const list = filterPassagers(sql, params);
      return {
        rows: [{
          passagers: list.reduce((s, p) => s + (Number(p.nombre) || 0), 0),
          montant: list.reduce((s, p) => s + (Number(p.montant) || 0), 0),
          reservations: list.length,
        }],
        rowCount: 1,
      };
    }
    if (/^SELECT COUNT\(\*\)::int AS n, COUNT\(DISTINCT p\.gare_depart_id\)::int AS gares FROM passagers p/i.test(sql)) {
      const list = filterPassagers(sql, params);
      return {
        rows: [{ n: list.length, gares: new Set(list.map((p) => p.gare_depart_id).filter(Boolean)).size }],
        rowCount: 1,
      };
    }
    if (/AS name, COALESCE\(SUM\(p\.nombre\),0\)::int AS passagers/i.test(sql)) {
      const list = filterPassagers(sql, params).map(joinPassager);
      const map = new Map();
      const toCharMatch = sql.match(/TO_CHAR\(p\.date,'([^']+)'\)/i);
      const isZone = /CASE WHEN z\.numero IS NULL/i.test(sql);
      for (const p of list) {
        let key;
        let sortKey;
        if (isZone) {
          key = p.zone_numero == null ? "Sans zone" : `Zone ${p.zone_numero}`;
          sortKey = p.zone_numero == null ? 999999 : p.zone_numero;
        } else if (/COALESCE\(gd\.nom/i.test(sql)) {
          key = p.gare_depart_nom || "Inconnu";
        } else if (/COALESCE\(ga\.nom/i.test(sql)) {
          key = p.gare_arrivee_nom || "Inconnu";
        } else if (/COALESCE\(t\.categorie/i.test(sql)) {
          key = p.tarif_categorie || "Sans catégorie";
        } else if (/COALESCE\(u\.nom/i.test(sql)) {
          key = p.caissier_nom || "Inconnu";
        } else if (toCharMatch) {
          key = formatPeriode(p.date, toCharMatch[1]);
        } else {
          key = "Inconnu";
        }
        const cur = map.get(key) || { name: key, passagers: 0, montant: 0, reservations: 0, _sort: sortKey };
        cur.passagers += Number(p.nombre) || 0;
        cur.montant += Number(p.montant) || 0;
        cur.reservations += 1;
        map.set(key, cur);
      }
      const rows = Array.from(map.values())
        .sort((a, b) => (isZone ? a._sort - b._sort : String(a.name).localeCompare(String(b.name))))
        .map(({ _sort, ...rest }) => rest);
      return { rows, rowCount: rows.length };
    }
    if (/SELECT TO_CHAR\(p\.date,'([^']+)'\) AS periode, COALESCE\(gd\.nom,'Inconnu'\) AS depart/i.test(sql)) {
      const fmt = sql.match(/SELECT TO_CHAR\(p\.date,'([^']+)'\) AS periode/i)[1];
      const list = filterPassagers(sql, params).map(joinPassager);
      const map = new Map();
      for (const p of list) {
        const periode = formatPeriode(p.date, fmt);
        const depart = p.gare_depart_nom || "Inconnu";
        const arrivee = p.gare_arrivee_nom || "Inconnu";
        const zone = p.zone_numero == null ? "Sans zone" : `Zone ${p.zone_numero}`;
        const categorie = p.tarif_categorie || "Sans catégorie";
        const k = `${periode}\0${depart}\0${arrivee}\0${zone}\0${categorie}`;
        const cur = map.get(k) || { periode, depart, arrivee, zone, categorie, passagers: 0, montant: 0, reservations: 0 };
        cur.passagers += Number(p.nombre) || 0;
        cur.montant += Number(p.montant) || 0;
        cur.reservations += 1;
        map.set(k, cur);
      }
      const rows = Array.from(map.values()).sort((a, b) =>
        a.periode.localeCompare(b.periode) ||
        a.depart.localeCompare(b.depart) ||
        a.arrivee.localeCompare(b.arrivee) ||
        a.zone.localeCompare(b.zone) ||
        a.categorie.localeCompare(b.categorie)
      );
      return { rows, rowCount: rows.length };
    }
    if (/SELECT TO_CHAR\(p\.date,'YYYY-MM-DD'\) AS date, COALESCE\(gd\.nom,'Inconnu'\) AS depart/i.test(sql)) {
      const list = filterPassagers(sql, params).map(joinPassager);
      const map = new Map();
      for (const p of list) {
        const date = p.date;
        const depart = p.gare_depart_nom || "Inconnu";
        const arrivee = p.gare_arrivee_nom || "Inconnu";
        const billet = p.billet === "PPS" ? "PPS" : "FIXE";
        const categorie = p.tarif_categorie || "Sans catégorie";
        const k = `${date}\0${depart}\0${arrivee}\0${billet}\0${categorie}`;
        const cur = map.get(k) || { date, depart, arrivee, zone_numero: p.zone_numero, billet, categorie, nombre: 0, montant: 0 };
        if (p.zone_numero != null && (cur.zone_numero == null || p.zone_numero > cur.zone_numero)) {
          cur.zone_numero = p.zone_numero;
        }
        cur.nombre += Number(p.nombre) || 0;
        cur.montant += Number(p.montant) || 0;
        map.set(k, cur);
      }
      const rows = Array.from(map.values()).sort((a, b) =>
        a.date.localeCompare(b.date) ||
        a.depart.localeCompare(b.depart) ||
        a.arrivee.localeCompare(b.arrivee) ||
        a.billet.localeCompare(b.billet)
      );
      return { rows, rowCount: rows.length };
    }

    // --- TYPES MARCHANDISE & PARAMETRES MARCHANDISE ---
    if (/^SELECT id, nom, actif(?:, COALESCE\(tva_taux,\s*20\)::float8 AS tva_taux)? FROM types_marchandise( WHERE actif)? ORDER BY id$/i.test(sql)) {
      const actifOnly = /WHERE actif/i.test(sql);
      const rows = state.types_marchandise
        .filter((t) => !actifOnly || t.actif)
        .sort((a, b) => a.id - b.id)
        .map(({ id, nom, actif, tva_taux }) => ({ id, nom, actif, tva_taux: Number(tva_taux ?? 20) }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT nom(?:, COALESCE\(tva_taux,\s*20\)::float8 AS tva_taux)? FROM types_marchandise WHERE actif ORDER BY id$/i.test(sql)) {
      const rows = state.types_marchandise
        .filter((t) => t.actif)
        .sort((a, b) => a.id - b.id)
        .map((t) => ({ nom: t.nom, tva_taux: Number(t.tva_taux ?? 20) }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT nom, actif(?:, COALESCE\(tva_taux,\s*20\)::float8 AS tva_taux)? FROM types_marchandise$/i.test(sql)) {
      const rows = state.types_marchandise.map((t) => ({ nom: t.nom, actif: t.actif, tva_taux: Number(t.tva_taux ?? 20) }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT 1 FROM types_marchandise WHERE LOWER\(nom\)=LOWER\(\$1\) AND id <> \$2$/i.test(sql)) {
      const t = state.types_marchandise.find(
        (x) => x.nom.toLowerCase() === String(params[0]).toLowerCase() && x.id !== Number(params[1])
      );
      return { rows: t ? [{ "?column?": 1 }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^SELECT 1 FROM types_marchandise WHERE nom=\$1$/i.test(sql)) {
      const t = state.types_marchandise.find((x) => x.nom === params[0]);
      return { rows: t ? [{ "?column?": 1 }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^SELECT \* FROM types_marchandise WHERE id=\$1$/i.test(sql)) {
      const t = byId(state.types_marchandise, params[0]);
      return { rows: t ? [{ ...t }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^SELECT nom FROM types_marchandise WHERE id=\$1$/i.test(sql)) {
      const t = byId(state.types_marchandise, params[0]);
      return { rows: t ? [{ nom: t.nom }] : [], rowCount: t ? 1 : 0 };
    }
    if (/^INSERT INTO types_marchandise \(nom, actif(?:, tva_taux)?\)/i.test(sql)) {
      const tva = params[2] !== undefined ? Number(params[2]) : (String(params[0] || "").trim().toLowerCase() === "carburant" ? 0 : 20);
      const row = { id: seq.types_marchandise++, nom: params[0], actif: Boolean(params[1]), tva_taux: tva };
      state.types_marchandise.push(row);
      return { rows: [{ id: row.id, nom: row.nom, actif: row.actif, tva_taux: row.tva_taux }], rowCount: 1 };
    }
    if (/^UPDATE types_marchandise SET nom=\$1, actif=\$2, tva_taux=\$3 WHERE id=\$4/i.test(sql)) {
      const t = byId(state.types_marchandise, params[3]);
      if (!t) return { rows: [], rowCount: 0 };
      t.nom = params[0];
      t.actif = Boolean(params[1]);
      t.tva_taux = Number(params[2] ?? t.tva_taux ?? 20);
      return { rows: [{ id: t.id, nom: t.nom, actif: t.actif, tva_taux: t.tva_taux }], rowCount: 1 };
    }
    if (/^UPDATE types_marchandise SET nom=\$1, actif=\$2 WHERE id=\$3/i.test(sql)) {
      const t = byId(state.types_marchandise, params[2]);
      if (!t) return { rows: [], rowCount: 0 };
      t.nom = params[0];
      t.actif = Boolean(params[1]);
      return { rows: [{ id: t.id, nom: t.nom, actif: t.actif, tva_taux: Number(t.tva_taux ?? 20) }], rowCount: 1 };
    }
    if (/^DELETE FROM types_marchandise WHERE id=\$1$/i.test(sql)) {
      const before = state.types_marchandise.length;
      state.types_marchandise = state.types_marchandise.filter((t) => t.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.types_marchandise.length };
    }

    if (/^SELECT type, zone, tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise/i.test(sql)) {
      const rows = [...state.tarifs_marchandise]
        .sort((a, b) => a.zone - b.zone || a.type.localeCompare(b.type))
        .map((t) => ({ type: t.type, zone: t.zone, tarif_kg: Number(t.tarif_kg) }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT type, tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise WHERE zone=\$1$/i.test(sql)) {
      const rows = state.tarifs_marchandise
        .filter((t) => t.zone === Number(params[0]))
        .map((t) => ({ type: t.type, tarif_kg: Number(t.tarif_kg) }));
      return { rows, rowCount: rows.length };
    }
    if (/^INSERT INTO tarifs_marchandise \(type, zone, tarif_kg\)/i.test(sql)) {
      let existing = state.tarifs_marchandise.find((t) => t.type === params[0] && t.zone === Number(params[1]));
      if (existing) {
        existing.tarif_kg = Number(params[2]);
      } else {
        existing = { id: seq.tarifs_marchandise++, type: params[0], zone: Number(params[1]), tarif_kg: Number(params[2]) };
        state.tarifs_marchandise.push(existing);
      }
      return { rows: [{ type: existing.type, zone: existing.zone, tarif_kg: existing.tarif_kg }], rowCount: 1 };
    }
    if (/^UPDATE tarifs_marchandise SET zone=\$2 WHERE zone=\$1$/i.test(sql)) {
      state.tarifs_marchandise.forEach((t) => { if (t.zone === Number(params[0])) t.zone = Number(params[1]); });
      return { rows: [], rowCount: 0 };
    }
    if (/^UPDATE tarifs_marchandise SET type=\$2 WHERE type=\$1$/i.test(sql)) {
      state.tarifs_marchandise.forEach((t) => { if (t.type === params[0]) t.type = params[1]; });
      return { rows: [], rowCount: 0 };
    }
    if (/^DELETE FROM tarifs_marchandise WHERE zone=\$1$/i.test(sql)) {
      state.tarifs_marchandise = state.tarifs_marchandise.filter((t) => t.zone !== Number(params[0]));
      return { rows: [], rowCount: 0 };
    }

    if (/^SELECT valeur FROM parametres_marchandise WHERE cle='piqure_montant'$/i.test(sql)) {
      const p = state.parametres_marchandise.find((x) => x.cle === "piqure_montant");
      return { rows: p ? [{ valeur: p.valeur }] : [], rowCount: p ? 1 : 0 };
    }
    if (/^INSERT INTO parametres_marchandise \(cle, valeur\) VALUES \('piqure_montant',\$1\)/i.test(sql)) {
      let p = state.parametres_marchandise.find((x) => x.cle === "piqure_montant");
      if (p) p.valeur = String(params[0]);
      else state.parametres_marchandise.push({ cle: "piqure_montant", valeur: String(params[0]) });
      return { rows: [], rowCount: 1 };
    }

    // --- MARCHANDISES ---
    if (/^SELECT COUNT\(\*\) AS n FROM marchandises WHERE zone=\$1$/i.test(sql)) {
      const n = state.marchandises.filter((m) => m.zone === Number(params[0])).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^SELECT COUNT\(\*\) AS n FROM marchandises WHERE type_marchandise=\$1$/i.test(sql)) {
      const n = state.marchandises.filter((m) => m.type_marchandise === params[0]).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^UPDATE marchandises SET type_marchandise=\$2 WHERE type_marchandise=\$1$/i.test(sql)) {
      state.marchandises.forEach((m) => { if (m.type_marchandise === params[0]) m.type_marchandise = params[1]; });
      return { rows: [], rowCount: 0 };
    }
    if (/^SELECT id, nature AS designation, type_marchandise AS type/i.test(sql)) {
      const rows = state.marchandises
        .filter((m) => m.facture_id === Number(params[0]))
        .sort((a, b) => a.id - b.id)
        .map((m) => ({
          id: m.id,
          designation: m.nature,
          type: m.type_marchandise,
          sigle: m.sigle,
          nombre_colis: m.nombre_colis,
          poids_kg: Number(m.poids_kg) || 0,
          tarif_kg: Number(m.tarif_kg) || 0,
          tva_taux: Number(m.tva_taux) || 0,
          tva: Number(m.tva) || 0,
          montant_ht: Number(m.montant) || 0,
        }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT m\.id, TO_CHAR\(m\.date,'YYYY-MM-DD'\) AS date/i.test(sql)) {
      let list = filterMarchandises(sql, params)
        .map(joinMarchandise)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      const limMatch = sql.match(/LIMIT (\d+) OFFSET (\d+)/i);
      if (limMatch) {
        const limit = Number(limMatch[1]);
        const offset = Number(limMatch[2]);
        list = list.slice(offset, offset + limit);
      }
      return { rows: list, rowCount: list.length };
    }
    if (/^SELECT COUNT\(\*\)::int AS total, COALESCE\(SUM\(m\.nombre_colis\),0\)::int AS colis/i.test(sql)) {
      const list = filterMarchandises(sql, params);
      return {
        rows: [{
          total: list.length,
          colis: list.reduce((s, m) => s + (Number(m.nombre_colis) || 0), 0),
          town: list.reduce((s, m) => s + (Number(m.town) || 0), 0),
          poids: list.reduce((s, m) => s + (Number(m.poids_kg) || 0), 0),
          montant: list.reduce((s, m) => s + (Number(m.montant) || 0), 0),
        }],
        rowCount: 1,
      };
    }
    if (/MIN\(m\.date\) AS debut, MAX\(m\.date\) AS fin FROM marchandises m/i.test(sql)) {
      const list = filterMarchandises(sql, params);
      const dates = list.map((m) => m.date).filter(Boolean).sort();
      return {
        rows: [{
          expeditions: list.length,
          colis: list.reduce((s, m) => s + (Number(m.nombre_colis) || 0), 0),
          town: list.reduce((s, m) => s + (Number(m.town) || 0), 0),
          poids: list.reduce((s, m) => s + (Number(m.poids_kg) || 0), 0),
          montant: list.reduce((s, m) => s + (Number(m.montant) || 0), 0),
          debut: dates[0] || null,
          fin: dates[dates.length - 1] || null,
        }],
        rowCount: 1,
      };
    }
    if (/^SELECT COUNT\(\*\)::int AS expeditions, COALESCE\(SUM\(m\.nombre_colis\),0\)::int AS colis/i.test(sql)) {
      const list = filterMarchandises(sql, params);
      return {
        rows: [{
          expeditions: list.length,
          colis: list.reduce((s, m) => s + (Number(m.nombre_colis) || 0), 0),
          town: list.reduce((s, m) => s + (Number(m.town) || 0), 0),
          poids: list.reduce((s, m) => s + (Number(m.poids_kg) || 0), 0),
          montant: list.reduce((s, m) => s + (Number(m.montant) || 0), 0),
        }],
        rowCount: 1,
      };
    }
    if (/SELECT TO_CHAR\(m\.date,'([^']+)'\) AS periode, COALESCE\(NULLIF\(TRIM\(m\.client\),''\),'Sans client'\) AS client/i.test(sql)) {
      const fmt = sql.match(/SELECT TO_CHAR\(m\.date,'([^']+)'\) AS periode/i)[1];
      const list = filterMarchandises(sql, params).map(joinMarchandise);
      const map = new Map();
      for (const m of list) {
        const periode = formatPeriode(m.date, fmt);
        const client = (m.client || "").trim() || "Sans client";
        const depart = m.gare_depart_nom || "Inconnu";
        const arrivee = m.gare_arrivee_nom || "Inconnu";
        const zone = m.zone == null ? "Sans zone" : `Zone ${m.zone}`;
        const type = (m.type_marchandise || "").trim() || "Non précisé";
        const designation = (m.nature || "").trim() || "Non précisée";
        const k = `${periode}\0${client}\0${depart}\0${arrivee}\0${zone}\0${type}\0${designation}`;
        const cur = map.get(k) || {
          periode, client, depart, arrivee, zone, type, designation,
          expeditions: 0, colis: 0, town: 0, poids: 0, montant: 0,
        };
        cur.expeditions += 1;
        cur.colis += Number(m.nombre_colis) || 0;
        cur.town += Number(m.town) || 0;
        cur.poids += Number(m.poids_kg) || 0;
        cur.montant += Number(m.montant) || 0;
        map.set(k, cur);
      }
      const rows = Array.from(map.values()).sort((a, b) =>
        a.periode.localeCompare(b.periode) ||
        a.client.localeCompare(b.client) ||
        a.depart.localeCompare(b.depart) ||
        a.arrivee.localeCompare(b.arrivee) ||
        a.zone.localeCompare(b.zone) ||
        a.type.localeCompare(b.type) ||
        a.designation.localeCompare(b.designation)
      );
      return { rows, rowCount: rows.length };
    }
    if (/SELECT TO_CHAR\(m\.date,'YYYY-MM-DD'\) AS date, COALESCE\(gd\.nom,'Inconnu'\) AS depart/i.test(sql)) {
      const list = filterMarchandises(sql, params).map(joinMarchandise);
      const map = new Map();
      for (const m of list) {
        const date = m.date;
        const depart = m.gare_depart_nom || "Inconnu";
        const arrivee = m.gare_arrivee_nom || "Inconnu";
        const zone = m.zone;
        const type = m.type_marchandise || "Non précisé";
        const k = `${date}\0${depart}\0${arrivee}\0${zone}\0${type}`;
        const cur = map.get(k) || { date, depart, arrivee, zone, type, colis: 0, town: 0, poids: 0, montant: 0 };
        cur.colis += Number(m.nombre_colis) || 0;
        cur.town += Number(m.town) || 0;
        cur.poids += Number(m.poids_kg) || 0;
        cur.montant += Number(m.montant) || 0;
        map.set(k, cur);
      }
      const rows = Array.from(map.values()).sort((a, b) =>
        a.date.localeCompare(b.date) ||
        a.depart.localeCompare(b.depart) ||
        a.arrivee.localeCompare(b.arrivee) ||
        (a.zone || 0) - (b.zone || 0) ||
        a.type.localeCompare(b.type)
      );
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT COUNT\(\*\)::int AS n, COUNT\(DISTINCT m\.gare_depart_id\)::int AS gares FROM marchandises m/i.test(sql)) {
      const list = filterMarchandises(sql, params);
      return {
        rows: [{ n: list.length, gares: new Set(list.map((m) => m.gare_depart_id).filter(Boolean)).size }],
        rowCount: 1,
      };
    }
    if (/^INSERT INTO marchandises \(facture_id,/i.test(sql)) {
      const row = {
        id: seq.marchandises++,
        facture_id: params[0],
        date: params[1],
        heure: params[2],
        gare_depart_id: params[3],
        gare_arrivee_id: params[4],
        client: params[5],
        tel: params[6],
        nature: params[7],
        type_marchandise: params[8],
        sigle: params[9],
        nombre_colis: Number(params[10]) || 1,
        poids_kg: Number(params[11]) || 0,
        zone: params[12],
        tarif_kg: Number(params[13]) || 0,
        tva_taux: Number(params[14]) || 0,
        tva: Number(params[15]) || 0,
        montant: Number(params[16]) || 0,
        statut: "enregistre",
        agent_id: params[17],
        expediteur_nom: null,
        expediteur_tel: null,
        destinataire_nom: null,
        destinataire_tel: null,
        town: null,
        created_at: new Date().toISOString(),
      };
      state.marchandises.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^DELETE FROM marchandises WHERE facture_id=\$1$/i.test(sql)) {
      const before = state.marchandises.length;
      state.marchandises = state.marchandises.filter((m) => m.facture_id !== Number(params[0]));
      return { rows: [], rowCount: before - state.marchandises.length };
    }

    // --- FACTURES ---
    if (/FROM factures f LEFT JOIN gares gd/i.test(sql)) {
      let list = [...state.factures];
      if (/WHERE f\.id=\$1/i.test(sql)) {
        list = list.filter((f) => f.id === Number(params[0]));
      } else if (/WHERE f\.date = \$1/i.test(sql)) {
        list = list.filter((f) => f.date === params[0]);
      }
      list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      if (/LIMIT 200/i.test(sql)) list = list.slice(0, 200);
      const rows = list.map(joinFacture);
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT agent_id FROM factures WHERE id=\$1$/i.test(sql)) {
      const f = byId(state.factures, params[0]);
      return { rows: f ? [{ agent_id: f.agent_id }] : [], rowCount: f ? 1 : 0 };
    }
    if (/^INSERT INTO factures/i.test(sql)) {
      const row = {
        id: seq.factures++,
        date: params[0],
        heure: params[1],
        client: params[2],
        tel: params[3],
        gare_depart_id: params[4],
        gare_arrivee_id: params[5],
        zone: params[6],
        total_ht: Number(params[7]) || 0,
        total_tva: Number(params[8]) || 0,
        piqure_taux: 0,
        piqure: Number(params[9]) || 0,
        net: Number(params[10]) || 0,
        agent_id: params[11],
        created_at: new Date().toISOString(),
      };
      state.factures.push(row);
      return { rows: [{ id: row.id }], rowCount: 1 };
    }
    if (/^UPDATE factures SET date=\$1/i.test(sql)) {
      const f = byId(state.factures, params[11]);
      if (!f) return { rows: [], rowCount: 0 };
      Object.assign(f, {
        date: params[0],
        heure: params[1],
        client: params[2],
        tel: params[3],
        gare_depart_id: params[4],
        gare_arrivee_id: params[5],
        zone: params[6],
        total_ht: Number(params[7]) || 0,
        total_tva: Number(params[8]) || 0,
        piqure_taux: 0,
        piqure: Number(params[9]) || 0,
        net: Number(params[10]) || 0,
      });
      return { rows: [{ ...f }], rowCount: 1 };
    }
    if (/SELECT \(SELECT COUNT\(\*\) FROM factures\)::int AS factures, \(SELECT COUNT\(\*\) FROM marchandises\)::int AS lignes/i.test(sql)) {
      return {
        rows: [{ factures: state.factures.length, lignes: state.marchandises.length }],
        rowCount: 1,
      };
    }
    if (/^WITH l AS \(DELETE FROM marchandises RETURNING 1\) DELETE FROM factures$/i.test(sql)) {
      state.marchandises = [];
      state.factures = [];
      return { rows: [], rowCount: 0 };
    }
    if (/^DELETE FROM factures WHERE id=\$1$/i.test(sql)) {
      const id = Number(params[0]);
      const before = state.factures.length;
      state.factures = state.factures.filter((f) => f.id !== id);
      state.marchandises = state.marchandises.filter((m) => m.facture_id !== id);
      return { rows: [], rowCount: before - state.factures.length };
    }

    // --- PARAMETRES VOYAGEURS ---
    if (/^SELECT cle, valeur FROM parametres_voyageurs$/i.test(sql)) {
      return { rows: state.parametres_voyageurs.map((p) => ({ ...p })), rowCount: state.parametres_voyageurs.length };
    }
    if (/^INSERT INTO parametres_voyageurs \(cle, valeur\) VALUES \(\$1,\$2\)/i.test(sql)) {
      const existing = state.parametres_voyageurs.find((p) => p.cle === params[0]);
      if (existing) existing.valeur = String(params[1]);
      else state.parametres_voyageurs.push({ cle: params[0], valeur: String(params[1]) });
      return { rows: [], rowCount: 1 };
    }

    // --- DEPARTS & DISPONIBILITES ---
    if (/FROM departs/i.test(sql) && /^SELECT/i.test(sql)) {
      let list = [...state.departs];
      const whereMatch = sql.match(/WHERE\s+([\s\S]*?)(?:ORDER BY|LIMIT|$)/i);
      if (whereMatch) {
        const w = whereMatch[1];
        let m;
        if ((m = w.match(/TO_CHAR\(date,'YYYY-MM-DD'\)=\$(\d+)/i))) {
          list = list.filter((d) => d.date === params[Number(m[1]) - 1]);
        }
        if ((m = w.match(/date\s*>=\s*\$(\d+)/i))) {
          list = list.filter((d) => d.date >= params[Number(m[1]) - 1]);
        }
        if ((m = w.match(/date\s*<=\s*\$(\d+)/i))) {
          list = list.filter((d) => d.date <= params[Number(m[1]) - 1]);
        }
        if ((m = w.match(/id=\$1/i))) {
          list = list.filter((d) => d.id === Number(params[0]));
        }
      }
      list.sort((a, b) => a.date.localeCompare(b.date) || String(a.heure).localeCompare(String(b.heure)) || a.id - b.id);
      if (/LIMIT 1/i.test(sql)) list = list.slice(0, 1);
      return { rows: list.map((d) => ({ ...d })), rowCount: list.length };
    }
    if (/^INSERT INTO departs/i.test(sql)) {
      const row = {
        id: seq.departs++,
        date: params[0],
        heure: params[1] || "07:00",
        sens: params[2] || "Fianarantsoa → Manakara",
        capacite_1ere: Number(params[3]) || 32,
        capacite_2eme: Number(params[4]) || 80,
        statut: params[5] || "ouvert",
        notes: params[6] || null,
        created_at: new Date().toISOString(),
      };
      state.departs.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE departs SET/i.test(sql)) {
      const d = byId(state.departs, params[7]);
      if (!d) return { rows: [], rowCount: 0 };
      Object.assign(d, {
        date: params[0],
        heure: params[1] || "07:00",
        sens: params[2] || "Fianarantsoa → Manakara",
        capacite_1ere: Number(params[3]) || 32,
        capacite_2eme: Number(params[4]) || 80,
        statut: params[5] || "ouvert",
        notes: params[6] || null,
      });
      return { rows: [{ ...d }], rowCount: 1 };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM reservations WHERE depart_id=\$1/i.test(sql)) {
      const n = state.reservations.filter((r) => r.depart_id === Number(params[0]) && ["en_attente", "confirmee"].includes(r.statut)).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^DELETE FROM departs WHERE id=\$1$/i.test(sql)) {
      const before = state.departs.length;
      state.departs = state.departs.filter((d) => d.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.departs.length };
    }

    // --- RESERVATIONS ---
    if (/^SELECT r\.id, r\.depart_id, r\.nombre_places, r\.statut, t\.categorie FROM reservations r/i.test(sql)) {
      const rows = state.reservations
        .filter((r) => r.date_voyage === params[0] && ["en_attente", "confirmee"].includes(r.statut))
        .map((r) => ({
          id: r.id,
          depart_id: r.depart_id,
          nombre_places: Number(r.nombre_places) || 0,
          statut: r.statut,
          categorie: byId(state.tarifs, r.tarif_id)?.categorie || null,
        }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT p\.id, p\.nombre, t\.categorie FROM passagers p/i.test(sql)) {
      const rows = state.passagers
        .filter((p) => p.date === params[0])
        .map((p) => ({
          id: p.id,
          nombre: Number(p.nombre) || 0,
          categorie: byId(state.tarifs, p.tarif_id)?.categorie || null,
        }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT p\.id, TO_CHAR\(p\.date,'YYYY-MM-DD'\) AS date, p\.heure, p\.billet, p\.nombre, p\.montant/i.test(sql)) {
      const rows = state.passagers
        .filter((p) => p.client_id === Number(params[0]))
        .map(joinPassager)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id FROM reservations WHERE reference_paiement IS NOT NULL AND LOWER\(TRIM\(reference_paiement\)\)=LOWER\(TRIM\(\$1\)\)/i.test(sql)) {
      const ref = String(params[0] || "").trim().toLowerCase();
      const excludeId = Number(params[1]) || 0;
      const found = state.reservations.find(
        (r) =>
          r.reference_paiement &&
          String(r.reference_paiement).trim().toLowerCase() === ref &&
          !["annulee", "expiree"].includes(r.statut) &&
          r.id !== excludeId
      );
      return { rows: found ? [{ id: found.id }] : [], rowCount: found ? 1 : 0 };
    }
    if (/^SELECT passager_id FROM reservations WHERE passager_id IS NOT NULL$/i.test(sql)) {
      const rows = state.reservations
        .filter((r) => r.passager_id != null)
        .map((r) => ({ passager_id: r.passager_id }));
      return { rows, rowCount: rows.length };
    }
    if (/FROM reservations r LEFT JOIN gares gd/i.test(sql)) {
      const joinRes = (r) => {
        const gd = byId(state.gares, r.gare_depart_id);
        const ga = byId(state.gares, r.gare_arrivee_id);
        const z = byId(state.zones, r.zone_id);
        const t = byId(state.tarifs, r.tarif_id);
        const u = byId(state.users, r.agent_id);
        return {
          ...r,
          prix_unitaire: Number(r.prix_unitaire) || 0,
          montant_total: Number(r.montant_total) || 0,
          acompte: Number(r.acompte) || 0,
          mode_paiement: r.mode_paiement || "especes",
          reference_paiement: r.reference_paiement || null,
          paiement_verifie: Boolean(r.paiement_verifie),
          gare_depart_nom: gd?.nom || null,
          gare_depart_code: gd?.code || null,
          gare_arrivee_nom: ga?.nom || null,
          gare_arrivee_code: ga?.code || null,
          zone_numero: z?.numero ?? null,
          tarif_categorie: t?.categorie || null,
          agent_nom: u ? (u.nom || u.username) : null,
        };
      };
      let list = [...state.reservations];
      const whereMatch = sql.match(/WHERE\s+([\s\S]*?)(?:ORDER BY|LIMIT|$)/i);
      if (whereMatch) {
        const w = whereMatch[1];
        let m;
        if ((m = w.match(/r\.id\s*=\s*\$(\d+)/))) list = list.filter((r) => r.id === Number(params[Number(m[1]) - 1]));
        if ((m = w.match(/UPPER\(r\.reference\)\s*=\s*UPPER\(\$(\d+)\)/))) {
          const ref = String(params[Number(m[1]) - 1]).toUpperCase();
          list = list.filter((r) => r.reference.toUpperCase() === ref);
        }
        if ((m = w.match(/r\.client_id\s*=\s*\$(\d+)/))) list = list.filter((r) => r.client_id === Number(params[Number(m[1]) - 1]));
        if ((m = w.match(/r\.date_voyage\s*>=\s*\$(\d+)/))) list = list.filter((r) => r.date_voyage >= params[Number(m[1]) - 1]);
        if ((m = w.match(/r\.date_voyage\s*<=\s*\$(\d+)/))) list = list.filter((r) => r.date_voyage <= params[Number(m[1]) - 1]);
        if ((m = w.match(/r\.date_voyage\s*=\s*\$(\d+)/))) list = list.filter((r) => r.date_voyage === params[Number(m[1]) - 1]);
        if ((m = w.match(/r\.statut\s*=\s*\$(\d+)/))) list = list.filter((r) => r.statut === params[Number(m[1]) - 1]);
        if ((m = w.match(/r\.source\s*=\s*\$(\d+)/))) list = list.filter((r) => r.source === params[Number(m[1]) - 1]);
        if ((m = w.match(/r\.nom_client\s+ILIKE\s+\$(\d+)/))) {
          const pat = params[Number(m[1]) - 1];
          list = list.filter((r) =>
            ilikeMatch(r.nom_client, pat) ||
            ilikeMatch(r.telephone, pat) ||
            ilikeMatch(r.reference, pat) ||
            ilikeMatch(r.reference_paiement, pat)
          );
        }
      }
      list = list.map(joinRes).sort((a, b) => b.date_voyage.localeCompare(a.date_voyage) || b.id - a.id);
      const limMatch = sql.match(/LIMIT (\d+) OFFSET (\d+)/i);
      if (limMatch) {
        const limit = Number(limMatch[1]);
        const offset = Number(limMatch[2]);
        list = list.slice(offset, offset + limit);
      }
      return { rows: list, rowCount: list.length };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM reservations WHERE TO_CHAR\(date_voyage,'YYYY-MM-DD'\)=\$1$/i.test(sql)) {
      const n = state.reservations.filter((r) => r.date_voyage === params[0]).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^SELECT \* FROM reservations WHERE id=\$1$/i.test(sql)) {
      const r = byId(state.reservations, params[0]);
      return { rows: r ? [{ ...r }] : [], rowCount: r ? 1 : 0 };
    }
    if (/^INSERT INTO reservations/i.test(sql)) {
      const row = {
        id: seq.reservations++,
        reference: params[0],
        client_id: params[1] ?? null,
        nom_client: params[2],
        telephone: params[3],
        numero_cin: params[4] || null,
        date_voyage: params[5],
        heure_depart: params[6] || "07:00",
        depart_id: params[7] ?? null,
        gare_depart_id: params[8],
        gare_arrivee_id: params[9],
        zone_id: params[10],
        tarif_id: params[11],
        billet: params[12] || "FIXE",
        nombre_places: Number(params[13]) || 1,
        prix_unitaire: Number(params[14]) || 0,
        montant_total: Number(params[15]) || 0,
        acompte: Number(params[16]) || 0,
        mode_paiement: params[17] || "especes",
        reference_paiement: params[18] || null,
        paiement_verifie: Boolean(params[19]),
        statut: params[20] || "en_attente",
        source: params[21] || "guichet",
        date_expiration: params[22] || null,
        passager_id: null,
        agent_id: params[23] ?? null,
        notes: params[24] || null,
        created_at: new Date().toISOString(),
      };
      state.reservations.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE reservations SET nom_client=\$1,/i.test(sql)) {
      const r = byId(state.reservations, params[14]);
      if (!r) return { rows: [], rowCount: 0 };
      Object.assign(r, {
        nom_client: params[0],
        telephone: params[1],
        numero_cin: params[2] || null,
        date_voyage: params[3],
        heure_depart: params[4] || "07:00",
        depart_id: params[5] ?? null,
        gare_depart_id: params[6],
        gare_arrivee_id: params[7],
        zone_id: params[8],
        tarif_id: params[9],
        billet: params[10] || "FIXE",
        nombre_places: Number(params[11]) || 1,
        prix_unitaire: Number(params[12]) || 0,
        montant_total: Number(params[13]) || 0,
        acompte: Number(params[15]) || 0,
        notes: params[16] || null,
        mode_paiement: params[17] || "especes",
        reference_paiement: params[18] || null,
        paiement_verifie: Boolean(params[19]),
      });
      return { rows: [{ ...r }], rowCount: 1 };
    }
    if (/^UPDATE reservations SET statut='confirmee', acompte=\$1, mode_paiement=\$2, reference_paiement=\$3, paiement_verifie=\$4 WHERE id=\$5/i.test(sql)) {
      const r = byId(state.reservations, params[4]);
      if (!r) return { rows: [], rowCount: 0 };
      r.statut = "confirmee";
      r.acompte = Number(params[0]) || 0;
      r.mode_paiement = params[1] || "especes";
      r.reference_paiement = params[2] || null;
      r.paiement_verifie = Boolean(params[3]);
      return { rows: [{ ...r }], rowCount: 1 };
    }
    if (/^UPDATE reservations SET statut='convertie', acompte=montant_total, paiement_verifie=TRUE, passager_id=\$1 WHERE id=\$2/i.test(sql)) {
      const r = byId(state.reservations, params[1]);
      if (!r) return { rows: [], rowCount: 0 };
      r.statut = "convertie";
      r.acompte = Number(r.montant_total) || 0;
      r.paiement_verifie = true;
      r.passager_id = params[0];
      return { rows: [{ ...r }], rowCount: 1 };
    }
    if (/^UPDATE reservations SET statut='annulee' WHERE id=\$1/i.test(sql)) {
      const r = byId(state.reservations, params[0]);
      if (!r) return { rows: [], rowCount: 0 };
      r.statut = "annulee";
      return { rows: [{ ...r }], rowCount: 1 };
    }
    if (/^UPDATE reservations SET statut='expiree' WHERE statut='en_attente'/i.test(sql)) {
      const today = params[0];
      const nowIso = new Date().toISOString();
      let count = 0;
      state.reservations.forEach((r) => {
        if (r.statut === "en_attente" && ((r.date_expiration && r.date_expiration < nowIso) || r.date_voyage < today)) {
          r.statut = "expiree";
          count++;
        }
      });
      return { rows: [], rowCount: count };
    }
    if (/^DELETE FROM reservations WHERE id=\$1$/i.test(sql)) {
      const before = state.reservations.length;
      state.reservations = state.reservations.filter((r) => r.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.reservations.length };
    }

    // --- BADGES, CONVERSATIONS & MESSAGES ---
    if (/^SELECT COUNT\(\*\)::int AS n FROM reservations WHERE statut='en_attente'$/i.test(sql)) {
      const n = state.reservations.filter((r) => r.statut === "en_attente").length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM messages WHERE sender_type='client' AND lu_par_caissier=FALSE$/i.test(sql)) {
      const n = state.messages.filter((m) => m.sender_type === "client" && !m.lu_par_caissier).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM messages WHERE conversation_id=\$1 AND sender_type='caissier' AND lu_par_client=FALSE$/i.test(sql)) {
      const cid = Number(params[0]);
      const n = state.messages.filter((m) => m.conversation_id === cid && m.sender_type === "caissier" && !m.lu_par_client).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (/^SELECT \* FROM conversations WHERE telephone_key=\$1$/i.test(sql)) {
      const c = state.conversations.find((x) => x.telephone_key === params[0]);
      return { rows: c ? [{ ...c }] : [], rowCount: c ? 1 : 0 };
    }
    if (/^SELECT \* FROM conversations WHERE id=\$1$/i.test(sql)) {
      const c = byId(state.conversations, params[0]);
      return { rows: c ? [{ ...c }] : [], rowCount: c ? 1 : 0 };
    }
    if (/FROM conversations c ORDER BY c\.updated_at DESC/i.test(sql)) {
      const rows = [...state.conversations]
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)) || b.id - a.id)
        .map((c) => {
          const msgs = state.messages
            .filter((m) => m.conversation_id === c.id)
            .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id);
          const last = msgs[msgs.length - 1] || null;
          return {
            ...c,
            unread_caissier: msgs.filter((m) => m.sender_type === "client" && !m.lu_par_caissier).length,
            last_message: last?.contenu || null,
            last_sender_type: last?.sender_type || null,
            last_sender_name: last?.sender_name || null,
            last_sujet: last?.sujet || null,
            last_message_at: last?.created_at || null,
            total_messages: msgs.length,
          };
        });
      return { rows, rowCount: rows.length };
    }
    if (/^INSERT INTO conversations \(telephone, telephone_key, client_nom\)/i.test(sql)) {
      const now = new Date().toISOString();
      const row = {
        id: seq.conversations++,
        telephone: params[0],
        telephone_key: params[1],
        client_nom: params[2] || null,
        created_at: now,
        updated_at: now,
      };
      state.conversations.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE conversations SET telephone=\$1, client_nom=COALESCE\(\$2, client_nom\), updated_at=NOW\(\) WHERE id=\$3/i.test(sql)) {
      const c = byId(state.conversations, params[2]);
      if (!c) return { rows: [], rowCount: 0 };
      c.telephone = params[0];
      if (params[1]) c.client_nom = params[1];
      c.updated_at = new Date().toISOString();
      return { rows: [{ ...c }], rowCount: 1 };
    }
    if (/^UPDATE conversations SET updated_at=NOW\(\) WHERE id=\$1$/i.test(sql)) {
      const c = byId(state.conversations, params[0]);
      if (c) c.updated_at = new Date().toISOString();
      return { rows: [], rowCount: c ? 1 : 0 };
    }
    if (/FROM messages WHERE conversation_id=\$1 ORDER BY created_at ASC/i.test(sql)) {
      const cid = Number(params[0]);
      const rows = state.messages
        .filter((m) => m.conversation_id === cid)
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id)
        .map((m) => ({ ...m }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT \* FROM messages WHERE id=\$1$/i.test(sql)) {
      const m = byId(state.messages, params[0]);
      return { rows: m ? [{ ...m }] : [], rowCount: m ? 1 : 0 };
    }
    if (/^INSERT INTO messages \(conversation_id, sender_type, sender_id, sender_name, sujet, contenu, lu_par_caissier, lu_par_client\)/i.test(sql)) {
      const row = {
        id: seq.messages++,
        conversation_id: Number(params[0]),
        sender_type: params[1],
        sender_id: params[2] ?? null,
        sender_name: params[3],
        sujet: params[4] || null,
        contenu: params[5],
        lu_par_caissier: Boolean(params[6]),
        lu_par_client: Boolean(params[7]),
        created_at: new Date().toISOString(),
      };
      state.messages.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^UPDATE messages SET lu_par_caissier=TRUE WHERE conversation_id=\$1 AND sender_type='client' AND lu_par_caissier=FALSE$/i.test(sql)) {
      const cid = Number(params[0]);
      let count = 0;
      state.messages.forEach((m) => {
        if (m.conversation_id === cid && m.sender_type === "client" && !m.lu_par_caissier) {
          m.lu_par_caissier = true;
          count++;
        }
      });
      return { rows: [], rowCount: count };
    }
    if (/^UPDATE messages SET lu_par_client=TRUE WHERE conversation_id=\$1 AND sender_type='caissier' AND lu_par_client=FALSE$/i.test(sql)) {
      const cid = Number(params[0]);
      let count = 0;
      state.messages.forEach((m) => {
        if (m.conversation_id === cid && m.sender_type === "caissier" && !m.lu_par_client) {
          m.lu_par_client = true;
          count++;
        }
      });
      return { rows: [], rowCount: count };
    }
    if (/^DELETE FROM messages WHERE id=\$1$/i.test(sql)) {
      const before = state.messages.length;
      state.messages = state.messages.filter((m) => m.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.messages.length };
    }

    // --- MESSAGERIE INTERNE STAFF ---
    if (/FROM messages_internes m LEFT JOIN messages_internes_lectures l/i.test(sql)) {
      const uid = Number(params[0]);
      const lectMap = {};
      state.messages_internes_lectures.forEach((l) => {
        if (l.user_id === uid) lectMap[l.canal] = Number(l.last_read_id) || 0;
      });
      const counts = {};
      state.messages_internes.forEach((m) => {
        const lastRead = lectMap[m.canal] || 0;
        if (m.id > lastRead && Number(m.sender_id || 0) !== uid) {
          counts[m.canal] = (counts[m.canal] || 0) + 1;
        }
      });
      const rows = Object.entries(counts).map(([canal, n]) => ({ canal, n }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT canal, COUNT\(\*\)::int AS total_messages FROM messages_internes GROUP BY canal$/i.test(sql)) {
      const counts = {};
      state.messages_internes.forEach((m) => {
        counts[m.canal] = (counts[m.canal] || 0) + 1;
      });
      const rows = Object.entries(counts).map(([canal, total_messages]) => ({ canal, total_messages }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT role, COUNT\(\*\)::int AS n FROM users WHERE actif=TRUE GROUP BY role$/i.test(sql)) {
      const counts = {};
      state.users.forEach((u) => {
        if (u.actif) counts[u.role] = (counts[u.role] || 0) + 1;
      });
      const rows = Object.entries(counts).map(([role, n]) => ({ role, n }));
      return { rows, rowCount: rows.length };
    }
    if (/FROM messages_internes WHERE canal=\$1 ORDER BY id DESC LIMIT 1$/i.test(sql)) {
      const canal = params[0];
      const list = state.messages_internes.filter((m) => m.canal === canal).sort((a, b) => b.id - a.id);
      return { rows: list.length ? [{ ...list[0] }] : [], rowCount: list.length ? 1 : 0 };
    }
    if (/FROM messages_internes WHERE canal=\$1 ORDER BY created_at ASC/i.test(sql)) {
      const canal = params[0];
      const rows = state.messages_internes
        .filter((m) => m.canal === canal)
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id)
        .map((m) => ({ ...m }));
      return { rows, rowCount: rows.length };
    }
    if (/FROM messages_internes_lectures l JOIN users u ON u\.id = l\.user_id WHERE l\.canal=\$1/i.test(sql)) {
      const canal = params[0];
      const rows = state.messages_internes_lectures
        .filter((l) => l.canal === canal)
        .map((l) => {
          const u = byId(state.users, l.user_id);
          if (!u || !u.actif) return null;
          return {
            user_id: l.user_id,
            canal: l.canal,
            last_read_id: l.last_read_id,
            role: u.role,
            nom: u.nom || u.username,
          };
        })
        .filter(Boolean);
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT COALESCE\(MAX\(id\), 0\)::int AS max_id FROM messages_internes WHERE canal=\$1$/i.test(sql)) {
      const canal = params[0];
      const maxId = state.messages_internes
        .filter((m) => m.canal === canal)
        .reduce((acc, m) => Math.max(acc, m.id), 0);
      return { rows: [{ max_id: maxId }], rowCount: 1 };
    }
    if (/^INSERT INTO messages_internes_lectures/i.test(sql)) {
      const uid = Number(params[0]);
      const canal = params[1];
      const maxId = Number(params[2]) || 0;
      const now = new Date().toISOString();
      const existing = state.messages_internes_lectures.find((l) => l.user_id === uid && l.canal === canal);
      if (existing) {
        existing.last_read_id = Math.max(Number(existing.last_read_id) || 0, maxId);
        existing.updated_at = now;
      } else {
        state.messages_internes_lectures.push({
          user_id: uid,
          canal,
          last_read_id: maxId,
          updated_at: now,
        });
      }
      return { rows: [], rowCount: 1 };
    }
    if (/^INSERT INTO messages_internes \(canal, sender_id, sender_role, sender_name, sujet, contenu\)/i.test(sql)) {
      const row = {
        id: seq.messages_internes++,
        canal: params[0],
        sender_id: params[1] != null ? Number(params[1]) : null,
        sender_role: params[2],
        sender_name: params[3],
        sujet: params[4] || null,
        contenu: params[5],
        created_at: new Date().toISOString(),
      };
      state.messages_internes.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (/^SELECT \* FROM messages_internes WHERE id=\$1$/i.test(sql)) {
      const m = byId(state.messages_internes, params[0]);
      return { rows: m ? [{ ...m }] : [], rowCount: m ? 1 : 0 };
    }
    if (/^DELETE FROM messages_internes WHERE id=\$1$/i.test(sql)) {
      const before = state.messages_internes.length;
      state.messages_internes = state.messages_internes.filter((m) => m.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.messages_internes.length };
    }

    // --- DESIGNATIONS MARCHANDISE ---
    if (/^SELECT id, type, nom, actif FROM designations_marchandise( WHERE actif)? ORDER BY id$/i.test(sql)) {
      const actifOnly = /WHERE actif/i.test(sql);
      const rows = state.designations_marchandise
        .filter((d) => !actifOnly || d.actif)
        .sort((a, b) => a.id - b.id)
        .map(({ id, type, nom, actif }) => ({ id, type, nom, actif }));
      return { rows, rowCount: rows.length };
    }
    if (/^SELECT id, type, nom, actif FROM designations_marchandise WHERE type=\$1 AND LOWER\(nom\)=LOWER\(\$2\)$/i.test(sql)) {
      const t = String(params[0] || "");
      const n = String(params[1] || "").toLowerCase();
      const d = state.designations_marchandise.find((x) => x.type === t && String(x.nom).toLowerCase() === n);
      return { rows: d ? [{ id: d.id, type: d.type, nom: d.nom, actif: d.actif }] : [], rowCount: d ? 1 : 0 };
    }
    if (/^INSERT INTO designations_marchandise \(type, nom, actif\)/i.test(sql)) {
      const row = {
        id: seq.designations_marchandise++,
        type: params[0],
        nom: params[1],
        actif: Boolean(params[2]),
        created_at: new Date().toISOString(),
      };
      state.designations_marchandise.push(row);
      return { rows: [{ id: row.id, type: row.type, nom: row.nom, actif: row.actif }], rowCount: 1 };
    }
    if (/^UPDATE designations_marchandise SET nom=\$1, actif=TRUE WHERE id=\$2/i.test(sql)) {
      const d = byId(state.designations_marchandise, params[1]);
      if (!d) return { rows: [], rowCount: 0 };
      d.nom = params[0];
      d.actif = true;
      return { rows: [{ id: d.id, type: d.type, nom: d.nom, actif: d.actif }], rowCount: 1 };
    }
    if (/^UPDATE designations_marchandise SET type=\$2 WHERE type=\$1$/i.test(sql)) {
      state.designations_marchandise.forEach((d) => {
        if (d.type === params[0]) d.type = params[1];
      });
      return { rows: [], rowCount: 0 };
    }
    if (/^DELETE FROM designations_marchandise WHERE id=\$1$/i.test(sql)) {
      const before = state.designations_marchandise.length;
      state.designations_marchandise = state.designations_marchandise.filter((d) => d.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.designations_marchandise.length };
    }

    console.warn("[mockDb] Unhandled query:", sql);
    return { rows: [], rowCount: 0 };
  }

  return {
    query,
    connect: async () => ({
      query,
      release: () => {},
    }),
  };
}

module.exports = { createMockDb };
