const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const { v4: uuidv4 } = require("uuid");
const db = require("../src/config/db");

const router = express.Router();
let logoSvgCache = null;

async function buildBoardingPassPayload(boardingPassId) {
  const result = await db.query(
    `SELECT bp.id AS "boardingPassId",
            bp."checkInId",
            bp."qrCodeToken",
            bp."issuedAt",
            c."firstName",
            c."lastName",
            c."passportNumber",
            c."seatId",
            c."isIdentityVerified",
            b.id AS "bookingId",
            b."bookingReference",
            b."checkInStatus",
            f.id AS "flightId",
            f."flightNumber",
            f."originAirportCode",
            f."destinationAirportCode",
            f."departureTime",
            f."arrivalTime",
            s."seatNumber",
            s."seatClass"
     FROM BOARDING_PASS bp
     JOIN CHECKIN c ON c.id = bp."checkInId"
     JOIN BOOKING b ON b.id = c."bookingId"
     JOIN FLIGHT f ON f.id = b."flightId"
     LEFT JOIN SEAT s ON s.id = c."seatId"
     WHERE bp.id = $1`,
    [boardingPassId]
  );

  const pass = result.rows[0];
  if (!pass) {
    return null;
  }

  const baggage = await db.query(
    `SELECT type, quantity
     FROM BAGGAGE
     WHERE "checkInId" = $1
     ORDER BY type`,
    [pass.checkInId]
  );

  const specialRequests = await db.query(
    `SELECT "dietaryPreferences", "assistanceNeeds", "hasInfant", "hasPet", notes
     FROM SPECIAL_REQUEST
     WHERE "checkInId" = $1`,
    [pass.checkInId]
  );

  return {
    boardingPassId: pass.boardingPassId,
    qrCodeToken: pass.qrCodeToken,
    issuedAt: pass.issuedAt,
    checkIn: {
      checkInId: pass.checkInId,
      firstName: pass.firstName,
      lastName: pass.lastName,
      passportNumber: pass.passportNumber,
      isIdentityVerified: pass.isIdentityVerified,
      seatId: pass.seatId,
    },
    booking: {
      bookingId: pass.bookingId,
      bookingReference: pass.bookingReference,
      checkInStatus: pass.checkInStatus,
    },
    flight: {
      flightId: pass.flightId,
      flightNumber: pass.flightNumber,
      originAirportCode: pass.originAirportCode,
      destinationAirportCode: pass.destinationAirportCode,
      departureTime: pass.departureTime,
      arrivalTime: pass.arrivalTime,
    },
    seat: pass.seatId
      ? {
          seatId: pass.seatId,
          seatNumber: pass.seatNumber,
          seatClass: pass.seatClass,
        }
      : null,
    baggage: baggage.rows,
    specialRequests: specialRequests.rows[0] || null,
  };
}

function drawPlaneIcon(doc, centerX, centerY, width, color) {
  const planePath =
    "M2.96825 9.74826L0 4.88078L2.26984 4.18539L4.53968 6.09761L8.55556 4.18539L4.53968 0.187144H8.55556C8.84656 0.187144 9.9873 0.53482 12.2222 1.92553C15.3651 0.88253 16.0635 0.496162 17.4603 0.187144C20.6032 -0.508148 22 0.88249 22 1.92545C17.1111 4.30124 6.73968 9.19198 5.7619 9.74826C4.78413 10.3045 3.49206 9.98004 2.96825 9.74826Z";
  const scale = width / 22;
  const height = 10.0554 * scale;

  doc.save();
  doc.translate(centerX - width / 2, centerY - height / 2);
  doc.scale(scale);
  doc.path(planePath).fill(color);
  doc.restore();
}

function drawSvgLogo(doc, svgPath, x, y, width, color) {
  if (!logoSvgCache) {
    const svg = fs.readFileSync(svgPath, "utf8");
    const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1]?.split(/\s+/).map(Number) || [0, 0, 153, 139];
    const blackPaths = [...svg.matchAll(/<path\b(?=[^>]*fill="black")[^>]*\sd="([^"]+)"/g)].map((match) => match[1]);
    logoSvgCache = {
      viewBox: {
        x: viewBox[0],
        y: viewBox[1],
        width: viewBox[2],
        height: viewBox[3],
      },
      blackPaths,
    };
  }

  const scale = width / logoSvgCache.viewBox.width;

  doc.save();
  doc.translate(x, y);
  doc.scale(scale);
  doc.translate(-logoSvgCache.viewBox.x, -logoSvgCache.viewBox.y);
  logoSvgCache.blackPaths.forEach((pathData) => {
    doc.path(pathData).fill(color, "even-odd");
  });
  doc.restore();
}

function toClientBoardingPassPayload(payload) {
  return {
    issuedAt: payload.issuedAt,
    passenger: {
      firstName: payload.checkIn.firstName,
      lastName: payload.checkIn.lastName,
      isIdentityVerified: payload.checkIn.isIdentityVerified,
    },
    booking: {
      bookingReference: payload.booking.bookingReference,
      checkInStatus: payload.booking.checkInStatus,
    },
    flight: {
      flightNumber: payload.flight.flightNumber,
      originAirportCode: payload.flight.originAirportCode,
      destinationAirportCode: payload.flight.destinationAirportCode,
      departureTime: payload.flight.departureTime,
      arrivalTime: payload.flight.arrivalTime,
    },
    seat: payload.seat
      ? {
          seatNumber: payload.seat.seatNumber,
          seatClass: payload.seat.seatClass,
        }
      : null,
    baggage: payload.baggage,
    specialRequests: payload.specialRequests,
  };
}

router.post("/boarding-pass/generate", async (req, res, next) => {
  try {
    const { checkInId } = req.body;

    if (!checkInId) {
      return res.status(400).json({ message: "checkInId is required" });
    }

    const existing = await db.query(
      `SELECT id, "qrCodeToken", "issuedAt"
       FROM BOARDING_PASS
       WHERE "checkInId" = $1`,
      [checkInId]
    );

    if (existing.rows.length > 0) {
      const payload = await buildBoardingPassPayload(existing.rows[0].id);
      return res.status(200).json(toClientBoardingPassPayload(payload));
    }

    const eligibility = await db.query(
      `SELECT c.id, c."seatId", c."isIdentityVerified", b."checkInStatus"
       FROM CHECKIN c
       JOIN BOOKING b ON b.id = c."bookingId"
       WHERE c.id = $1`,
      [checkInId]
    );

    const checkIn = eligibility.rows[0];
    if (!checkIn) {
      return res.status(404).json({ message: "Check-in not found" });
    }

    if (!checkIn.isIdentityVerified || !checkIn.seatId) {
      return res.status(400).json({ message: "Check-in must have verified identity and seat" });
    }

    if (checkIn.checkInStatus !== "COMPLETED") {
      return res.status(409).json({ message: "Check-in must be completed before boarding pass generation" });
    }

    const boardingPassId = uuidv4();
    const qrCodeToken = crypto.randomBytes(24).toString("hex");

    await db.query(
      `INSERT INTO BOARDING_PASS (id, "checkInId", "qrCodeToken")
       VALUES ($1, $2, $3)`,
      [boardingPassId, checkInId, qrCodeToken]
    );

    const payload = await buildBoardingPassPayload(boardingPassId);
    return res.status(201).json(toClientBoardingPassPayload(payload));
  } catch (err) {
    return next(err);
  }
});

router.get("/boarding-pass/:id", async (req, res, next) => {
  try {
    const payload = await buildBoardingPassPayload(req.params.id);
    if (!payload) {
      return res.status(404).json({ message: "Boarding pass not found" });
    }

    return res.status(200).json(toClientBoardingPassPayload(payload));
  } catch (err) {
    return next(err);
  }
});

router.get("/boarding-pass/:id/pdf", async (req, res, next) => {
  try {
    const payload = await buildBoardingPassPayload(req.params.id);
    if (!payload) {
      return res.status(404).json({ message: "Boarding pass not found" });
    }

    const qrData = JSON.stringify({
      boardingPassId: payload.boardingPassId,
      token: payload.qrCodeToken,
      checkInId: payload.checkIn.checkInId,
      bookingReference: payload.booking.bookingReference,
      flightNumber: payload.flight.flightNumber,
    });

    const qrCodeDataUrl = await QRCode.toDataURL(qrData, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 240,
    });

    const qrBase64 = qrCodeDataUrl.replace(/^data:image\/png;base64,/, "");
    const qrBuffer = Buffer.from(qrBase64, "base64");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="boarding-pass-${payload.boardingPassId}.pdf"`
    );

    const doc = new PDFDocument({ size: "A4", margin: 32 });
    doc.pipe(res);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 64;
    const x = 32;
    const yTop = 32;
    const primary = "#113355";
    const muted = "#5B6670";
    const border = "#D8DEE6";
    const panel = "#F7FAFC";

    const passengerName = `${payload.checkIn.firstName || ""} ${payload.checkIn.lastName || ""}`.trim() || "N/A";
    const routeCode = `${payload.flight.originAirportCode}  ->  ${payload.flight.destinationAirportCode}`;
    const departure = new Date(payload.flight.departureTime);
    const arrival = new Date(payload.flight.arrivalTime);
    const boardingTime = new Date(departure.getTime() - 30 * 60 * 1000);
    const fmt = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(
        d.getHours()
      ).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

    const logoPath = path.resolve(__dirname, "../assets/skypass-logo.svg");

    const headerH = 120;
    doc.roundedRect(x, yTop, contentWidth, headerH, 10).fillAndStroke(panel, border);

    try {
      drawSvgLogo(doc, logoPath, x + 18, yTop + 30, 62, "#0F172A");
    } catch (_) {
      // Continue without logo if asset loading fails.
    }

    const brandX = x + 96;
    const brandY = yTop + 24;
    doc.fillColor("#0F172A").font("Helvetica-Bold").fontSize(24).text("SkyPass", brandX, brandY, { width: 220 });
    doc.fillColor(primary).font("Helvetica").fontSize(11).text("Airline Boarding Pass", brandX, brandY + 28, { width: 240 });
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(9).text("BOOKING REFERENCE", brandX, brandY + 50);
    doc.fillColor("#101828").font("Helvetica-Bold").fontSize(13).text(payload.booking.bookingReference, brandX, brandY + 64);

    const qrTopSize = 84;
    const qrTopX = x + contentWidth - qrTopSize - 18;
    const qrTopY = yTop + 16;
    doc.roundedRect(qrTopX - 6, qrTopY - 6, qrTopSize + 12, qrTopSize + 12, 8).fillAndStroke("#FFFFFF", border);
    doc.image(qrBuffer, qrTopX, qrTopY, { fit: [qrTopSize, qrTopSize] });
    doc.fillColor(muted).font("Helvetica").fontSize(8).text("Scan at gate", qrTopX - 4, yTop + 104, {
      width: qrTopSize + 8,
      align: "center",
    });

    const ticketY = yTop + headerH + 12;
    const ticketH = 348;
    doc.roundedRect(x, ticketY, contentWidth, ticketH, 10).fillAndStroke("#FFFFFF", border);

    doc.fillColor(primary).font("Helvetica-Bold").fontSize(15).text("BOARDING PASS", x + 20, ticketY + 18);
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(9).text("PASSENGER", x + 20, ticketY + 42);
    doc.fillColor("#1F2933").font("Helvetica-Bold").fontSize(23).text(passengerName, x + 20, ticketY + 56, {
      width: contentWidth - 40,
      align: "left",
      ellipsis: true,
    });

    const routeY = ticketY + 106;
    const leftCodeX = x + 34;
    const leftCodeW = 180;
    const rightCodeW = 180;
    const rightCodeX = x + contentWidth - 34 - rightCodeW;
    const centerX = x + contentWidth / 2;

    doc.fillColor(primary).font("Helvetica-Bold").fontSize(11).text("FROM", leftCodeX + 58, routeY);
    doc.text("TO", rightCodeX + 76, routeY, { width: 30, align: "right" });
    doc.fillColor("#111827").font("Helvetica-Bold").fontSize(48).text(payload.flight.originAirportCode, leftCodeX, routeY + 14, {
      width: leftCodeW,
      align: "center",
    });
    doc.text(payload.flight.destinationAirportCode, rightCodeX, routeY + 14, { width: rightCodeW, align: "center" });
    drawPlaneIcon(doc, centerX, routeY + 45, 50, primary);
    doc.fillColor(muted).font("Helvetica").fontSize(11).text(routeCode, x + 20, routeY + 84, {
      width: contentWidth - 40,
      align: "center",
    });

    doc.moveTo(x + 16, routeY + 116).lineTo(x + contentWidth - 16, routeY + 116).strokeColor(border).lineWidth(1).stroke();

    const gridTop = routeY + 132;
    const colW = (contentWidth - 40) / 4;
    const row1 = [
      { label: "FLIGHT", value: payload.flight.flightNumber || "N/A" },
      { label: "DATE", value: fmt(departure).slice(0, 10) },
      { label: "DEPARTURE", value: fmt(departure).slice(11, 16) },
      { label: "ARRIVAL", value: fmt(arrival).slice(11, 16) },
    ];
    const row2 = [
      { label: "SEAT", value: payload.seat ? payload.seat.seatNumber : "N/A" },
      { label: "CLASS", value: payload.seat ? payload.seat.seatClass : "N/A" },
      { label: "STATUS", value: payload.booking.checkInStatus || "N/A" },
      { label: "BOARDING", value: fmt(boardingTime).slice(11, 16) },
    ];

    const drawRow = (items, y) => {
      items.forEach((item, i) => {
        const cx = x + 20 + i * colW;
        doc.fillColor(primary).font("Helvetica-Bold").fontSize(9).text(item.label, cx, y, { width: colW - 4 });
        doc.fillColor("#101828").font("Helvetica-Bold").fontSize(13).text(String(item.value), cx, y + 16, {
          width: colW - 4,
          ellipsis: true,
        });
      });
    };

    drawRow(row1, gridTop);
    drawRow(row2, gridTop + 56);

    const footerY = ticketY + ticketH + 14;
    doc.roundedRect(x, footerY, contentWidth, 100, 10).fillAndStroke(panel, border);
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(12).text("TRAVEL INFO", x + 18, footerY + 14);
    doc.fillColor(muted).font("Helvetica").fontSize(10).text(
      "Please arrive at the gate at least 30 minutes before departure with valid travel documents.",
      x + 18,
      footerY + 34,
      { width: contentWidth - 184 }
    );
    doc.text(`Booking reference: ${payload.booking.bookingReference}`, x + 18, footerY + 66, { width: 240 });

    const qrBottomSize = 76;
    const qrBottomX = x + contentWidth - qrBottomSize - 18;
    const qrBottomY = footerY + 12;
    doc.roundedRect(qrBottomX - 6, qrBottomY - 6, qrBottomSize + 12, qrBottomSize + 12, 8).fillAndStroke("#FFFFFF", border);
    doc.image(qrBuffer, qrBottomX, qrBottomY, { fit: [qrBottomSize, qrBottomSize] });

    doc.end();
  } catch (err) {
    return next(err);
  }
});

router.get("/boarding-pass/:id/offline", async (req, res, next) => {
  try {
    const payload = await buildBoardingPassPayload(req.params.id);
    if (!payload) {
      return res.status(404).json({ message: "Boarding pass not found" });
    }

    const offlineBundle = {
      generatedAt: new Date().toISOString(),
      boardingPass: toClientBoardingPassPayload(payload),
      syncHints: {
        syncEndpoint: "/api/sync",
        strategy: "Use the server-side check-in reference for refresh",
      },
    };

    return res.status(200).json(offlineBundle);
  } catch (err) {
    return next(err);
  }
});

router.post("/sync", async (req, res, next) => {
  try {
    const { boardingPassId, checkInId } = req.body || {};

    let resolvedBoardingPassId = boardingPassId || null;

    if (!resolvedBoardingPassId && checkInId) {
      const result = await db.query(
        `SELECT id
         FROM BOARDING_PASS
         WHERE "checkInId" = $1
         ORDER BY "issuedAt" DESC
         LIMIT 1`,
        [checkInId]
      );
      resolvedBoardingPassId = result.rows[0]?.id || null;
    }

    if (!resolvedBoardingPassId) {
      return res.status(400).json({ message: "boardingPassId or checkInId is required" });
    }

    const payload = await buildBoardingPassPayload(resolvedBoardingPassId);
    if (!payload) {
      return res.status(404).json({ message: "Boarding pass not found" });
    }

    return res.status(200).json({
      syncedAt: new Date().toISOString(),
      boardingPass: toClientBoardingPassPayload(payload),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
