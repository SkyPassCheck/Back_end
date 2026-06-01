const express = require("express");
const router  = express.Router();
const pool    = require("../src/config/db");
const multer  = require("multer");
const path    = require("path");
const fs      = require("fs");

// ── Profile image upload ──────────────────────────────────────────────────────
// Stores the file under Back_end/uploads/ (served statically at /uploads) and
// returns an absolute URL the app loads back with Coil. The URL is then saved
// into the existing USER.profileImage column via PATCH /api/users/:id.
const uploadsDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename   : (_req, file, cb) => {
    const ext = (path.extname(file.originalname) || ".jpg").toLowerCase();
    cb(null, `profile-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits     : { fileSize: 5 * 1024 * 1024 },
  fileFilter : (_req, file, cb) => {
    const ok = ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.mimetype);
    cb(ok ? null : new Error("Only image files are allowed"), ok);
  },
});

// POST /api/upload/profile-image  (multipart field name: "image")
router.post("/upload/profile-image", (req, res) => {
  upload.single("image")(req, res, (err) => {
    if (err)        return res.status(400).json({ message: err.message || "Upload failed" });
    if (!req.file)  return res.status(400).json({ message: "image file is required" });
    const imageUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
    return res.status(200).json({ imageUrl });
  });
});

// GET /api/users/:id/trips?filter=upcoming|past
router.get("/users/:id/trips", async (req, res) => {
  const userId = req.params.id;
  const filter = req.query.filter === "past" ? "past" : "upcoming";

  // A user may only list their own trips.
  if (req.userId !== userId) {
    return res.status(403).json({ error: "Action non autorisée" });
  }

  const { rows: userRows } = await pool.query(
    `SELECT id FROM "USER" WHERE id = $1`,
    [userId]
  );
  if (!userRows[0]) {
    return res.status(404).json({ error: "User not found." });
  }

  const { rows } = await pool.query(
    `SELECT
       b.id                     AS "bookingId",
       b."bookingReference",
       b."checkInStatus",
       b."retrievedAt",
       b."primaryLastName",
       f.id                     AS "flightId",
       f."flightNumber",
       f."originAirportCode",
       f."destinationAirportCode",
       f."departureTime",
       f."arrivalTime"
     FROM "booking" b
     INNER JOIN "flight" f ON b."flightId" = f.id
     WHERE b."userId" = $1`,
    [userId]
  );

  const now   = new Date();
  const trips = rows
    .filter((row) => {
      const dep = new Date(row.departureTime);
      return filter === "upcoming" ? dep > now : dep <= now;
    })
    .map((row) => {
      const dep                = new Date(row.departureTime);
      const hoursUntilDeparture = (dep - now) / (1000 * 60 * 60);
      const canCheckIn         = hoursUntilDeparture <= 24 && hoursUntilDeparture > 0;
      return {
        booking: {
          id:               row.bookingId,
          bookingReference: row.bookingReference,
          userId,
          flightId:         row.flightId,
          checkInStatus:    row.checkInStatus,
          retrievedAt:      row.retrievedAt,
          primaryLastName:  row.primaryLastName,
        },
        flight: {
          id:                     row.flightId,
          flightNumber:           row.flightNumber,
          originAirportCode:      row.originAirportCode,
          destinationAirportCode: row.destinationAirportCode,
          departureTime:          row.departureTime,
          arrivalTime:            row.arrivalTime,
        },
        canCheckIn,
      };
    });

  res.json({ userId, filter, trips });
});

module.exports = router;
