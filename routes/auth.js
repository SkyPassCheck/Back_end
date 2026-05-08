const express = require("express");
const router  = express.Router();
const db      = require("../src/config/db");
const bcrypt  = require("bcrypt");
const { v4: uuidv4 } = require("uuid");

router.post("/register", async (req, res) => {
  const { name, email, phoneNumber, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Champs obligatoires manquants" });
  }

  const existing = db.prepare("SELECT id FROM USER WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ message: "Email deja utilise" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id           = uuidv4();
  const createdAt    = new Date().toISOString();

  db.prepare(`
    INSERT INTO USER (id, firstName, email, phoneNumber, passwordHash, googleAccountId, createdAt)
    VALUES (?, ?, ?, ?, ?, NULL, ?)
  `).run(id, name, email, phoneNumber || null, passwordHash, createdAt);

  res.status(201).json({ id, name, email, phoneNumber: phoneNumber || null, createdAt });
});

// ── Login ─────────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email et mot de passe requis" });
  }

  const user = db.prepare("SELECT * FROM USER WHERE email = ?").get(email);

  if (!user) {
    return res.status(401).json({ message: "Email ou mot de passe incorrect" });
  }

  // Vérifier le mot de passe avec bcrypt
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ message: "Email ou mot de passe incorrect" });
  }

  res.status(200).json({
    id       : user.id,
    name     : user.firstName,
    email    : user.email,
    createdAt: user.createdAt
  });
});

// ── Google Auth ───────────────────────────────────────────────────────────────
router.post("/auth/google", async (req, res) => {
  const { googleId, email, name } = req.body;

  if (!googleId || !email) {
    return res.status(400).json({ message: "Données Google manquantes" });
  }

  let user = db.prepare("SELECT * FROM USER WHERE email = ?").get(email);

  if (!user) {
    const id        = uuidv4();
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO USER (id, firstName, email, googleAccountId, createdAt)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, email, googleId, createdAt);

    user = { id, firstName: name, email, googleAccountId: googleId, createdAt };
  }

  res.status(200).json({
    id       : user.id,
    name     : user.firstName,
    email    : user.email,
    createdAt: user.createdAt
  });
});

module.exports = router;