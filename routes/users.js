const express = require("express");
const router  = express.Router();
const pool    = require("../src/config/db");

// GET /api/users/:id/trips?filter=upcoming|past
router.get("/users/:id/trips", async (req, res) => {
  const userId = req.params.id;
  const filter = req.query.filter === "past" ? "past" : "upcoming";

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
