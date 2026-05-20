const app  = require('./src/config/app')
const PORT = process.env.PORT || 3000

// Routes
const authRouter = require("./routes/auth");
const checkInRouter = require("./routes/checkin");
const bookingRouter = require("./routes/bookings");
const boardingRouter = require("./routes/boarding");
app.use("/api", authRouter);
app.use("/api", checkInRouter);
app.use("/api", bookingRouter);
app.use("/api", boardingRouter);

app.listen(PORT, () => {
  console.log(`Serveur lance sur http://localhost:${PORT}`)
})
