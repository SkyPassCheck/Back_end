-- Minimal seed for Postman testing
-- Run after schema.sql

INSERT INTO "USER" (
	id,
	"firstName",
	email,
	"phoneNumber",
	"passwordHash",
	"googleAccountId"
) VALUES (
	'user-oussama-001',
	'Oussama',
	'oussama@example.com',
	'+212600000000',
	'$2b$10$xDVFs.8eroJRCAEXze.TTO5V5.Qto1s/aP6tMheuc7xE18ak/gTze',
	NULL
) ON CONFLICT (id) DO NOTHING;

INSERT INTO FLIGHT (
	id,
	"flightNumber",
	"originAirportCode",
	"destinationAirportCode",
	"departureTime",
	"arrivalTime"
) VALUES (
	'flight-001',
	'BB1234',
	'CMN',
	'PAR',
	CURRENT_TIMESTAMP + INTERVAL '12 hours',
	CURRENT_TIMESTAMP + INTERVAL '15 hours'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO SEAT (id, "flightId", "seatNumber", "seatClass") VALUES
	('seat-001', 'flight-001', '12A', 'ECONOMY'),
	('seat-002', 'flight-001', '12B', 'ECONOMY'),
	('seat-003', 'flight-001', '1A', 'PREMIUM'),
	('seat-004', 'flight-001', '1B', 'PREMIUM')
ON CONFLICT (id) DO NOTHING;

INSERT INTO BOOKING (
	id,
	"bookingReference",
	"userId",
	"flightId",
	"primaryLastName",
	"checkInStatus",
	"retrievedAt"
) VALUES (
	'booking-001',
	'ABC123',
	'user-oussama-001',
	'flight-001',
	'Smith',
	'PENDING',
	CURRENT_TIMESTAMP
) ON CONFLICT (id) DO NOTHING;

-- Additional realistic data for Member 4 scope:
-- CHECKIN, BAGGAGE, SPECIAL_REQUEST, BOARDING_PASS (minimum 3 boarding passes)

INSERT INTO "USER" (id, "firstName", email, "phoneNumber", "passwordHash", "googleAccountId") VALUES
	('user-nadia-002', 'Nadia', 'nadia@example.com', '+212611111111', '$2b$10$xDVFs.8eroJRCAEXze.TTO5V5.Qto1s/aP6tMheuc7xE18ak/gTze', NULL),
	('user-omar-003', 'Omar', 'omar@example.com', '+212622222222', '$2b$10$xDVFs.8eroJRCAEXze.TTO5V5.Qto1s/aP6tMheuc7xE18ak/gTze', NULL)
ON CONFLICT (id) DO NOTHING;

-- Ensure seeded users have a login password ('test') even on already-seeded DBs
UPDATE "USER"
SET "passwordHash" = '$2b$10$xDVFs.8eroJRCAEXze.TTO5V5.Qto1s/aP6tMheuc7xE18ak/gTze'
WHERE id IN ('user-oussama-001', 'user-nadia-002', 'user-omar-003');

INSERT INTO FLIGHT (id, "flightNumber", "originAirportCode", "destinationAirportCode", "departureTime", "arrivalTime") VALUES
	('flight-002', 'AT2201', 'RBA', 'MAD', CURRENT_TIMESTAMP + INTERVAL '8 hours', CURRENT_TIMESTAMP + INTERVAL '10 hours'),
	('flight-003', 'AT3307', 'CAS', 'LIS', CURRENT_TIMESTAMP + INTERVAL '18 hours', CURRENT_TIMESTAMP + INTERVAL '20 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO SEAT (id, "flightId", "seatNumber", "seatClass") VALUES
	('seat-005', 'flight-002', '7A', 'ECONOMY'),
	('seat-006', 'flight-002', '7B', 'ECONOMY'),
	('seat-007', 'flight-003', '3C', 'BUSINESS'),
	('seat-008', 'flight-003', '3D', 'BUSINESS')
ON CONFLICT (id) DO NOTHING;

INSERT INTO BOOKING (id, "bookingReference", "userId", "flightId", "primaryLastName", "checkInStatus", "retrievedAt") VALUES
	('booking-002', 'NAD220', 'user-nadia-002', 'flight-002', 'Alaoui', 'COMPLETED', CURRENT_TIMESTAMP),
	('booking-003', 'OMR330', 'user-omar-003', 'flight-003', 'Benali', 'COMPLETED', CURRENT_TIMESTAMP)
ON CONFLICT (id) DO NOTHING;

INSERT INTO CHECKIN (
	id,
	"bookingId",
	"firstName",
	"lastName",
	"passportNumber",
	"passportExpiry",
	nationality,
	"dateOfBirth",
	"checkInTime",
	"seatId",
	"isIdentityVerified"
) VALUES
	(
		'checkin-001',
		'booking-001',
		'John',
		'Smith',
		'P1000001',
		CURRENT_TIMESTAMP + INTERVAL '3 years',
		'US',
		'1990-05-01',
		CURRENT_TIMESTAMP - INTERVAL '2 hours',
		'seat-001',
		TRUE
	),
	(
		'checkin-002',
		'booking-002',
		'Nadia',
		'Alaoui',
		'MA2000002',
		CURRENT_TIMESTAMP + INTERVAL '4 years',
		'MA',
		'1994-03-14',
		CURRENT_TIMESTAMP - INTERVAL '90 minutes',
		'seat-005',
		TRUE
	),
	(
		'checkin-003',
		'booking-003',
		'Omar',
		'Benali',
		'MA3000003',
		CURRENT_TIMESTAMP + INTERVAL '5 years',
		'MA',
		'1989-11-22',
		CURRENT_TIMESTAMP - INTERVAL '30 minutes',
		'seat-007',
		TRUE
	)
ON CONFLICT (id) DO NOTHING;

-- Keep booking status consistent with completed check-ins
UPDATE BOOKING
SET "checkInStatus" = 'COMPLETED'
WHERE id IN ('booking-001', 'booking-002', 'booking-003');

INSERT INTO BAGGAGE (id, "checkInId", type, quantity) VALUES
	('bag-001', 'checkin-001', 'CABIN', 1),
	('bag-002', 'checkin-001', 'CHECKED', 1),
	('bag-003', 'checkin-002', 'CHECKED', 2),
	('bag-004', 'checkin-003', 'CABIN', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO SPECIAL_REQUEST (
	id,
	"checkInId",
	"dietaryPreferences",
	"assistanceNeeds",
	"hasInfant",
	"hasPet",
	notes
) VALUES
	('sr-001', 'checkin-001', 'Vegetarian', NULL, FALSE, FALSE, 'Window seat if possible'),
	('sr-002', 'checkin-002', NULL, 'Wheelchair assistance', FALSE, FALSE, 'Need gate assistance'),
	('sr-003', 'checkin-003', 'Halal', NULL, FALSE, TRUE, 'Traveling with a small cabin pet')
ON CONFLICT (id) DO NOTHING;

INSERT INTO BOARDING_PASS (id, "checkInId", "qrCodeToken", "pdfLocalPath", "issuedAt") VALUES
	('bp-001', 'checkin-001', 'token-checkin-001-abc123', NULL, CURRENT_TIMESTAMP - INTERVAL '80 minutes'),
	('bp-002', 'checkin-002', 'token-checkin-002-def456', NULL, CURRENT_TIMESTAMP - INTERVAL '55 minutes'),
	('bp-003', 'checkin-003', 'token-checkin-003-ghi789', NULL, CURRENT_TIMESTAMP - INTERVAL '20 minutes')
ON CONFLICT (id) DO NOTHING;
