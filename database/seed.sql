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
	NULL,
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
