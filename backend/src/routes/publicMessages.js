const express = require("express");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");
const { getJwtSecret } = require("../middleware/auth");
const { wrap, toInt, HttpError } = require("../utils/http");
const {
  findOrCreateConversation,
  getConversationWithMessages,
  createMessage,
  markConversationRead,
  deleteMessage,
} = require("../utils/messagingService");
const { emitToStaff, emitToConversation, broadcastBadges } = require("../realtime");

const router = express.Router();

async function publicChatAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Identifiez-vous d'abord avec votre numéro de téléphone." });
  const token = header.replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || decoded.scope !== "public_chat") {
      return res.status(401).json({ error: "Session de messagerie invalide." });
    }
    const conv = (await pool.query("SELECT * FROM conversations WHERE id=$1", [decoded.conversationId])).rows[0];
    if (!conv || conv.telephone_key !== decoded.telephoneKey) {
      return res.status(401).json({ error: "Conversation expirée ou introuvable." });
    }
    req.chat = {
      conversationId: conv.id,
      telephoneKey: conv.telephone_key,
      conversation: conv,
    };
    next();
  } catch {
    return res.status(401).json({ error: "Session de messagerie expirée." });
  }
}

router.post("/session", wrap(async (req, res) => {
  const conv = await findOrCreateConversation(pool, req.body.telephone, req.body.client_nom);
  const chatToken = jwt.sign(
    { scope: "public_chat", conversationId: conv.id, telephoneKey: conv.telephone_key },
    getJwtSecret(),
    { expiresIn: "30d" }
  );
  const data = await getConversationWithMessages(pool, conv.id);
  emitToStaff("conversation:updated", { conversationId: conv.id });
  res.json({ chatToken, ...data });
}));

router.get("/", publicChatAuth, wrap(async (req, res) => {
  res.json(await getConversationWithMessages(pool, req.chat.conversationId));
}));

router.post("/", publicChatAuth, wrap(async (req, res) => {
  const conv = req.chat.conversation;
  const msg = await createMessage(pool, {
    conversationId: conv.id,
    senderType: "client",
    senderId: null,
    senderName: conv.telephone,
    sujet: req.body.sujet,
    contenu: req.body.contenu,
  });
  emitToConversation(conv.id, "message:new", { conversationId: conv.id, message: msg });
  await broadcastBadges(pool);
  res.json({ message: msg });
}));

router.post("/read", publicChatAuth, wrap(async (req, res) => {
  await markConversationRead(pool, req.chat.conversationId, "client");
  emitToConversation(req.chat.conversationId, "conversation:read", {
    conversationId: req.chat.conversationId,
    reader: "client",
  });
  res.json({ ok: true });
}));

router.delete("/:id", publicChatAuth, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Message invalide.");
  const deleted = await deleteMessage(pool, id, {
    role: "client",
    conversationId: req.chat.conversationId,
  });
  emitToConversation(deleted.conversation_id, "message:deleted", {
    conversationId: deleted.conversation_id,
    messageId: deleted.id,
  });
  await broadcastBadges(pool);
  res.json({ ok: true, id: deleted.id });
}));

module.exports = router;
