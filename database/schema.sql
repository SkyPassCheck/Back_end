PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- USER
CREATE TABLE IF NOT EXISTS USER (
    id               TEXT PRIMARY KEY,
    firstName        TEXT NOT NULL,
    email            TEXT NOT NULL UNIQUE,
    phoneNumber      TEXT,
    passwordHash     TEXT,
    googleAccountId  TEXT,
    createdAt        DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- FLIGHT
CREATE TABLE IF NOT EXISTS FLIGHT (
    id                      TEXT PRIMARY KEY,
    flightNumber            TEXT NOT NULL,
    originAirportCode       TEXT NOT NULL,
    destinationAirportCode  TEXT NOT NULL,
    departureTime           DATETIME NOT NULL,
    arrivalTime             DATETIME NOT NULL
);

-- SEAT
CREATE TABLE IF NOT EXISTS SEAT (
    id          TEXT PRIMARY KEY,
    flightId    TEXT NOT NULL,
    seatNumber  TEXT NOT NULL,
    seatClass   TEXT NOT NULL,
    FOREIGN KEY (flightId) REFERENCES FLIGHT(id)
);

-- BOOKING
CREATE TABLE IF NOT EXISTS BOOKING (
    id               TEXT PRIMARY KEY,
    bookingReference TEXT NOT NULL UNIQUE,
    userId           TEXT NOT NULL,
    flightId         TEXT NOT NULL,
    primaryLastName  TEXT NOT NULL,
    checkInStatus    TEXT DEFAULT 'PENDING',
    retrievedAt      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (userId)   REFERENCES USER(id),
    FOREIGN KEY (flightId) REFERENCES FLIGHT(id) --belong to 
);

-- CHECKIN
CREATE TABLE IF NOT EXISTS CHECKIN (
    id                 TEXT PRIMARY KEY,
    bookingId          TEXT NOT NULL,
    firstName          TEXT NOT NULL,
    lastName           TEXT NOT NULL,
    passportNumber     TEXT NOT NULL,
    passportExpiry     DATETIME NOT NULL,
    nationality        TEXT NOT NULL,
    dateOfBirth        DATETIME NOT NULL,
    checkInTime        DATETIME DEFAULT CURRENT_TIMESTAMP,
    seatId             TEXT,
    isIdentityVerified INTEGER DEFAULT 0,
    FOREIGN KEY (bookingId) REFERENCES BOOKING(id),
    FOREIGN KEY (seatId)    REFERENCES SEAT(id)
);

-- SPECIAL_REQUEST
CREATE TABLE IF NOT EXISTS SPECIAL_REQUEST (
    id                  TEXT PRIMARY KEY,
    checkInId           TEXT NOT NULL,
    dietaryPreferences  TEXT,
    assistanceNeeds     TEXT,
    hasInfant           INTEGER DEFAULT 0,
    hasPet              INTEGER DEFAULT 0,
    notes               TEXT,
    FOREIGN KEY (checkInId) REFERENCES CHECKIN(id)
);

-- BAGGAGE
CREATE TABLE IF NOT EXISTS BAGGAGE (
    id         TEXT PRIMARY KEY,
    checkInId  TEXT NOT NULL,
    type       TEXT NOT NULL,
    quantity   INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (checkInId) REFERENCES CHECKIN(id)
);

-- BOARDING_PASS
CREATE TABLE IF NOT EXISTS BOARDING_PASS (
    id            TEXT PRIMARY KEY,
    checkInId     TEXT NOT NULL,
    qrCodeToken   TEXT NOT NULL UNIQUE,
    pdfLocalPath  TEXT,
    issuedAt      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (checkInId) REFERENCES CHECKIN(id)
);