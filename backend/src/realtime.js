const jwt = require("jsonwebtoken");
const { WebSocketServer } = require("ws");
const { pool } = require("./db");
const { getJwtSecret } = require("./middleware/auth");
const { getBadges } = require("./utils/messagingService");

let wss = null;
const clients = new Set();

function sendJson(ws, event, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function initRealtime(server) {
  if (wss) return wss;
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    ws.isAlive = true;
    ws.on("pong", () => { ws.isAlive = true; });

    try {
      const url = new URL(req.url, "http://localhost");
      const staffToken = url.searchParams.get("token");
      const chatToken = url.searchParams.get("chatToken");

      if (staffToken) {
        const decoded = jwt.verify(staffToken, getJwtSecret());
        if (!decoded || decoded.scope) {
          ws.close(1008, "Jeton invalide");
          return;
        }
        const r = await pool.query("SELECT id, username, role, nom, actif FROM users WHERE id=$1", [decoded.id]);
        const user = r.rows[0];
        if (!user || !user.actif || !["caissier", "admin"].includes(user.role)) {
          ws.close(1008, "Accès refusé");
          return;
        }
        ws.clientType = "staff";
        ws.staffUser = user;
        clients.add(ws);
        const badges = await getBadges(pool);
        sendJson(ws, "badges:update", badges);
      } else if (chatToken) {
        const decoded = jwt.verify(chatToken, getJwtSecret());
        if (!decoded || decoded.scope !== "public_chat") {
          ws.close(1008, "Jeton chat invalide");
          return;
        }
        const conv = (await pool.query("SELECT * FROM conversations WHERE id=$1", [decoded.conversationId])).rows[0];
        if (!conv || conv.telephone_key !== decoded.telephoneKey) {
          ws.close(1008, "Conversation introuvable");
          return;
        }
        ws.clientType = "client";
        ws.conversationId = conv.id;
        clients.add(ws);
        sendJson(ws, "connected", { conversationId: conv.id });
      } else {
        ws.close(1008, "Authentification requise");
        return;
      }
    } catch {
      ws.close(1008, "Session invalide");
      return;
    }

    ws.on("close", () => {
      clients.delete(ws);
    });
    ws.on("error", () => {
      clients.delete(ws);
    });
  });

  const interval = setInterval(() => {
    for (const ws of clients) {
      if (!ws.isAlive) {
        clients.delete(ws);
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);
  if (interval.unref) interval.unref();

  return wss;
}

function emitToStaff(event, payload) {
  for (const ws of clients) {
    if (ws.clientType === "staff") {
      sendJson(ws, event, payload);
    }
  }
}

function emitToConversation(conversationId, event, payload) {
  const cid = Number(conversationId);
  for (const ws of clients) {
    if (ws.clientType === "staff" || (ws.clientType === "client" && Number(ws.conversationId) === cid)) {
      sendJson(ws, event, payload);
    }
  }
}

async function broadcastBadges(db = pool) {
  try {
    const badges = await getBadges(db);
    emitToStaff("badges:update", badges);
  } catch (err) {
    console.warn("[realtime] broadcastBadges failed:", err.message);
  }
}

module.exports = { initRealtime, emitToStaff, emitToConversation, broadcastBadges };
