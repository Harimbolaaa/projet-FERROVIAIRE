const { HttpError, texte } = require("./http");
const { getBadges } = require("./messagingService");

const CANALS = ["caissier", "marchandise", "groupe"];

const CANALS_BY_ROLE = {
  admin: ["caissier", "marchandise", "groupe"],
  caissier: ["caissier", "groupe"],
  marchandise: ["marchandise", "groupe"],
};

const ROLES_BY_CANAL = {
  caissier: ["admin", "caissier"],
  marchandise: ["admin", "marchandise"],
  groupe: ["admin", "caissier", "marchandise"],
};

function canAccessCanal(role, canal) {
  return Boolean(CANALS_BY_ROLE[role] && CANALS_BY_ROLE[role].includes(canal));
}

function allowedCanalsForRole(role) {
  return CANALS_BY_ROLE[role] ? [...CANALS_BY_ROLE[role]] : [];
}

function rolesForCanal(canal) {
  return ROLES_BY_CANAL[canal] ? [...ROLES_BY_CANAL[canal]] : [];
}

async function getInternalUnreadByCanal(db, user) {
  const allowed = allowedCanalsForRole(user?.role);
  const canaux = { caissier: 0, marchandise: 0, groupe: 0 };
  if (!user || !user.id || allowed.length === 0) {
    return { canaux, total: 0 };
  }

  const r = await db.query(
    `SELECT m.canal, COUNT(*)::int AS n
     FROM messages_internes m
     LEFT JOIN messages_internes_lectures l ON l.canal = m.canal AND l.user_id = $1
     WHERE m.id > COALESCE(l.last_read_id, 0)
       AND COALESCE(m.sender_id, 0) <> $1
     GROUP BY m.canal`,
    [Number(user.id)]
  );

  let total = 0;
  for (const row of r.rows) {
    if (allowed.includes(row.canal)) {
      const count = Number(row.n) || 0;
      canaux[row.canal] = count;
      total += count;
    }
  }
  return { canaux, total };
}

async function getStaffBadges(db, user) {
  const canGroup = canAccessCanal(user?.role, "groupe");
  const [internal, caisseBadges, latestGroupeRes] = await Promise.all([
    getInternalUnreadByCanal(db, user),
    user && (user.role === "caissier" || user.role === "admin")
      ? getBadges(db)
      : Promise.resolve({ nouvelles_reservations: 0, messages_non_lus: 0 }),
    canGroup
      ? db.query(
          "SELECT id, canal, sender_id, sender_role, sender_name, sujet, contenu, created_at FROM messages_internes WHERE canal=$1 ORDER BY id DESC LIMIT 1",
          ["groupe"]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  return {
    nouvelles_reservations: Number(caisseBadges.nouvelles_reservations) || 0,
    messages_non_lus: Number(caisseBadges.messages_non_lus) || 0,
    internes_non_lus: internal.total,
    canaux: internal.canaux,
    latest_groupe: latestGroupeRes.rows?.[0] || null,
  };
}

async function listInternalChannelsSummary(db, user) {
  const allowed = allowedCanalsForRole(user?.role);
  if (!user || allowed.length === 0) return { canaux: [], effectifs: {} };

  const [unreadInfo, countsRes, usersRes, ...lastMsgs] = await Promise.all([
    getInternalUnreadByCanal(db, user),
    db.query("SELECT canal, COUNT(*)::int AS total_messages FROM messages_internes GROUP BY canal"),
    db.query("SELECT role, COUNT(*)::int AS n FROM users WHERE actif=TRUE GROUP BY role"),
    ...allowed.map((canal) =>
      db.query(
        "SELECT id, canal, sender_id, sender_role, sender_name, sujet, contenu, created_at FROM messages_internes WHERE canal=$1 ORDER BY id DESC LIMIT 1",
        [canal]
      )
    ),
  ]);

  const totalsMap = {};
  for (const row of countsRes.rows) {
    totalsMap[row.canal] = Number(row.total_messages) || 0;
  }

  const effectifs = { admin: 0, caissier: 0, marchandise: 0 };
  for (const row of usersRes.rows) {
    if (row.role in effectifs) effectifs[row.role] = Number(row.n) || 0;
  }

  const canaux = allowed.map((canal, idx) => {
    const last = lastMsgs[idx]?.rows?.[0] || null;
    return {
      canal,
      unread: unreadInfo.canaux[canal] || 0,
      total_messages: totalsMap[canal] || 0,
      last_message: last ? last.contenu : null,
      last_sender_name: last ? last.sender_name : null,
      last_sender_role: last ? last.sender_role : null,
      last_sujet: last ? last.sujet : null,
      last_message_at: last ? last.created_at : null,
    };
  });

  return { canaux, effectifs };
}

async function getInternalMessages(db, canal, user) {
  if (!CANALS.includes(canal)) {
    throw new HttpError(400, "Canal interne invalide.");
  }
  if (!canAccessCanal(user?.role, canal)) {
    throw new HttpError(403, "Accès refusé à ce canal interne.");
  }

  const [msgsRes, lecturesRes] = await Promise.all([
    db.query(
      "SELECT id, canal, sender_id, sender_role, sender_name, sujet, contenu, created_at FROM messages_internes WHERE canal=$1 ORDER BY created_at ASC, id ASC",
      [canal]
    ),
    db.query(
      "SELECT l.user_id, l.canal, l.last_read_id, u.role, COALESCE(u.nom, u.username) AS nom FROM messages_internes_lectures l JOIN users u ON u.id = l.user_id WHERE l.canal=$1 AND u.actif=TRUE",
      [canal]
    ),
  ]);

  return {
    canal,
    messages: msgsRes.rows,
    lectures: lecturesRes.rows,
  };
}

async function markInternalCanalRead(db, canal, user) {
  if (!CANALS.includes(canal)) {
    throw new HttpError(400, "Canal interne invalide.");
  }
  if (!canAccessCanal(user?.role, canal)) {
    throw new HttpError(403, "Accès refusé à ce canal interne.");
  }

  const maxRes = await db.query(
    "SELECT COALESCE(MAX(id), 0)::int AS max_id FROM messages_internes WHERE canal=$1",
    [canal]
  );
  const maxId = Number(maxRes.rows[0]?.max_id || 0);

  await db.query(
    `INSERT INTO messages_internes_lectures (user_id, canal, last_read_id, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id, canal) DO UPDATE SET last_read_id = GREATEST(messages_internes_lectures.last_read_id, EXCLUDED.last_read_id), updated_at = NOW()`,
    [Number(user.id), canal, maxId]
  );

  return { canal, last_read_id: maxId };
}

async function createInternalMessage(db, { canal, user, sujet = null, contenu }) {
  if (!CANALS.includes(canal)) {
    throw new HttpError(400, "Canal interne invalide.");
  }
  if (!canAccessCanal(user?.role, canal)) {
    throw new HttpError(403, "Vous n'êtes pas autorisé à écrire dans ce canal.");
  }

  const cleanText = String(contenu ?? "").trim();
  if (!cleanText) throw new HttpError(400, "Saisissez un message avant d'envoyer.");
  if (cleanText.length > 2000) throw new HttpError(400, "Le message ne doit pas dépasser 2000 caractères.");

  let cleanSujet = texte(sujet);
  if (cleanSujet && cleanSujet.length > 80) cleanSujet = cleanSujet.slice(0, 80);

  const senderName = user.nom || user.username;
  const r = await db.query(
    "INSERT INTO messages_internes (canal, sender_id, sender_role, sender_name, sujet, contenu) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, canal, sender_id, sender_role, sender_name, sujet, contenu, created_at",
    [canal, Number(user.id), user.role, senderName, cleanSujet || null, cleanText]
  );
  const msg = r.rows[0];

  await db.query(
    `INSERT INTO messages_internes_lectures (user_id, canal, last_read_id, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id, canal) DO UPDATE SET last_read_id = GREATEST(messages_internes_lectures.last_read_id, EXCLUDED.last_read_id), updated_at = NOW()`,
    [Number(user.id), canal, Number(msg.id)]
  );

  return msg;
}

async function deleteInternalMessage(db, messageId, user) {
  const r = await db.query("SELECT * FROM messages_internes WHERE id=$1", [Number(messageId)]);
  const msg = r.rows[0];
  if (!msg) throw new HttpError(404, "Message introuvable.");

  if (user.role !== "admin" && Number(msg.sender_id) !== Number(user.id)) {
    throw new HttpError(403, "Vous ne pouvez supprimer que vos propres messages.");
  }

  await db.query("DELETE FROM messages_internes WHERE id=$1", [msg.id]);
  return msg;
}

module.exports = {
  CANALS,
  canAccessCanal,
  allowedCanalsForRole,
  rolesForCanal,
  getInternalUnreadByCanal,
  getStaffBadges,
  listInternalChannelsSummary,
  getInternalMessages,
  markInternalCanalRead,
  createInternalMessage,
  deleteInternalMessage,
};
