const express = require('express')
const cors    = require('cors')
const dotenv  = require('dotenv')
const path    = require('path')

dotenv.config()

require('./db')

const app = express()

app.use(cors())
app.use(express.json())

// Serve uploaded profile images (Back_end/uploads -> /uploads/<file>)
app.use('/uploads', express.static(path.join(__dirname, '../../uploads')))

module.exports = app