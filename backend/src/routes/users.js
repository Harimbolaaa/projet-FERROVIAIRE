const express = require("express");
const bcrypt = require("bcryptjs");
const { pool } = require("../db");
const { authMiddleware, requireRole } = require("../middleware/auth");
const { HttpError, wrap, toInt, texte } = require("../utils/http");
const router = express.Router();

const ROLES = ["caissier", "marchandise", "admin"];

// Noms des comptes pour les filtres "par caissier" ou "par agent" (accessible à tout utilisateur connecté).
// Par défaut : les caissiers, plus tout compte qui a déjà enregistré une vente.
// ?role=marchandise : les comptes marchandises, plus tout compte qui a déjà saisi une expédition.
router.get("/noms", authMiddleware, wrap(async (req, res) => {
  const marchandise = req.query.role === "marchandise";
  const r = await pool.query(marchandise ? `
    SELECT u.id, COALESCE(u.nom, u.username) AS nom
    FROM users u
    WHERE u.role = 'marchandise' OR EXISTS (SELECT 1 FROM marchandises m WHERE m.agent_id = u.id)
    ORDER BY 2` : `
    SELECT u.id, COALESCE(u.nom, u.username) AS nom
    FROM users u
    WHERE u.role = 'caissier' OR EXISTS (SELECT 1 FROM passagers p WHERE p.caissier_id = u.id)
    ORDER BY 2`);
  res.json(r.rows);
}));

// --- Gestion des comptes : réservée à l'admin ---
router.use(authMiddleware, requireRole("admin"));

router.get("/", wrap(async (req, res) => {
  const r = await pool.query(`
    SELECT u.id, u.username, u.nom, u.role, u.actif,
      ((SELECT COUNT(*) FROM passagers p WHERE p.caissier_id = u.id)
       + (SELECT COUNT(*) FROM marchandises m WHERE m.agent_id = u.id))::int AS nb_ventes
    FROM users u ORDER BY u.role, u.username`);
  res.json(r.rows);
}));

async function identifiantLibre(username, saufId) {
  const r = await pool.query("SELECT id FROM users WHERE LOWER(username)=LOWER($1) AND id <> $2", [username, saufId || 0]);
  if (r.rows.length) throw new HttpError(409, `L'identifiant « ${username} » est déjà utilisé.`);
}

// Il doit toujours rester au moins un admin actif, sinon plus personne ne peut gérer les comptes.
async function garderUnAdmin(saufId) {
  const r = await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE role='admin' AND actif AND id <> $1", [saufId]);
  if (r.rows[0].n === 0) throw new HttpError(409, "Impossible : il doit rester au moins un administrateur actif.");
}

router.post("/", wrap(async (req, res) => {
  const username = texte(req.body.username);
  const nom = texte(req.body.nom);
  const role = req.body.role || "caissier";
  const password = String(req.body.password ?? "");
  if (!username) throw new HttpError(400, "L'identifiant est obligatoire.");
  if (password.length < 4) throw new HttpError(400, "Le mot de passe doit contenir au moins 4 caractères.");
  if (!ROLES.includes(role)) throw new HttpError(400, "Rôle invalide.");
  await identifiantLibre(username);
  const hash = await bcrypt.hash(password, 10);
  const r = await pool.query(
    "INSERT INTO users (username,password_hash,role,nom) VALUES ($1,$2,$3,$4) RETURNING id,username,nom,role,actif",
    [username, hash, role, nom || username]
  );
  res.json(r.rows[0]);
}));

router.put("/:id", wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM users WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Compte introuvable.");

  const username = texte(req.body.username) || cur.username;
  const nom = req.body.nom !== undefined ? texte(req.body.nom) : cur.nom;
  const role = req.body.role || cur.role;
  const actif = req.body.actif !== undefined ? Boolean(req.body.actif) : cur.actif;
  const password = String(req.body.password ?? "");
  if (!ROLES.includes(role)) throw new HttpError(400, "Rôle invalide.");
  if (password && password.length < 4) throw new HttpError(400, "Le mot de passe doit contenir au moins 4 caractères.");
  if (id === req.user.id && (!actif || role !== "admin")) {
    throw new HttpError(409, "Vous ne pouvez pas désactiver votre propre compte ni lui retirer le rôle admin.");
  }
  if (cur.role === "admin" && cur.actif && (role !== "admin" || !actif)) await garderUnAdmin(id);
  await identifiantLibre(username, id);

  const hash = password ? await bcrypt.hash(password, 10) : cur.password_hash;
  const r = await pool.query(
    "UPDATE users SET username=$1, nom=$2, role=$3, actif=$4, password_hash=$5 WHERE id=$6 RETURNING id,username,nom,role,actif",
    [username, nom, role, actif, hash, id]
  );
  res.json(r.rows[0]);
}));

router.delete("/:id", wrap(async (req, res) => {
  const id = toInt(req.params.id);
  const cur = (await pool.query("SELECT * FROM users WHERE id=$1", [id])).rows[0];
  if (!cur) throw new HttpError(404, "Compte introuvable.");
  if (id === req.user.id) throw new HttpError(409, "Vous ne pouvez pas supprimer votre propre compte.");
  if (cur.role === "admin" && cur.actif) await garderUnAdmin(id);
  const n = (await pool.query(
    "SELECT ((SELECT COUNT(*) FROM passagers WHERE caissier_id=$1) + (SELECT COUNT(*) FROM marchandises WHERE agent_id=$1))::int AS n",
    [id]
  )).rows[0].n;
  if (n > 0) {
    throw new HttpError(409, `Ce compte a enregistré ${n} vente(s) ou expédition(s) : désactivez-le plutôt que de le supprimer, pour garder l'historique.`);
  }
  await pool.query("DELETE FROM users WHERE id=$1", [id]);
  res.json({ ok: true });
}));

module.exports = router;
