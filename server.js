const app  = require("./src/config/app");
const PORT = process.env.PORT || 3000;

// Routes
const authRouter     = require("./routes/auth");
const checkInRouter  = require("./routes/checkin");
const flightsRouter  = require("./routes/flights");
const bookingsRouter = require("./routes/bookings");
const usersRouter    = require("./routes/users");
const healthRouter   = require("./routes/health");

app.use("/api", authRouter);
app.use("/api", checkInRouter);
app.use("/api", flightsRouter);
app.use("/api", bookingsRouter);
app.use("/api", usersRouter);
app.use("/api", healthRouter);

// Error handler — registered after the routes so it catches their errors
app.use(require("./src/middlewares/error.middleware"));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
