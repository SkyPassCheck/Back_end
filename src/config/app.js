const express = require('express')
const cors    = require('cors')
const dotenv  = require('dotenv')

dotenv.config()

require('./db')

const app = express()

app.use(cors())
app.use(express.json())

// Routes


// Middleware erreurs
app.use(require('../middlewares/error.middleware'))

module.exports = app 