const express = require("express");
const router  = express.Router();
const pool    = require("../src/config/db");

router.get("/flights/search", async (req, res) => {
  const { origin, destination, date } = req.query;

  let query    = `SELECT * FROM "flight" WHERE 1=1`;
  const params = [];

  if (origin) {
    params.push(origin.toUpperCase());
    query += ` AND "originAirportCode" = $${params.length}`;
  }
  if (destination) {
    params.push(destination.toUpperCase());
    query += ` AND "destinationAirportCode" = $${params.length}`;
  }
  if (date) {
    const dayStart = new Date(date);
    if (isNaN(dayStart.getTime())) {
      return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD." });
    }
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    params.push(dayStart, dayEnd);
    query += ` AND "departureTime" >= $${params.length - 1} AND "departureTime" < $${params.length}`;
  }

  const { rows } = await pool.query(query, params);
  res.json({ flights: rows });
});

module.exports = router;
