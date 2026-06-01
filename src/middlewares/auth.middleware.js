const jwt = require("jsonwebtoken");

const ACCESS_SECRET = process.env.ACCESS_SECRET;

// Verifies the short-lived access token sent as "Authorization: Bearer <token>".
// On success it exposes the authenticated user id as req.userId so individual
// routes can enforce per-resource ownership. Without this gate every data route
// was previously open to anyone who could guess an id.
module.exports = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const payload = jwt.verify(token, ACCESS_SECRET);
    req.userId = payload.id;
    next();
  } catch (e) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};
