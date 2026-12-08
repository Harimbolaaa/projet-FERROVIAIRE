const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");
const { authMiddleware, getJwtSecret } = require("../middleware/auth");
const { HttpError, wrap, texte } = require("../utils/http");
const router = express.Router();

// Connexion unique : identifiant + mot de passe. Tout est vérifié ici, côté serveur ;
// le rôle du compte (caissier, marchandise, admin) est lu en base et signé dans le jeton,
// le frontend ne fait que rediriger. Aucune inscription publique.
router.post("/login", wrap(async (req, res) => {
  const username = texte(req.body.username);
  const password = String(req.body.password ?? "");
  if (!username || !password) throw new HttpError(400, "Saisissez l'identifiant et le mot de passe.");

  const user = (await pool.query("SELECT * FROM users WHERE username=$1", [username])).rows[0];
  // Même message pour un identifiant inconnu et un mauvais mot de passe.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, "Identifiant ou mot de passe incorrect");
  }
  if (!user.actif) throw new HttpError(401, "Ce compte est désactivé. Contactez l'administrateur.");

  const secret = getJwtSecret();
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role, nom: user.nom }, secret, { expiresIn: "7d" });
  res.json({ token, user: { id: user.id, username: user.username, role: user.role, nom: user.nom } });
}));

// Compte de la session en cours (sert au frontend à vérifier que la session est toujours valide).
router.get("/me", authMiddleware, (req, res) => {
  const { id, username, role, nom } = req.user;
  res.json({ id, username, role, nom });
});

module.exports = router;
