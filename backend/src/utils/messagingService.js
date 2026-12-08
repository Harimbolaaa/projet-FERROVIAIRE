const { HttpError, texte } = require("./http");

function normaliserTelephone(raw) {
  const display = texte(raw);
  if (!display || display.length < 6 || display.length > 25 || !/^[0-9+\s.-]+$/.test(display)) {
    throw new HttpError(400, "Numéro de téléphone invalide.");
  }
  const key = display.replace(/[^0-9]/g, "");
  if (key.length < 6) {
    throw new HttpError(400, "Numéro de téléphone invalide (au moins 6 chiffres).");
  }
  return { display, key };
}

async function getBadges(db) {
  const [resRow, msgRow] = await Promise.all([
    db.query("SELECT COUNT(*)::int AS n FROM reservations WHERE statut='en_attente'"),
    db.query("SELECT COUNT(*)::int AS n FROM messages WHERE sender_type='client' AND lu_par_caissier=FALSE"),
  ]);
  return {
    nouvelles_reservations: Number(resRow.rows[0]?.n || 0),
    messages_non_lus: Number(msgRow.rows[0]?.n || 0),
  };
}

async function findOrCreateConversation(db, rawTelephone, rawClientNom = null) {
  const { display, key } = normaliserTelephone(rawTelephone);
  let clientNom = texte(rawClientNom);
  if (clientNom && clientNom.length > 80) clientNom = clientNom.slice(0, 80);

  if (!clientNom) {
    const cl = await db.query(
      "SELECT id, nom, telephone, numero_cin, email, type_client FROM clients WHERE TRIM(telephone)=TRIM($1) ORDER BY id DESC LIMIT 1",
      [display]
    );
    if (cl.rows[0]?.nom) clientNom = cl.rows[0].nom;
  }

  const existing = (await db.query("SELECT * FROM conversations WHERE telephone_key=$1", [key])).rows[0];
  if (existing) {
    const updated = (
      await db.query(
        "UPDATE conversations SET telephone=$1, client_nom=COALESCE($2, client_nom), updated_at=NOW() WHERE id=$3 RETURNING *",
        [display, clientNom || null, existing.id]
      )
    ).rows[0];
    return updated;
  }

  const created = (
    await db.query(
      "INSERT INTO conversations (telephone, telephone_key, client_nom) VALUES ($1,$2,$3) RETURNING *",
      [display, key, clientNom || null]
    )
  ).rows[0];
  return created;
}

async function listConversations(db, search = "") {
  const rows = (
    await db.query(`
      SELECT c.id, c.telephone, c.telephone_key, c.client_nom, c.created_at, c.updated_at,
        (SELECT COUNT(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.sender_type='client' AND m.lu_par_caissier=FALSE) AS unread_caissier,
        (SELECT m.contenu FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message,
        (SELECT m.sender_type FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_sender_type,
        (SELECT m.sender_name FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_sender_name,
        (SELECT m.sujet FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_sujet,
        (SELECT m.created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_message_at,
        (SELECT COUNT(*)::int FROM messages m WHERE m.conversation_id=c.id) AS total_messages
      FROM conversations c
      ORDER BY c.updated_at DESC, c.id DESC
    `)
  ).rows;

  const q = (texte(search) || "").toLowerCase();
  const qDigits = q.replace(/[^0-9]/g, "");
  if (!q) return rows;

  return rows.filter(
    (c) =>
      String(c.telephone || "").toLowerCase().includes(q) ||
      (qDigits && String(c.telephone_key || "").includes(qDigits)) ||
      String(c.client_nom || "").toLowerCase().includes(q) ||
      String(c.last_message || "").toLowerCase().includes(q) ||
      String(c.last_sujet || "").toLowerCase().includes(q)
  );
}

async function getConversationWithMessages(db, conversationId) {
  const conv = (await db.query("SELECT * FROM conversations WHERE id=$1", [conversationId])).rows[0];
  if (!conv) throw new HttpError(404, "Conversation introuvable.");
  const messages = (
    await db.query(
      "SELECT id, conversation_id, sender_type, sender_id, sender_name, sujet, contenu, lu_par_caissier, lu_par_client, created_at FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC, id ASC",
      [conversationId]
    )
  ).rows;
  const unreadClient = Number(
    (
      await db.query(
        "SELECT COUNT(*)::int AS n FROM messages WHERE conversation_id=$1 AND sender_type='caissier' AND lu_par_client=FALSE",
        [conversationId]
      )
    ).rows[0]?.n || 0
  );
  return { conversation: conv, messages, unread_client: unreadClient };
}

async function createMessage(db, { conversationId, senderType, senderId = null, senderName, sujet = null, contenu }) {
  const cleanText = String(contenu ?? "").trim();
  if (!cleanText) throw new HttpError(400, "Saisissez un message avant d'envoyer.");
  if (cleanText.length > 2000) throw new HttpError(400, "Le message ne doit pas dépasser 2000 caractères.");

  let cleanSujet = texte(sujet);
  if (cleanSujet && cleanSujet.length > 80) cleanSujet = cleanSujet.slice(0, 80);

  const conv = (await db.query("SELECT * FROM conversations WHERE id=$1", [conversationId])).rows[0];
  if (!conv) throw new HttpError(404, "Conversation introuvable.");

  const luCaissier = senderType === "caissier";
  const luClient = senderType === "client";

  const msg = (
    await db.query(
      "INSERT INTO messages (conversation_id, sender_type, sender_id, sender_name, sujet, contenu, lu_par_caissier, lu_par_client) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
      [conv.id, senderType, senderId, senderName, cleanSujet || null, cleanText, luCaissier, luClient]
    )
  ).rows[0];

  await db.query("UPDATE conversations SET updated_at=NOW() WHERE id=$1", [conv.id]);
  return msg;
}

async function markConversationRead(db, conversationId, reader) {
  const conv = (await db.query("SELECT * FROM conversations WHERE id=$1", [conversationId])).rows[0];
  if (!conv) throw new HttpError(404, "Conversation introuvable.");

  if (reader === "caissier") {
    await db.query(
      "UPDATE messages SET lu_par_caissier=TRUE WHERE conversation_id=$1 AND sender_type='client' AND lu_par_caissier=FALSE",
      [conversationId]
    );
  } else {
    await db.query(
      "UPDATE messages SET lu_par_client=TRUE WHERE conversation_id=$1 AND sender_type='caissier' AND lu_par_client=FALSE",
      [conversationId]
    );
  }
}

async function deleteMessage(db, messageId, actor) {
  const msg = (await db.query("SELECT * FROM messages WHERE id=$1", [messageId])).rows[0];
  if (!msg) throw new HttpError(404, "Message introuvable.");

  if (actor.role === "client") {
    if (msg.conversation_id !== Number(actor.conversationId) || msg.sender_type !== "client") {
      throw new HttpError(403, "Vous ne pouvez supprimer que vos propres messages.");
    }
  } else if (actor.role !== "staff") {
    throw new HttpError(403, "Action non autorisée.");
  }

  await db.query("DELETE FROM messages WHERE id=$1", [msg.id]);
  return msg;
}

module.exports = {
  normaliserTelephone,
  getBadges,
  findOrCreateConversation,
  listConversations,
  getConversationWithMessages,
  createMessage,
  markConversationRead,
  deleteMessage,
};
