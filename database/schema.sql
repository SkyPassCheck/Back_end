-- USER
CREATE TABLE IF NOT EXISTS "USER" (
    id               TEXT PRIMARY KEY,
    firstName        TEXT NOT NULL,
    email            TEXT NOT NULL UNIQUE,
    phoneNumber      TEXT,
    passwordHash     TEXT,
    googleAccountId  TEXT,
    profileImage     TEXT DEFAULT 'https://ui-avatars.com/api/?background=random&name=User',
    createdAt        DATETIME DEFAULT CURRENT_TIMESTAMP
);
-- FLIGHT
CREATE TABLE IF NOT EXISTS FLIGHT (
    id                       TEXT PRIMARY KEY,
    "flightNumber"           TEXT NOT NULL,
    "originAirportCode"      TEXT NOT NULL,
    "destinationAirportCode" TEXT NOT NULL,
    "departureTime"          TIMESTAMP NOT NULL,
    "arrivalTime"            TIMESTAMP NOT NULL
);

-- SEAT
CREATE TABLE IF NOT EXISTS SEAT (
    id           TEXT PRIMARY KEY,
    "flightId"   TEXT NOT NULL REFERENCES FLIGHT(id),
    "seatNumber" TEXT NOT NULL,
    "seatClass"  TEXT NOT NULL
);

-- BOOKING
CREATE TABLE IF NOT EXISTS BOOKING (
    id                 TEXT PRIMARY KEY,
    "bookingReference" TEXT NOT NULL UNIQUE,
    "userId"           TEXT NOT NULL REFERENCES "USER"(id),
    "flightId"         TEXT NOT NULL REFERENCES FLIGHT(id),
    "primaryLastName"  TEXT NOT NULL,
    "checkInStatus"    TEXT DEFAULT 'PENDING',
    "retrievedAt"      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- CHECKIN
CREATE TABLE IF NOT EXISTS CHECKIN (
    id                   TEXT PRIMARY KEY,
    "bookingId"          TEXT NOT NULL REFERENCES BOOKING(id),
    "firstName"          TEXT NOT NULL,
    "lastName"           TEXT NOT NULL,
    "passportNumber"     TEXT NOT NULL,
    "passportExpiry"     TIMESTAMP NOT NULL,
    nationality          TEXT NOT NULL,
    "dateOfBirth"        TIMESTAMP NOT NULL,
    "checkInTime"        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "seatId"             TEXT REFERENCES SEAT(id),
    "isIdentityVerified" BOOLEAN DEFAULT FALSE
);

-- SPECIAL_REQUEST
CREATE TABLE IF NOT EXISTS SPECIAL_REQUEST (
    id                   TEXT PRIMARY KEY,
    "checkInId"          TEXT NOT NULL REFERENCES CHECKIN(id),
    "dietaryPreferences" TEXT,
    "assistanceNeeds"    TEXT,
    "hasInfant"          BOOLEAN DEFAULT FALSE,
    "hasPet"             BOOLEAN DEFAULT FALSE,
    notes                TEXT
);

-- BAGGAGE
CREATE TABLE IF NOT EXISTS BAGGAGE (
    id          TEXT PRIMARY KEY,
    "checkInId" TEXT NOT NULL REFERENCES CHECKIN(id),
    type        TEXT NOT NULL,
    quantity    INTEGER NOT NULL DEFAULT 1
);

-- BOARDING_PASS
CREATE TABLE IF NOT EXISTS BOARDING_PASS (
    id             TEXT PRIMARY KEY,
    "checkInId"    TEXT NOT NULL REFERENCES CHECKIN(id),
    "qrCodeToken"  TEXT NOT NULL UNIQUE,
    "pdfLocalPath" TEXT,
    "issuedAt"     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);