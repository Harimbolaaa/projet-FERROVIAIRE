require("dotenv").config();
if (!process.env.LANG) process.env.LANG = "fr_FR.UTF-8";
if (!process.env.LC_ALL) process.env.LC_ALL = "fr_FR.UTF-8";
const http = require("http");
const express = require("express");
const cors = require("cors");
const { pool, initSchema, getDbInfo } = require("./db");
const { initRealtime } = require("./realtime");
const authRoutes = require("./routes/auth");
const garesRoutes = require("./routes/gares");
const zonesRoutes = require("./routes/zones");
const tarifsRoutes = require("./routes/tarifs");
const passagersRoutes = require("./routes/passagers");
const clientsRoutes = require("./routes/clients");
const statsRoutes = require("./routes/stats");
const usersRoutes = require("./routes/users");
const marchandisesRoutes = require("./routes/marchandises");
const referentiels = require("./routes/referentiels");
const facturesRoutes = require("./routes/factures");
const parametreMarchandise = require("./routes/parametreMarchandise");
const departsRoutes = require("./routes/departs");
const reservationsRoutes = require("./routes/reservations");
const publicReservationsRoutes = require("./routes/publicReservations");
const messagesRoutes = require("./routes/messages");
const publicMessagesRoutes = require("./routes/publicMessages");
const { errorHandler } = require("./utils/http");

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Content-Language", "fr");
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/gares", garesRoutes);
app.use("/api/zones", zonesRoutes);
app.use("/api/tarifs", tarifsRoutes);
app.use("/api/passagers", passagersRoutes);
app.use("/api/clients", clientsRoutes);
app.use("/api/departs", departsRoutes);
app.use("/api/reservations", reservationsRoutes);
app.use("/api/public/reservations", publicReservationsRoutes);
app.use("/api/messages", messagesRoutes);
app.use("/api/public/messages", publicMessagesRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/marchandises", marchandisesRoutes);
app.use("/api/types-marchandise", referentiels);
app.use("/api/factures", facturesRoutes);
app.use("/api/parametre-marchandise", parametreMarchandise);

app.get("/api/health", async (req, res) => {
  const dbInfo = getDbInfo();
  if (!dbInfo.persistent) {
    return res.json({
      ok: true,
      database: dbInfo.type,
      persistent: false,
    });
  }
  try {
    const r = await pool.query("SELECT NOW() AS db_time");
    return res.json({
      ok: true,
      database: "postgres",
      persistent: true,
      db_time: r.rows[0]?.db_time || null,
    });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      database: "postgres",
      persistent: true,
      error: "PostgreSQL inaccessible",
    });
  }
});

const path = require("path");
const fs = require("fs");
const publicAssetsPath = path.join(__dirname, "..", "..", "public", "assets");
if (fs.existsSync(publicAssetsPath)) {
  app.use("/assets", express.static(publicAssetsPath));
}
const distPath = path.join(__dirname, "..", "..", "frontend", "dist");
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api")) return res.status(404).json({ error: "Ressource introuvable." });
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// Toutes les erreurs des routes arrivent ici et repartent en JSON avec un message lisible.
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 3000;
const server = http.createServer(app);
initRealtime(server);
initSchema().then(() => {
  server.listen(PORT, "0.0.0.0", () => console.log("Backend listening on " + PORT));
}).catch(e => { console.error(e); process.exit(1); });