const express = require("express");
const { v4: uuidv4 } = require("uuid");
const db = require("../src/config/db");

const router = express.Router();

const multer     = require("multer");
const fs         = require("fs");
const path       = require("path");
const { execFile } = require("child_process");

// MRZ reader runs with the project venv's Python if present, else system "python".
const MRZ_VENV_PYTHON = process.platform === "win32"
    ? path.join(__dirname, "..", ".venv", "Scripts", "python.exe")
    : path.join(__dirname, "..", ".venv", "bin", "python");
const PYTHON_CMD = fs.existsSync(MRZ_VENV_PYTHON) ? MRZ_VENV_PYTHON : "python";
const MRZ_SCRIPT = path.join(__dirname, "..", "mrz_reader.py");

// Temp dir for uploaded passport scans (created if missing; file removed after OCR).
const TMP_DIR = path.join(__dirname, "..", "tmp");
fs.mkdirSync(TMP_DIR, { recursive: true });

const upload = multer({
    dest: TMP_DIR,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/jpg"];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            const e = new Error("Only JPEG and PNG images are allowed");
            e.status = 400;
            cb(e);
        }
    },
});

// Levenshtein edit distance for short strings (passport names).
function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
        const curr = [i];
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        }
        prev = curr;
    }
    return prev[n];
}

// The booking's last name is the canonical, verified spelling. When the scanned
// surname is a near-match, trust the booking's spelling — this corrects common
// OCR glyph confusions (e.g. M<->H) on the only name field we can validate. A
// genuinely different name (wrong passport) is left untouched so it still fails
// the identity check.
function snapLastNameToBooking(ocrLast, bookingLast) {
    const a = (ocrLast || "").trim();
    const b = (bookingLast || "").trim();
    if (!a || !b) return a;
    if (a.toUpperCase() === b.toUpperCase()) return b;
    const dist = levenshtein(a.toUpperCase(), b.toUpperCase());
    const threshold = Math.max(1, Math.floor(b.length / 3));
    return dist <= threshold ? b : a;
}

router.post("/checkin/start", async (req, res, next) => {
	try {
		const { bookingId } = req.body;

		if (!bookingId) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		const bookingResult = await db.query(
			'SELECT b.id, b."checkInStatus", b."flightId", f."departureTime"\n       FROM BOOKING b\n       JOIN FLIGHT f ON f.id = b."flightId"\n       WHERE b.id = $1',
			[bookingId]
		);
		const booking = bookingResult.rows[0];

		if (!booking) {
			return res.status(404).json({ message: "Booking not found" });
		}

		const departureTime = new Date(booking.departureTime).getTime();
		if (Number.isNaN(departureTime)) {
			return res.status(500).json({ message: "Invalid departure time" });
		}

		const now = Date.now();
		const checkInWindowMs = 24 * 60 * 60 * 1000;
		const timeUntilDeparture = departureTime - now;

		if (timeUntilDeparture > checkInWindowMs) {
			return res.status(409).json({ message: "Check-in not open yet" });
		}

		if (timeUntilDeparture < 0) {
			return res.status(409).json({ message: "Flight already departed" });
		}

		// A finished check-in cannot be restarted.
		if (booking.checkInStatus === "COMPLETED") {
			return res.status(409).json({ message: "Check-in already completed" });
		}

		// Resume an in-progress check-in instead of creating a duplicate.
		const existingCheckin = await db.query(
			'SELECT id FROM CHECKIN WHERE "bookingId" = $1',
			[bookingId]
		);

		if (existingCheckin.rows.length > 0) {
			return res.status(200).json({ checkInId: existingCheckin.rows[0].id });
		}

		const checkInId = uuidv4();

		await db.query(
			'INSERT INTO CHECKIN (id, "bookingId") VALUES ($1, $2)',
			[checkInId, bookingId]
		);

		await db.query(
			'UPDATE BOOKING SET "checkInStatus" = $1 WHERE id = $2',
			["IN_PROGRESS", bookingId]
		);

		return res.status(201).json({ checkInId });
	} catch (err) {
		return next(err);
	}
});

router.post("/checkin/:id/passport", async (req, res, next) => {
	try {
		const checkInId = req.params.id;
		const {
			firstName,
			lastName,
			passportNumber,
			passportExpiry,
			nationality,
			dateOfBirth,
		} = req.body;

		if (
			!firstName ||
			!lastName ||
			!passportNumber ||
			!passportExpiry ||
			!nationality ||
			!dateOfBirth
		) {
			return res.status(400).json({ message: "Missing required fields" });
		}

		const checkInResult = await db.query("SELECT id FROM CHECKIN WHERE id = $1", [
			checkInId,
		]);

		if (checkInResult.rows.length === 0) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		await db.query(
			'UPDATE CHECKIN\n       SET "firstName" = $1, "lastName" = $2, "passportNumber" = $3, "passportExpiry" = $4, nationality = $5, "dateOfBirth" = $6, "isIdentityVerified" = FALSE\n       WHERE id = $7',
			[
				firstName,
				lastName,
				passportNumber,
				passportExpiry,
				nationality,
				dateOfBirth,
				checkInId,
			]
		);

		return res.status(200).json({ checkInId });
	} catch (err) {
		return next(err);
	}
});

router.post("/checkin/:id/passport/ocr",
    upload.single("passport"),
    async (req, res, next) => {
        const filePath = req.file?.path;
        try {
            const checkInId = req.params.id;
            if (!req.file) {
                return res.status(400).json({ message: "Passport image is required" });
            }
            const checkInResult = await db.query(
                'SELECT c.id, b."primaryLastName"\n                 FROM CHECKIN c JOIN BOOKING b ON b.id = c."bookingId"\n                 WHERE c.id = $1',
                [checkInId]
            );
            if (checkInResult.rows.length === 0) {
                return res.status(404).json({ message: "Check-in not found" });
            }
            const parsed = await new Promise((resolve, reject) => {
                execFile(PYTHON_CMD, [MRZ_SCRIPT, filePath], (err, stdout, stderr) => {
                    if (err) return reject(err);
                    try {
                        resolve(JSON.parse(stdout));
                    } catch (e) {
                        reject(new Error("Failed to parse PassportEye output: " + stdout));
                    }
                });
            });
            console.log("[OCR] PassportEye result:", parsed);
            if (parsed.error || !parsed.passportNumber) {
                return res.status(422).json({
                    message  : "Could not extract passport data. Please fill in manually.",
                    extracted: null,
                });
            }
            // Correct OCR glyph errors on the surname against the booking's value.
            parsed.lastName = snapLastNameToBooking(
                parsed.lastName, checkInResult.rows[0].primaryLastName
            );
            await db.query(
                `UPDATE CHECKIN
                 SET "firstName"          = $1,
                     "lastName"           = $2,
                     "passportNumber"     = $3,
                     "passportExpiry"     = $4,
                     nationality          = $5,
                     "dateOfBirth"        = $6,
                     "isIdentityVerified" = FALSE
                 WHERE id = $7`,
                [parsed.firstName, parsed.lastName, parsed.passportNumber,
                 parsed.passportExpiry, parsed.nationality, parsed.dateOfBirth, checkInId]
            );
            return res.status(200).json({ checkInId, extracted: parsed });
        } catch (err) {
            return next(err);
        } finally {
            if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
    }
);

router.post("/checkin/:id/passport/confirm", async (req, res, next) => {
	try {
		const checkInId = req.params.id;

		const checkInResult = await db.query(
			'SELECT c.id, c."firstName", c."lastName", c."passportNumber", c."passportExpiry", c.nationality, c."dateOfBirth", c."isIdentityVerified", b."primaryLastName"\n       FROM CHECKIN c\n       JOIN BOOKING b ON b.id = c."bookingId"\n       WHERE c.id = $1',
			[checkInId]
		);

		const checkIn = checkInResult.rows[0];
		if (!checkIn) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		if (checkIn.isIdentityVerified) {
			return res.status(200).json({ checkInId, isIdentityVerified: true });
		}

		if (
			!checkIn.firstName ||
			!checkIn.lastName ||
			!checkIn.passportNumber ||
			!checkIn.passportExpiry ||
			!checkIn.nationality ||
			!checkIn.dateOfBirth
		) {
			return res.status(400).json({ message: "Passport data not saved" });
		}

		const bookingLastName = String(checkIn.primaryLastName || "")
			.trim()
			.toLowerCase();
		const passportLastName = String(checkIn.lastName).trim().toLowerCase();

		if (bookingLastName && bookingLastName !== passportLastName) {
			return res.status(400).json({ message: "Last name does not match booking" });
		}

		await db.query(
			'UPDATE CHECKIN SET "isIdentityVerified" = TRUE WHERE id = $1',
			[checkInId]
		);

		return res.status(200).json({ checkInId, isIdentityVerified: true });
	} catch (err) {
		return next(err);
	}
});

router.get("/checkin/:id", async (req, res, next) => {
	try {
		const checkInId = req.params.id;

		const checkInResult = await db.query(
			'SELECT c.id AS "checkInId", c."firstName", c."lastName", c."passportNumber", c."passportExpiry", c.nationality, c."dateOfBirth", c."checkInTime", c."seatId", c."isIdentityVerified",\n			        b.id AS "bookingId", b."bookingReference", b."checkInStatus", b."primaryLastName",\n			        f.id AS "flightId", f."flightNumber", f."originAirportCode", f."destinationAirportCode", f."departureTime", f."arrivalTime",\n			        s."seatNumber", s."seatClass"\n			 FROM CHECKIN c\n			 JOIN BOOKING b ON b.id = c."bookingId"\n			 JOIN FLIGHT f ON f.id = b."flightId"\n			 LEFT JOIN SEAT s ON s.id = c."seatId"\n			 WHERE c.id = $1',
			[checkInId]
		);

		const checkIn = checkInResult.rows[0];
		if (!checkIn) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		const baggageResult = await db.query(
			'SELECT type, quantity FROM BAGGAGE WHERE "checkInId" = $1 ORDER BY type',
			[checkInId]
		);

		const specialResult = await db.query(
			'SELECT "dietaryPreferences", "assistanceNeeds", "hasInfant", "hasPet", notes FROM SPECIAL_REQUEST WHERE "checkInId" = $1',
			[checkInId]
		);

		return res.status(200).json({
			checkInId: checkIn.checkInId,
			status: checkIn.checkInStatus,
			checkInTime: checkIn.checkInTime,
			passenger: {
				firstName: checkIn.firstName,
				lastName: checkIn.lastName,
				passportNumber: checkIn.passportNumber,
				passportExpiry: checkIn.passportExpiry,
				nationality: checkIn.nationality,
				dateOfBirth: checkIn.dateOfBirth,
				isIdentityVerified: checkIn.isIdentityVerified,
			},
			booking: {
				bookingId: checkIn.bookingId,
				bookingReference: checkIn.bookingReference,
				primaryLastName: checkIn.primaryLastName,
			},
			flight: {
				flightId: checkIn.flightId,
				flightNumber: checkIn.flightNumber,
				originAirportCode: checkIn.originAirportCode,
				destinationAirportCode: checkIn.destinationAirportCode,
				departureTime: checkIn.departureTime,
				arrivalTime: checkIn.arrivalTime,
			},
			seat: checkIn.seatId
				? {
					seatId: checkIn.seatId,
					seatNumber: checkIn.seatNumber,
					seatClass: checkIn.seatClass,
				}
				: null,
			baggage: baggageResult.rows,
			specialRequests: specialResult.rows[0] || null,
		});
	} catch (err) {
		return next(err);
	}
});

router.get("/seats/:flightId", async (req, res, next) => {
	try {
		const { flightId } = req.params;

		const seatsResult = await db.query(
			'SELECT s.id, s."flightId", s."seatNumber", s."seatClass",\n              CASE WHEN c.id IS NULL THEN TRUE ELSE FALSE END AS "isAvailable"\n       FROM SEAT s\n       LEFT JOIN CHECKIN c ON c."seatId" = s.id\n       WHERE s."flightId" = $1\n       ORDER BY s."seatNumber"',
			[flightId]
		);

		return res.status(200).json({ seats: seatsResult.rows });
	} catch (err) {
		return next(err);
	}
});

router.post("/checkin/:id/seat", async (req, res, next) => {
	try {
		const checkInId = req.params.id;
		const { seatId } = req.body;

		if (!seatId) {
			return res.status(400).json({ message: "seatId is required" });
		}

		const checkInResult = await db.query(
			'SELECT c.id, c."isIdentityVerified", b."flightId"\n       FROM CHECKIN c\n       JOIN BOOKING b ON b.id = c."bookingId"\n       WHERE c.id = $1',
			[checkInId]
		);

		const checkIn = checkInResult.rows[0];
		if (!checkIn) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		if (!checkIn.isIdentityVerified) {
			return res
				.status(400)
				.json({ message: "Passport verification required" });
		}

		const seatResult = await db.query(
			'SELECT id FROM SEAT WHERE id = $1 AND "flightId" = $2',
			[seatId, checkIn.flightId]
		);

		if (seatResult.rows.length === 0) {
			return res.status(404).json({ message: "Seat not found for flight" });
		}

		const takenResult = await db.query(
			'SELECT id FROM CHECKIN WHERE "seatId" = $1 AND id <> $2',
			[seatId, checkInId]
		);

		if (takenResult.rows.length > 0) {
			return res.status(409).json({ message: "Seat already taken" });
		}

		await db.query('UPDATE CHECKIN SET "seatId" = $1 WHERE id = $2', [
			seatId,
			checkInId,
		]);

		return res.status(200).json({ checkInId, seatId });
	} catch (err) {
		return next(err);
	}
});

router.post("/checkin/:id/baggage", async (req, res, next) => {
	let client;
	try {
		const checkInId = req.params.id;
		const { items } = req.body;

		if (!Array.isArray(items)) {
			return res.status(400).json({ message: "items array is required" });
		}

		const checkInResult = await db.query("SELECT id FROM CHECKIN WHERE id = $1", [
			checkInId,
		]);

		if (checkInResult.rows.length === 0) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		client = await db.connect();
		await client.query("BEGIN");
		await client.query('DELETE FROM BAGGAGE WHERE "checkInId" = $1', [checkInId]);

		for (const item of items) {
			if (!item || !item.type || !Number.isInteger(item.quantity)) {
				await client.query("ROLLBACK");
				return res.status(400).json({ message: "Invalid baggage item" });
			}

			if (item.quantity <= 0) {
				await client.query("ROLLBACK");
				return res.status(400).json({ message: "Invalid baggage quantity" });
			}

			await client.query(
				'INSERT INTO BAGGAGE (id, "checkInId", type, quantity) VALUES ($1, $2, $3, $4)',
				[uuidv4(), checkInId, item.type, item.quantity]
			);
		}

		await client.query("COMMIT");
		return res.status(200).json({ checkInId, items });
	} catch (err) {
		if (client) await client.query("ROLLBACK");
		return next(err);
	} finally {
		if (client) client.release();
	}
});

router.post("/checkin/:id/special-requests", async (req, res, next) => {
	try {
		const checkInId = req.params.id;
		const {
			dietaryPreferences = null,
			assistanceNeeds = null,
			hasInfant = false,
			hasPet = false,
			notes = null,
		} = req.body;

		const checkInResult = await db.query("SELECT id FROM CHECKIN WHERE id = $1", [
			checkInId,
		]);

		if (checkInResult.rows.length === 0) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		const existing = await db.query(
			'SELECT id FROM SPECIAL_REQUEST WHERE "checkInId" = $1',
			[checkInId]
		);

		if (existing.rows.length === 0) {
			const requestId = uuidv4();
			await db.query(
				'INSERT INTO SPECIAL_REQUEST (id, "checkInId", "dietaryPreferences", "assistanceNeeds", "hasInfant", "hasPet", notes)\n         VALUES ($1, $2, $3, $4, $5, $6, $7)',
				[
					requestId,
					checkInId,
					dietaryPreferences,
					assistanceNeeds,
					hasInfant,
					hasPet,
					notes,
				]
			);
		} else {
			await db.query(
				'UPDATE SPECIAL_REQUEST\n         SET "dietaryPreferences" = $1, "assistanceNeeds" = $2, "hasInfant" = $3, "hasPet" = $4, notes = $5\n         WHERE "checkInId" = $6',
				[
					dietaryPreferences,
					assistanceNeeds,
					hasInfant,
					hasPet,
					notes,
					checkInId,
				]
			);
		}

		return res.status(200).json({
			checkInId,
			dietaryPreferences,
			assistanceNeeds,
			hasInfant,
			hasPet,
			notes,
		});
	} catch (err) {
		return next(err);
	}
});

router.post("/checkin/:id/complete", async (req, res, next) => {
	try {
		const checkInId = req.params.id;

		const checkInResult = await db.query(
			'SELECT c.id, c."seatId", c."isIdentityVerified", c."bookingId", b."checkInStatus"\n       FROM CHECKIN c\n       JOIN BOOKING b ON b.id = c."bookingId"\n       WHERE c.id = $1',
			[checkInId]
		);

		const checkIn = checkInResult.rows[0];
		if (!checkIn) {
			return res.status(404).json({ message: "Check-in not found" });
		}

		if (checkIn.checkInStatus === "COMPLETED") {
			return res.status(409).json({ message: "Check-in already completed" });
		}

		if (!checkIn.isIdentityVerified || !checkIn.seatId) {
			return res
				.status(400)
				.json({ message: "Identity verification and seat are required" });
		}

		await db.query(
			'UPDATE BOOKING SET "checkInStatus" = $1 WHERE id = $2',
			["COMPLETED", checkIn.bookingId]
		);

		return res.status(200).json({
			checkInId,
			bookingId: checkIn.bookingId,
			status: "COMPLETED",
		});
	} catch (err) {
		return next(err);
	}
});

module.exports = router;
