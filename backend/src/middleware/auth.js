const jwt = require("jsonwebtoken");
const { pool } = require("../db");

function getJwtSecret() {
  return process.env.JWT_SECRET || "fce-dev-secret-change-in-prod";
}

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Connexion requise." });
  const token = header.replace("Bearer ", "");
  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (e) {
    return res.status(401).json({ error: "Session expirée, reconnectez-vous." });
  }
  if (!decoded || decoded.scope) {
    return res.status(401).json({ error: "Jeton invalide pour cet espace." });
  }
  try {
    // Le compte est relu à chaque requête : une désactivation ou un changement de rôle
    // s'applique tout de suite, sans attendre l'expiration du jeton.
    const r = await pool.query("SELECT id, username, role, nom, actif FROM users WHERE id=$1", [decoded.id]);
    const user = r.rows[0];
    if (!user || !user.actif) return res.status(401).json({ error: "Ce compte n'est plus actif." });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Accès réservé." });
    }
    next();
  };
}

module.exports = { authMiddleware, requireRole, getJwtSecret };
