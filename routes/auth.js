const express        = require("express");
const router         = express.Router();
const db             = require("../src/config/db");
const bcrypt         = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

// ── Register ──────────────────────────────────────────────────────────────────
router.post("/register", async (req, res) => {
    const { name, email, phoneNumber, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ message: "Champs obligatoires manquants" });
    }

    const existing = await db.query(
        `SELECT id FROM "USER" WHERE email = $1`, [email]
    );
    if (existing.rows.length > 0) {
        return res.status(409).json({ message: "Email deja utilise" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const id           = uuidv4();

    await db.query(
        `INSERT INTO "USER" (id, "firstName", email, "phoneNumber", "passwordHash", "googleAccountId")
         VALUES ($1, $2, $3, $4, $5, NULL)`,
        [id, name, email, phoneNumber || null, passwordHash]
    );

    res.status(201).json({ id, name, email, phoneNumber: phoneNumber || null });
});

// ── Login ─────────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email et mot de passe requis" });
    }

    const result = await db.query(
        `SELECT * FROM "USER" WHERE email = $1`, [email]
    );
    const user = result.rows[0];

    if (!user) {
        return res.status(401).json({ message: "Email ou mot de passe incorrect" });
    }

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

    const result = await db.query(
        `SELECT * FROM "USER" WHERE email = $1`, [email]
    );
    let user = result.rows[0];

    if (!user) {
        const id = uuidv4();
        await db.query(
            `INSERT INTO "USER" (id, "firstName", email, "googleAccountId")
             VALUES ($1, $2, $3, $4)`,
            [id, name, email, googleId]
        );
        user = { id, firstName: name, email, googleAccountId: googleId };
    }

    res.status(200).json({
        id       : user.id,
        name     : user.firstName,
        email    : user.email,
        createdAt: user.createdAt
    });
});

module.exports = router;
