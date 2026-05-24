const app  = require("./src/config/app");
const PORT = process.env.PORT || 3000;

// Routes
const flightsRouter  = require("./routes/flights");
const bookingsRouter = require("./routes/bookings");
const usersRouter    = require("./routes/users");

app.use("/api", flightsRouter);
app.use("/api", bookingsRouter);
app.use("/api", usersRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
