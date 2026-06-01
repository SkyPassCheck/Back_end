const app  = require("./src/config/app");
const PORT = process.env.PORT || 3000;

// Routes
const authRouter     = require("./routes/auth");
const checkInRouter  = require("./routes/checkin");
const flightsRouter  = require("./routes/flights");
const bookingsRouter = require("./routes/bookings");
const usersRouter    = require("./routes/users");
const healthRouter   = require("./routes/health");
const boardingRouter = require("./routes/boarding");

const authMiddleware = require("./src/middlewares/auth.middleware");

// Public routes: health probe + auth (register/login/google/refresh).
// PATCH /api/users/:id inside the auth router protects itself with authMiddleware.
app.use("/api", healthRouter);
app.use("/api", authRouter);

// Everything below requires a valid access token.
app.use("/api", authMiddleware);
app.use("/api", checkInRouter);
app.use("/api", flightsRouter);
app.use("/api", bookingsRouter);
app.use("/api", usersRouter);
app.use("/api", boardingRouter);

// Error handler — registered after the routes so it catches their errors
app.use(require("./src/middlewares/error.middleware"));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
