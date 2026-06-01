const multer = require("multer");

module.exports = (err, req, res, next) => {
  console.error(err.stack || err.message || err);

  // Honour an explicit status set by the route/validator; multer upload
  // failures (bad type, file too large) are client errors, not 500s.
  let status = err.status || err.statusCode || 500;
  if (err instanceof multer.MulterError) status = 400;

  res.status(status).json({ message: err.message || "Erreur serveur" });
};
