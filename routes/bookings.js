const express = require("express");
const router  = express.Router();
const pool    = require("../src/config/db");

const CHECKIN_WINDOW_HOURS = 24;

function isWithinCheckinWindow(departureTime) {
  const now = new Date();
  const hoursUntilDeparture = (new Date(departureTime) - now) / (1000 * 60 * 60);
  return hoursUntilDeparture <= CHECKIN_WINDOW_HOURS && hoursUntilDeparture > 0;
}

// POST /api/bookings/retrieve
router.post("/bookings/retrieve", async (req, res) => {
  const { bookingReference, lastName } = req.body;

  if (!bookingReference || !lastName) {
    return res.status(400).json({ error: "bookingReference and lastName are required." });
  }

  const { rows } = await pool.query(
    `SELECT * FROM "booking" WHERE "bookingReference" = $1`,
    [bookingReference.toUpperCase()]
  );

  const booking = rows[0];
  if (!booking) {
    return res.status(404).json({ error: "Booking not found." });
  }

  if (booking.primaryLastName.toLowerCase() !== lastName.toLowerCase()) {
    return res.status(403).json({ error: "Last name does not match booking." });
  }

  // The booking must belong to the authenticated user (id taken from the token,
  // never from the request body, so it cannot be spoofed).
  if (booking.userId !== req.userId) {
    return res.status(403).json({ error: "This booking does not belong to your account." });
  }

  const { rows: flightRows } = await pool.query(
    `SELECT * FROM "flight" WHERE id = $1`,
    [booking.flightId]
  );
  const flight     = flightRows[0] || null;
  const canCheckIn = flight ? isWithinCheckinWindow(flight.departureTime) : false;

  res.json({
    booking,
    flight,
    canCheckIn,
    checkinWindowNote: canCheckIn ? "Check-in is open." : "Check-in opens 24 hours before departure.",
  });
});

// GET /api/bookings/:id
router.get("/bookings/:id", async (req, res) => {
  const { id } = req.params;

  const { rows } = await pool.query(
    `SELECT * FROM "booking" WHERE id = $1`,
    [id]
  );

  const booking = rows[0];
  if (!booking) {
    return res.status(404).json({ error: "Booking not found." });
  }

  if (booking.userId !== req.userId) {
    return res.status(403).json({ error: "This booking does not belong to your account." });
  }

  const { rows: flightRows } = await pool.query(
    `SELECT * FROM "flight" WHERE id = $1`,
    [booking.flightId]
  );
  const flight    = flightRows[0] || null;
  const canCheckIn = flight ? isWithinCheckinWindow(flight.departureTime) : false;

  res.json({
    booking,
    flight,
    canCheckIn,
    checkinWindowNote: canCheckIn
      ? "Check-in is open."
      : "Check-in opens 24 hours before departure.",
  });
});
module.exports = router;
