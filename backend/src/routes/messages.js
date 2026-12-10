const express = require("express");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { wrap, toInt, HttpError } = require("../utils/http");
const {
  findOrCreateConversation,
  listConversations,
  getConversationWithMessages,
  createMessage,
  markConversationRead,
  deleteMessage,
} = require("../utils/messagingService");
const {
  rolesForCanal,
  getStaffBadges,
  listInternalChannelsSummary,
  getInternalMessages,
  markInternalCanalRead,
  createInternalMessage,
  deleteInternalMessage,
} = require("../utils/internalMessagingService");
const { emitToStaff, emitToRoles, emitToConversation, broadcastBadges } = require("../realtime");

const router = express.Router();
const ROLES_CAISSE = requireRole("caissier", "admin");
const ROLES_STAFF = requireRole("caissier", "marchandise", "admin");

router.get("/badges", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  res.json(await getStaffBadges(pool, req.user));
}));

// --- Messagerie interne équipe (Admin ↔ Caissier, Admin ↔ Marchandise, Groupe) ---
router.get("/internes/canaux", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  res.json(await listInternalChannelsSummary(pool, req.user));
}));

router.get("/internes/:canal/messages", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  const canal = String(req.params.canal || "").trim();
  res.json(await getInternalMessages(pool, canal, req.user));
}));

router.post("/internes/:canal/messages", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  const canal = String(req.params.canal || "").trim();
  const msg = await createInternalMessage(pool, {
    canal,
    user: req.user,
    sujet: req.body.sujet,
    contenu: req.body.contenu,
  });
  emitToRoles(rolesForCanal(canal), "internal:message:new", { canal, message: msg });
  await broadcastBadges(pool);
  res.json({ message: msg });
}));

router.post("/internes/:canal/read", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  const canal = String(req.params.canal || "").trim();
  const result = await markInternalCanalRead(pool, canal, req.user);
  emitToRoles(rolesForCanal(canal), "internal:canal:read", {
    canal,
    userId: req.user.id,
    role: req.user.role,
    nom: req.user.nom || req.user.username,
    last_read_id: result.last_read_id,
  });
  await broadcastBadges(pool);
  res.json({ ok: true, ...result });
}));

router.delete("/internes/messages/:id", authMiddleware, ROLES_STAFF, wrap(async (req, res) => {
  const id = toInt(req.params.id);
  if (!id) throw new HttpError(400, "Message invalide.");
  const deleted = await deleteInternalMessage(pool, id, req.user);
  emitToRoles(rolesForCanal(deleted.canal), "internal:message:deleted", {
    canal: deleted.canal,
    messageId: deleted.id,
  });
  await broadcastBadges(pool);
  res.json({ ok: true, id: deleted.id, canal: deleted.canal });
}));

// --- Messagerie clients externes (Caissier & Admin) ---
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
