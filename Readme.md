### 1. Install dependencies
```

npm install pg dotenv
```

### 2. Create the database
Open pgAdmin, create a database named `airline_db`, then open the Query Tool and run `schema.sql`.

### 3. Configure environment
Create a `.env` file at the root:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=airline_db
DB_USER=postgres
DB_PASSWORD=yourpassword
```

### 4. Start the server
```bash
node server.js

# Airline Check-In System - Backend API

This is the backend server for the Airline Check-In Mobile Application. It provides a RESTful API built with Node.js and Express, using Prisma ORM to manage a PostgreSQL database.

The system handles the passenger journey from flight booking retrieval to the generation of digital boarding passes with offline support.

## Tech stack

- Runtime: Node.js
- Framework: Express.js
- Database: PostgreSQL
- ORM: Prisma
- Authentication: JWT with refresh token logic and Google OAuth
- Document generation: `pdfkit` (PDF) and `qrcode` (QR codes)

## System architecture and modules

The backend is divided into four main functional modules, distributed across the development team.

### 1. Auth and user management (Member 1)

Responsible for security, identity verification, and user profiles.

**Features**

- Email/password registration
- Google OAuth integration
- JWT-protected routes

**Endpoints**

- `POST /auth/register`
- `POST /auth/login` (supports email and Google)
- `GET /users/profile`
- `PATCH /users/profile`

**Database entities**

- `USER`

### 2. Flights and booking (Member 2)

Manages the core airline data and reservation retrieval.

**Features**

- Flight search
- Booking validation (including the 24-hour check-in window rule)

**Endpoints**

- `GET /flights/search`
- `POST /bookings/retrieve` (reference + last name)
- `GET /bookings/:id` (full itinerary and status)
- `GET /users/:id/trips?filter=upcoming|past`

**Database entities**

- `FLIGHT`
- `BOOKING`

### 3. Check-in flow (Member 3)

Multi-step process for confirming passenger identity and preferences.

**Features**

- Passport OCR verification
- Interactive seat mapping
- Baggage declaration

**Endpoints**

- `POST /checkin/start`
- `POST /checkin/:id/passport` (OCR integration and verification)
- `GET /seats/:flightId` (real-time seat map)
- `POST /checkin/:id/seat`
- `POST /checkin/:id/baggage`
- `POST /checkin/:id/special-requests`
- `POST /checkin/:id/complete` (finalize and trigger notifications)

**Database entities**

- `CHECKIN`
- `SEAT`
- `BAGGAGE`
- `SPECIAL_REQUEST`

### 4. Boarding pass and offline support (Member 4)

Handles the final output and ensures data is available without an internet connection.

**Features**

- QR code generation
- PDF streaming
- Data bundling for mobile local caching

**Endpoints**

- `POST /boarding-pass/generate` (creates unique QR token)
- `GET /boarding-pass/:id/pdf` (renders and streams PDF via `pdfkit`)
- `GET /boarding-pass/:id/offline` (bundles data for local mobile cache)
- `POST /sync` (re-fetches data upon mobile reconnection)

**Database entities**

- `BOARDING_PASS`

## Getting started

### Prerequisites

- Node.js 18+
- PostgreSQL
- npm or yarn

### Installation

1. Clone the repository

   ```bash
   git clone https://github.com/CheckInAirlineApp/Back_end.git
   cd Back_end
   ```

2. Install dependencies

   ```bash
   npm install
   ```

3. Configure environment variables

   Create a `.env` file in the project root:

   ```env
   PORT=3000
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/airline_db?schema=public"
   JWT_SECRET="your_jwt_secret_key"
   GOOGLE_CLIENT_ID="your_google_id"
   ```

4. Database setup (Prisma)

   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

5. Start the server

   ```bash
   npm run dev
   ```

## Frontend integration

This API serves the Kotlin Android frontend. Add the mobile repository link here when available.
