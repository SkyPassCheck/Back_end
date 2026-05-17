const app  = require('./src/config/app')
const PORT = process.env.PORT || 3000

// Routes
const authRouter = require("./routes/auth");
const checkInRouter = require("./routes/checkin");
app.use("/api", authRouter);
app.use("/api", checkInRouter);

app.listen(PORT, () => {
  console.log(`Serveur lance sur http://localhost:${PORT}`)
})