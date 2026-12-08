const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { wrap, toInt, HttpError } = require("../utils/http");
const {
  getBadges,
  findOrCreateConversation,
  listConversations,
  getConversationWithMessages,
  createMessage,
  markConversationRead,
  deleteMessage,
} = require("../utils/messagingService");
const { emitToStaff, emitToConversation, broadcastBadges } = require("../realtime");

const router = express.Router();
const ROLES_CAISSE = requireRole("caissier", "admin");

router.get("/badges", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  res.json(await getBadges(pool));
}));

router.get("/conversations", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const rows = await listConversations(pool, req.query.q || "");
  res.json(rows);
}));

router.post("/conversations", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const conv = await findOrCreateConversation(pool, req.body.telephone, req.body.client_nom);
  emitToStaff("conversation:updated", { conversationId: conv.id });
  res.json({ conversation: conv });
}));

router.get("/conversations/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Conversation invalide.");
  res.json(await getConversationWithMessages(pool, id));
}));

router.post("/conversations/:id/messages", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Conversation invalide.");
  const senderName = req.user.nom || req.user.username;
  const msg = await createMessage(pool, {
    conversationId: id,
    senderType: "caissier",
    senderId: req.user.id,
    senderName,
    sujet: req.body.sujet,
    contenu: req.body.contenu,
  });
  emitToConversation(id, "message:new", { conversationId: id, message: msg });
  await broadcastBadges(pool);
  res.json({ message: msg });
}));

router.post("/conversations/:id/read", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Conversation invalide.");
  await markConversationRead(pool, id, "caissier");
  emitToConversation(id, "conversation:read", { conversationId: id, reader: "caissier" });
  await broadcastBadges(pool);
  res.json({ ok: true });
}));

router.delete("/:id", authMiddleware, ROLES_CAISSE, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Message invalide.");
  const deleted = await deleteMessage(pool, id, { role: "staff" });
  emitToConversation(deleted.conversation_id, "message:deleted", {
    conversationId: deleted.conversation_id,
    messageId: deleted.id,
  });
  await broadcastBadges(pool);
  res.json({ ok: true, id: deleted.id, conversation_id: deleted.conversation_id });
}));

module.exports = router;
