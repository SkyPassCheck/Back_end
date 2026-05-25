const express = require("express");
const router  = express.Router();

router.get("/healthz", (_req, res) => {
  res.json({ status: "ok" });
});

module.exports = router;
