const express = require("express");
const { v4: uuidv4 } = require("uuid");
const db = require("../src/config/db");

const router = express.Router();

router.post("/bookings/retrieve", async (req, res, next) => {
  try {
    const { bookingReference, lastName } = req.body;

    if (!bookingReference || !lastName) {
      return res.status(400).json({ message: "bookingReference and lastName are required" });
    }

    const result = await db.query(
      `SELECT b.*,
              f."flightNumber",
              f."originAirportCode",
              f."destinationAirportCode",
              f."departureTime",
              f."arrivalTime"
       FROM BOOKING b
       JOIN FLIGHT f ON f.id = b."flightId"
       WHERE UPPER(b."bookingReference") = UPPER($1)
         AND UPPER(b."primaryLastName") = UPPER($2)`,
      [bookingReference, lastName]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.status(200).json({ booking: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post("/bookings", async (req, res, next) => {
  try {
    const { bookingReference, userId, flightId, primaryLastName, checkInStatus = "PENDING" } = req.body;

    if (!bookingReference || !userId || !flightId || !primaryLastName) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const id = uuidv4();

    await db.query(
      `INSERT INTO BOOKING (id, "bookingReference", "userId", "flightId", "primaryLastName", "checkInStatus")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, bookingReference, userId, flightId, primaryLastName, checkInStatus]
    );

    const created = await db.query(`SELECT * FROM BOOKING WHERE id = $1`, [id]);
    return res.status(201).json({ booking: created.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get("/bookings", async (req, res, next) => {
  try {
    const { userId, status } = req.query;

    const values = [];
    const conditions = [];

    if (userId) {
      values.push(userId);
      conditions.push(`b."userId" = $${values.length}`);
    }

    if (status) {
      values.push(status);
      conditions.push(`b."checkInStatus" = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await db.query(
      `SELECT b.*,
              f."flightNumber",
              f."originAirportCode",
              f."destinationAirportCode",
              f."departureTime",
              f."arrivalTime"
       FROM BOOKING b
       JOIN FLIGHT f ON f.id = b."flightId"
       ${whereClause}
       ORDER BY b."retrievedAt" DESC`,
      values
    );

    return res.status(200).json({ bookings: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get("/bookings/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT b.*,
              f."flightNumber",
              f."originAirportCode",
              f."destinationAirportCode",
              f."departureTime",
              f."arrivalTime"
       FROM BOOKING b
       JOIN FLIGHT f ON f.id = b."flightId"
       WHERE b.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.status(200).json({ booking: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.patch("/bookings/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { bookingReference, userId, flightId, primaryLastName, checkInStatus } = req.body;

    const updates = [];
    const values = [];

    if (bookingReference !== undefined) {
      values.push(bookingReference);
      updates.push(`"bookingReference" = $${values.length}`);
    }

    if (userId !== undefined) {
      values.push(userId);
      updates.push(`"userId" = $${values.length}`);
    }

    if (flightId !== undefined) {
      values.push(flightId);
      updates.push(`"flightId" = $${values.length}`);
    }

    if (primaryLastName !== undefined) {
      values.push(primaryLastName);
      updates.push(`"primaryLastName" = $${values.length}`);
    }

    if (checkInStatus !== undefined) {
      values.push(checkInStatus);
      updates.push(`"checkInStatus" = $${values.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: "No fields to update" });
    }

    values.push(id);
    const updated = await db.query(
      `UPDATE BOOKING
       SET ${updates.join(", ")}
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.status(200).json({ booking: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete("/bookings/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await db.query(`DELETE FROM BOOKING WHERE id = $1 RETURNING id`, [id]);

    if (deleted.rows.length === 0) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.status(200).json({ deletedId: deleted.rows[0].id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
