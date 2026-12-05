const express = require("express");
const { pool } = require("../db");
const { authMiddleware } = require("../middleware/auth");
const router = express.Router();

router.get("/", authMiddleware, async (req, res) => {
  const r = await pool.query("SELECT * FROM clients ORDER BY nom");
  res.json(r.rows);
});

router.post("/", authMiddleware, async (req, res) => {
  const { nom, date_naissance } = req.body;
  try {
    const r = await pool.query("INSERT INTO clients (nom,date_naissance) VALUES ($1,$2) RETURNING *", [nom, date_naissance || null]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put("/:id", authMiddleware, async (req, res) => {
  const { nom, date_naissance } = req.body;
  try {
    const r = await pool.query("UPDATE clients SET nom=$1,date_naissance=$2 WHERE id=$3 RETURNING *", [nom, date_naissance || null, req.params.id]);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    await pool.query("DELETE FROM clients WHERE id=$1", [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;