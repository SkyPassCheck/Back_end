# Check-in API - Frontend mapping

Base path: /api

## Flow summary

1. Start check-in (after booking retrieval)
2. Passport scan (OCR save)
3. Passport confirmation (identity verified)
4. Seat selection
5. Baggage declaration
6. Special requests
7. Complete check-in (then boarding pass can be generated)

## Endpoints

### POST /checkin/start

Justification:

- Create a CHECKIN record and move booking to IN_PROGRESS.
- Enforce 24h check-in window and last-name match.

Frontend mapping:

- Triggered when user taps "Start check-in" after booking retrieval.
- Typically before PassportScanScreen.

When it is called:

- Right after booking is selected, before any check-in steps begin.

Request body:

- bookingId (string, required)

Response:

- checkInId

Notes:

- This endpoint only starts the flow and does not verify identity.

### POST /checkin/:id/passport

Justification:

- Save OCR passport data before user confirmation.

Frontend mapping:

- PassportScanScreen (after OCR completes).

When it is called:

- After OCR completes, before the user confirms the extracted data.

Request body:

- firstName (string, required)
- lastName (string, required)
- passportNumber (string, required)
- passportExpiry (string or ISO date, required)
- nationality (string, required)
- dateOfBirth (string or ISO date, required)

Response:

- checkInId

### POST /checkin/:id/passport/confirm

Justification:

- Mark identity as verified once the user confirms the extracted data.

Frontend mapping:

- Passport confirmation step (after user clicks confirm).

When it is called:

- After user confirms the OCR data.

Response:

- checkInId
- isIdentityVerified (true)

### GET /checkin/:id

Justification:

- Fetch the full check-in context for boarding pass template filling.

Frontend mapping:

- Boarding pass generation (template filling).

When it is called:

- When generating the boarding pass or when a full summary is needed.

Response:

- passenger data
- booking data
- flight data
- seat data (if selected)
- baggage list
- special requests

### GET /seats/:flightId

Justification:

- Provide seat map with availability.

Frontend mapping:

- SeatSelectionScreen (seat map).

When it is called:

- When seat selection screen is opened or refreshed.

Response:

- seats[] with isAvailable

### POST /checkin/:id/seat

Justification:

- Assign seat to the check-in record.

Frontend mapping:

- SeatSelectionScreen (after user confirms seat choice).

When it is called:

- After user picks a seat and taps confirm.

Request body:

- seatId (string, required)

Response:

- checkInId
- seatId

Notes:

- Requires passport verification first.

### POST /checkin/:id/baggage

Justification:

- Save baggage declaration.

Frontend mapping:

- BaggageScreen.

When it is called:

- After user inputs baggage items and taps continue.

Request body:

- items[] where each item has:
  - type (string, required)
  - quantity (int, required)

Response:

- checkInId
- items[]

Notes:

- Empty array is allowed to declare no baggage.

### POST /checkin/:id/special-requests

Justification:

- Save dietary preferences, assistance needs, infant or pet info.

Frontend mapping:

- SpecialRequestScreen.

When it is called:

- After user confirms special requests.

Request body:

- dietaryPreferences (string, optional)
- assistanceNeeds (string, optional)
- hasInfant (boolean, optional)
- hasPet (boolean, optional)
- notes (string, optional)

Response:

- checkInId
- same fields as request

### POST /checkin/:id/complete

Justification:

- Finalize check-in and lock status as COMPLETED.

Frontend mapping:

- Confirmation step after SpecialRequestScreen.

When it is called:

- Last step of check-in, before boarding pass generation.

Response:

- checkInId
- bookingId
- status (COMPLETED)

## Frontend screens referenced

- PassportScanScreen
- SeatSelectionScreen
- BaggageScreen
- SpecialRequestScreen

## Error mapping (suggested UX)

- 400: missing or invalid data -> show validation error
- 404: not found -> show booking/check-in not found
- 409: conflict or not allowed -> show eligibility or seat taken message
- 500: server error -> show retry option
