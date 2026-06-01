-- Minimal seed for Postman testing
-- Run after schema.sql
--
-- Demo logins (all seeded users share the same password): "skypass123"
--   oussama@example.com / skypass123   (bookings OUS124, OUS125, ABC123)
--   nadia@example.com   / skypass123
--   omar@example.com    / skypass123
-- Log in as a seeded user so the per-user trips and booking-retrieval ownership
-- checks resolve; e.g. retrieve "OUS124" / "Smith" (flight-002 is ~18h out, so
-- it is inside the 24h check-in window and can be checked in end-to-end).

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
	'$2b$10$v.zWEFxqhipAJ306JnI3POe0aKtv2KEgqvRf2WmIi6S5pCdQPT4Qu',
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
	CURRENT_TIMESTAMP + INTERVAL '24 hours',
	CURRENT_TIMESTAMP + INTERVAL '27 hours'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO SEAT (id, "flightId", "seatNumber", "seatClass") VALUES
	('seat-001', 'flight-001', '12A', 'ECONOMY'),
	('seat-002', 'flight-001', '12B', 'ECONOMY'),
	('seat-003', 'flight-001', '1A', 'BUSINESS'),
	('seat-004', 'flight-001', '1B', 'BUSINESS')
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
	'COMPLETED',
	CURRENT_TIMESTAMP
) ON CONFLICT (id) DO NOTHING;

-- Additional realistic data for Member 4 scope:
-- CHECKIN, BAGGAGE, SPECIAL_REQUEST, BOARDING_PASS (minimum 3 boarding passes)

INSERT INTO "USER" (id, "firstName", email, "phoneNumber", "passwordHash", "googleAccountId") VALUES
	('user-nadia-002', 'Nadia', 'nadia@example.com', '+212611111111', '$2b$10$v.zWEFxqhipAJ306JnI3POe0aKtv2KEgqvRf2WmIi6S5pCdQPT4Qu', NULL),
	('user-omar-003', 'Omar', 'omar@example.com', '+212622222222', '$2b$10$v.zWEFxqhipAJ306JnI3POe0aKtv2KEgqvRf2WmIi6S5pCdQPT4Qu', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO FLIGHT (id, "flightNumber", "originAirportCode", "destinationAirportCode", "departureTime", "arrivalTime") VALUES
	('flight-002', 'AT2201', 'RBA', 'MAD', CURRENT_TIMESTAMP + INTERVAL '18 hours', CURRENT_TIMESTAMP + INTERVAL '20 hours'),
	('flight-003', 'AT3307', 'CAS', 'LIS', CURRENT_TIMESTAMP + INTERVAL '40 hours', CURRENT_TIMESTAMP + INTERVAL '42 hours')
ON CONFLICT (id) DO NOTHING;

-- Each seeded user has bookings on these same three upcoming flights:
-- flight-001: exactly 24h, flight-002: exactly 18h, flight-003: exactly 40h.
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

-- Additional bookings so each seeded user has at least 3 bookings total.
-- Existing: booking-001 (Oussama), booking-002 (Nadia), booking-003 (Omar)
INSERT INTO BOOKING (id, "bookingReference", "userId", "flightId", "primaryLastName", "checkInStatus", "retrievedAt") VALUES
	('booking-004', 'OUS124', 'user-oussama-001', 'flight-002', 'Smith', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '4 hours'),
	('booking-005', 'OUS125', 'user-oussama-001', 'flight-003', 'Smith', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '2 hours'),
	('booking-006', 'NAD221', 'user-nadia-002', 'flight-001', 'Alaoui', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
	('booking-007', 'NAD222', 'user-nadia-002', 'flight-003', 'Alaoui', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '90 minutes'),
	('booking-008', 'OMR331', 'user-omar-003', 'flight-001', 'Benali', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '150 minutes'),
	('booking-009', 'OMR332', 'user-omar-003', 'flight-002', 'Benali', 'PENDING', CURRENT_TIMESTAMP - INTERVAL '45 minutes')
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

-- Full demo seat maps for every seeded flight. Existing hand-written seats are
-- kept, and missing seats are added so the aircraft UI does not collapse to 4 seats.
WITH demo_seats AS (
	SELECT seat_number, seat_class
	FROM (
		VALUES
			('1A', 'BUSINESS'), ('1B', 'BUSINESS'), ('1C', 'BUSINESS'), ('1D', 'BUSINESS'),
			('2A', 'BUSINESS'), ('2B', 'BUSINESS'), ('2C', 'BUSINESS'), ('2D', 'BUSINESS'),
			('3A', 'BUSINESS'), ('3B', 'BUSINESS'), ('3C', 'BUSINESS'), ('3D', 'BUSINESS'),
			('10A', 'ECONOMY'), ('10B', 'ECONOMY'), ('10C', 'ECONOMY'), ('10D', 'ECONOMY'), ('10E', 'ECONOMY'), ('10F', 'ECONOMY'),
			('11A', 'ECONOMY'), ('11B', 'ECONOMY'), ('11C', 'ECONOMY'), ('11D', 'ECONOMY'), ('11E', 'ECONOMY'), ('11F', 'ECONOMY'),
			('12A', 'ECONOMY'), ('12B', 'ECONOMY'), ('12C', 'ECONOMY'), ('12D', 'ECONOMY'), ('12E', 'ECONOMY'), ('12F', 'ECONOMY'),
			('13A', 'ECONOMY'), ('13B', 'ECONOMY'), ('13C', 'ECONOMY'), ('13D', 'ECONOMY'), ('13E', 'ECONOMY'), ('13F', 'ECONOMY'),
			('14A', 'ECONOMY'), ('14B', 'ECONOMY'), ('14C', 'ECONOMY'), ('14D', 'ECONOMY'), ('14E', 'ECONOMY'), ('14F', 'ECONOMY'),
			('15A', 'ECONOMY'), ('15B', 'ECONOMY'), ('15C', 'ECONOMY'), ('15D', 'ECONOMY'), ('15E', 'ECONOMY'), ('15F', 'ECONOMY'),
			('16A', 'ECONOMY'), ('16B', 'ECONOMY'), ('16C', 'ECONOMY'), ('16D', 'ECONOMY'), ('16E', 'ECONOMY'), ('16F', 'ECONOMY')
	) AS s(seat_number, seat_class)
)
INSERT INTO SEAT (id, "flightId", "seatNumber", "seatClass")
SELECT
	'seat-' || regexp_replace(f.id, '[^a-zA-Z0-9]+', '-', 'g') || '-' || ds.seat_number,
	f.id,
	ds.seat_number,
	ds.seat_class
FROM FLIGHT f
CROSS JOIN demo_seats ds
WHERE NOT EXISTS (
	SELECT 1
	FROM SEAT existing
	WHERE existing."flightId" = f.id
	  AND existing."seatNumber" = ds.seat_number
);
