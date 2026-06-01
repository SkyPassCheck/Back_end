const express        = require("express");
const jwt            = require("jsonwebtoken");
const router         = express.Router();
const db             = require("../src/config/db");
const bcrypt         = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

const ACCESS_SECRET  = process.env.ACCESS_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;

function generateTokens(userId) {
    const accessToken = jwt.sign(
        { id: userId }, ACCESS_SECRET,  { expiresIn: "15m" }
    );
    const refreshToken = jwt.sign(
        { id: userId }, REFRESH_SECRET, { expiresIn: "30d" }
    );
    return { accessToken, refreshToken };
}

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
    const profileImage = `https://ui-avatars.com/api/?background=random&name=${encodeURIComponent(name)}&size=200`;

    await db.query(
        `INSERT INTO "USER" (id, "firstName", email, "phoneNumber", "passwordHash", "googleAccountId", "profileImage")
         VALUES ($1, $2, $3, $4, $5, NULL, $6)`,
        [id, name, email, phoneNumber || null, passwordHash, profileImage]
    );

    // ← generateTokens ICI, après l'insertion
    const { accessToken, refreshToken } = generateTokens(id);

    res.status(201).json({
        id,
        name,
        email,
        phoneNumber: phoneNumber || null,
        profileImage,
        accessToken,
        refreshToken
    });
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

    // ← generateTokens ICI, après vérification
    const { accessToken, refreshToken } = generateTokens(user.id);

    res.status(200).json({
        id          : user.id,
        name        : user.firstName,
        email       : user.email,
        profileImage: user.profileImage,
        createdAt   : user.createdAt,
        accessToken,
        refreshToken
    });
});

// ── Refresh ───────────────────────────────────────────────────────────────────
router.post("/refresh", (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(401).json({ message: "Refresh token manquant" });
    }

    try {
        const payload             = jwt.verify(refreshToken, REFRESH_SECRET);
        const { accessToken }     = generateTokens(payload.id);
        res.status(200).json({ accessToken });
    } catch (e) {
        res.status(403).json({ message: "Refresh token invalide ou expiré" });
    }
});

// ── Google Auth ───────────────────────────────────────────────────────────────
router.post("/auth/google", async (req, res) => {
    const { googleId, email, name, photoUrl } = req.body;

    if (!googleId || !email) {
        return res.status(400).json({ message: "Données Google manquantes" });
    }

    const result = await db.query(
        `SELECT * FROM "USER" WHERE email = $1`, [email]
    );
    let user = result.rows[0];

    if (!user) {
        const id           = uuidv4();
        const profileImage = photoUrl ||
            `https://ui-avatars.com/api/?background=random&name=${encodeURIComponent(name)}&size=200`;

        await db.query(
            `INSERT INTO "USER" (id, "firstName", email, "googleAccountId", "profileImage")
             VALUES ($1, $2, $3, $4, $5)`,
            [id, name, email, googleId, profileImage]
        );
        user = { id, firstName: name, email, googleAccountId: googleId, profileImage: profileImage };
    }

    // ← generateTokens ICI, après récupération/création user
    const { accessToken, refreshToken } = generateTokens(user.id);

    res.status(200).json({
        id          : user.id,
        name        : user.firstName,
        email       : user.email,
        profileImage: user.profileImage,
        createdAt   : user.createdAt,
        accessToken,
        refreshToken
    });
});

// ── Update Profile ────────────────────────────────────────────────────────────
router.patch("/users/:id", async (req, res) => {
    const { name, password, profileImage } = req.body;
    const { id } = req.params;

    const result = await db.query(
        `SELECT * FROM "USER" WHERE id = $1`, [id]
    );
    const user = result.rows[0];
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

    let updateFields = [];
    let values       = [];
    let index        = 1;

    if (name) {
        updateFields.push(`"firstName" = $${index++}`);
        values.push(name);
    }
    if (password) {
        const passwordHash = await bcrypt.hash(password, 10);
        updateFields.push(`"passwordHash" = $${index++}`);
        values.push(passwordHash);
    }
    if (profileImage) {
        updateFields.push(`"profileImage" = $${index++}`);
        values.push(profileImage);
    }

    if (updateFields.length === 0) {
        return res.status(400).json({ message: "Aucune modification" });
    }

    values.push(id);
    await db.query(
        `UPDATE "USER" SET ${updateFields.join(", ")} WHERE id = $${index}`,
        values
    );

    const updated = await db.query(
        `SELECT * FROM "USER" WHERE id = $1`, [id]
    );
    const u = updated.rows[0];

    res.status(200).json({
           id          : u.id,
           name        : u.firstName,
           email       : u.email,
           profileImage: u.profileImage,
           createdAt   : u.createdAt
    });
});

module.exports = router;
