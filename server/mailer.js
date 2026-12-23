import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import PDFDocument from "pdfkit";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EMAIL_OUTBOX_DIR = path.resolve(__dirname, "..", "data", "emails");

function ensureOutbox() {
  if (!fs.existsSync(EMAIL_OUTBOX_DIR)) {
    fs.mkdirSync(EMAIL_OUTBOX_DIR, { recursive: true });
  }
}

function createTransporter() {
  const host = process.env.SMTP_HOST || (process.env.GMAIL_USER ? "smtp.gmail.com" : "");
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER || process.env.GMAIL_USER || "";
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "";

  if (!host || !user || !pass) {
    return { transporter: null, from: process.env.MAIL_FROM || "CinePlus Tickets <tickets@cineplus.in>" };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return {
    transporter,
    from: process.env.MAIL_FROM || `CinePlus Tickets <${user}>`,
  };
}

function fmtInr(n) {
  return `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

function fmtInrAscii(n) {
  return `Rs. ${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

function fmtDateTime(iso) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return iso || "";
  }
}

/**
 * Generates a sleek downloadable PDF e-ticket saved inside data/emails/<bookingId>.pdf
 */
export function generateBookingTicketPdf({ user, booking, movie, theater, show }) {
  ensureOutbox();
  const safeId = String(booking.id).replace(/[^a-zA-Z0-9_-]/g, "_");
  const pdfPath = path.join(EMAIL_OUTBOX_DIR, `${safeId}.pdf`);
  const place = [theater?.name, theater?.area, theater?.city].filter(Boolean).join(" - ");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A5", margin: 32 });
    const stream = fs.createWriteStream(pdfPath);
    doc.pipe(stream);

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill("#0B0F19");
    doc.rect(0, 92, doc.page.width, 4).fill("#E11D48");

    doc.fillColor("#FECDD3").fontSize(9).font("Helvetica-Bold").text("BOOKING CONFIRMED  ·  E-TICKET", 32, 24);
    doc.fillColor("#FFFFFF").fontSize(22).font("Helvetica-Bold").text("CinePlus", 32, 38);
    doc.fillColor("#94A3B8").fontSize(10).font("Helvetica").text(`Booking ID: ${booking.id}`, 32, 66);

    // Movie & Venue Card
    let y = 118;
    doc.roundedRect(32, y, doc.page.width - 64, 148, 10).fillAndStroke("#F8FAFC", "#CBD5E1");
    doc.fillColor("#0F172A").fontSize(16).font("Helvetica-Bold").text(movie?.title || booking.movieTitle || "Movie", 48, y + 16, {
      width: doc.page.width - 96,
    });
    doc.fillColor("#475569").fontSize(9.5).font("Helvetica").text(
      `${movie?.language || ""}  |  ${movie?.format || ""}  |  ${movie?.rating || ""}`,
      48,
      y + 39
    );

    doc.fillColor("#334155").fontSize(10).font("Helvetica-Bold").text("Passenger / User:", 48, y + 62);
    doc.font("Helvetica").text(`${user?.name || "Customer"} (${user?.email || ""})`, 148, y + 62);

    doc.font("Helvetica-Bold").text("Venue / Place:", 48, y + 80);
    doc.font("Helvetica").text(`${place} (${show?.screenName || ""})`, 148, y + 80, { width: 205 });

    doc.font("Helvetica-Bold").text("Showtime:", 48, y + 102);
    doc.font("Helvetica").text(fmtDateTime(show?.startTime), 148, y + 102);

    doc.fillColor("#B45309").fontSize(11).font("Helvetica-Bold").text(`Seats: ${(booking.seats || []).join(", ")}`, 48, y + 123);

    // Price Breakdown
    y = 286;
    doc.fillColor("#0F172A").fontSize(12).font("Helvetica-Bold").text("Payment Summary", 32, y);
    y += 18;
    doc.moveTo(32, y).lineTo(doc.page.width - 32, y).strokeColor("#E2E8F0").stroke();
    y += 10;

    const row = (label, value, bold = false, color = "#334155") => {
      doc.fillColor(color).fontSize(10).font(bold ? "Helvetica-Bold" : "Helvetica").text(label, 32, y);
      doc.fillColor(color).text(value, 32, y, { width: doc.page.width - 64, align: "right" });
      y += 18;
    };

    row(`Base Ticket Fare (${(booking.seats || []).length} seat${(booking.seats || []).length === 1 ? "" : "s"})`, fmtInrAscii(booking.baseAmount));
    row(
      `Handling Fee${booking.isPrimePriorityDeal ? " (Prime Perk)" : ""}`,
      booking.handlingFee === 0 ? "Rs. 0 (Waived)" : fmtInrAscii(booking.handlingFee),
      false,
      booking.handlingFee === 0 ? "#059669" : "#334155"
    );
    row(`GST (${booking.gstRatePercent || 18}% Common for All)`, fmtInrAscii(booking.gstAmount), false, "#0284C7");

    doc.moveTo(32, y).lineTo(doc.page.width - 32, y).strokeColor("#CBD5E1").stroke();
    y += 8;
    row("Total Paid", fmtInrAscii(booking.totalPaid), true, "#E11D48");
    row(`Payment (${booking.paymentMethod || "Verified"})`, booking.paymentRef || "—", false, "#475569");

    // Policy footer box
    y += 8;
    doc.roundedRect(32, y, doc.page.width - 64, 68, 8).fill("#FFFBEB");
    doc.fillColor("#92400E").fontSize(8.5).font("Helvetica-Bold").text("Cancellation & Priority Policy", 44, y + 10);
    doc.fillColor("#78350F").fontSize(8).font("Helvetica").text(
      "Cancel allowed up to 30 mins before showtime. Tickets cancelled inside 30-60 mins go first to Rs. 200/month Prime Subscribers (Rs. 0 handling fee). Unclaimed priority seats open to General Users 15 mins before showtime. 18% GST applies uniformly.",
      44,
      y + 24,
      { width: doc.page.width - 88, lineGap: 2 }
    );

    doc.fillColor("#94A3B8").fontSize(7.5).text(
      "Generated by CinePlus Automated Ticketing System — Show this PDF at entry.",
      32,
      doc.page.height - 34,
      { width: doc.page.width - 64, align: "center" }
    );

    doc.end();
    stream.on("finish", () => resolve({ pdfPath, pdfUrl: `/api/emails/${safeId}/pdf`, filename: `CinePlus_Ticket_${safeId}.pdf` }));
    stream.on("error", reject);
  });
}

function buildBookingEmailHtml({ user, booking, movie, theater, show }) {
  const place = [theater?.name, theater?.area, theater?.city].filter(Boolean).join(" · ");
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>CinePlus Ticket ${booking.id}</title></head>
<body style="margin:0;padding:24px;background:#0b0f19;font-family:Segoe UI,Arial,sans-serif;color:#f1f5f9;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#131926;border:1px solid #1e293b;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="background:linear-gradient(135deg,#e11d48,#9f1239);padding:22px 26px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#fecdd3;text-transform:uppercase;">Booking Confirmed</div>
        <h1 style="margin:6px 0 0;font-size:24px;color:#ffffff;">CinePlus E-Ticket</h1>
        <div style="margin-top:4px;font-size:12px;color:#ffe4e6;">Booking ID: <strong>${booking.id}</strong> (PDF Ticket Attached)</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;">
        <p style="margin:0 0 14px;font-size:14px;color:#cbd5e1;">
          Hi <strong style="color:#ffffff;">${user?.name || "Movie Lover"}</strong>, your seats are locked and confirmed! Your downloadable <strong>PDF e-ticket</strong> is attached to this email.
        </p>

        <table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0f19;border:1px solid #1e293b;border-radius:14px;padding:16px;">
          <tr>
            <td style="padding:4px 0;font-size:18px;font-weight:800;color:#ffffff;">${movie?.title || booking.movieTitle}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#94a3b8;">${movie?.language || ""} · ${movie?.format || ""} · ${movie?.rating || ""}</td>
          </tr>
          <tr>
            <td style="padding:10px 0 2px;font-size:13px;color:#e2e8f0;"><strong>Venue:</strong> ${place} (${show?.screenName || ""})</td>
          </tr>
          <tr>
            <td style="padding:2px 0;font-size:13px;color:#e2e8f0;"><strong>Showtime:</strong> ${fmtDateTime(show?.startTime)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0 2px;font-size:14px;color:#fbbf24;"><strong>Seats:</strong> ${(booking.seats || []).join(", ")}</td>
          </tr>
        </table>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;font-size:13px;color:#cbd5e1;">
          <tr>
            <td style="padding:5px 0;">Base Ticket Fare</td>
            <td align="right" style="color:#ffffff;">${fmtInr(booking.baseAmount)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;">Handling Fee ${booking.isPrimePriorityDeal ? "(Prime Perk)" : ""}</td>
            <td align="right" style="color:${booking.handlingFee === 0 ? "#34d399" : "#ffffff"};font-weight:600;">${booking.handlingFee === 0 ? "₹0 (Waived)" : fmtInr(booking.handlingFee)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;">GST (${booking.gstRatePercent || 18}% Common)</td>
            <td align="right" style="color:#7dd3fc;">${fmtInr(booking.gstAmount)}</td>
          </tr>
          <tr>
            <td style="padding:10px 0 4px;border-top:1px solid #1e293b;font-size:15px;font-weight:800;color:#ffffff;">Total Paid</td>
            <td align="right" style="padding:10px 0 4px;border-top:1px solid #1e293b;font-size:15px;font-weight:800;color:#fb7185;">${fmtInr(booking.totalPaid)}</td>
          </tr>
          <tr>
            <td style="padding:2px 0;font-size:11px;color:#94a3b8;">Payment: ${booking.paymentMethod || "Verified"}</td>
            <td align="right" style="padding:2px 0;font-size:11px;color:#34d399;font-family:monospace;">${booking.paymentRef || ""}</td>
          </tr>
        </table>

        <div style="margin-top:18px;padding:12px 14px;background:#1e293b;border-radius:10px;font-size:11px;color:#cbd5e1;line-height:1.5;">
          <strong>Cancellation Policy:</strong> Cancel anytime up to <strong>30 minutes</strong> before showtime. Cancellations inside 30–60 mins go first to ₹200/mo Prime Members (₹0 handling fee); any unclaimed seats open to General Users in the last 15 mins. 18% GST applies uniformly.
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildGenericEmailHtml({ title, accentColor = "#f59e0b", greeting, bodyHtml }) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="margin:0;padding:24px;background:#0b0f19;font-family:Segoe UI,Arial,sans-serif;color:#f1f5f9;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#131926;border:1px solid #1e293b;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="background:#0f172a;border-bottom:2px solid ${accentColor};padding:20px 26px;">
        <h1 style="margin:0;font-size:20px;color:#ffffff;">${title}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 26px;font-size:14px;color:#cbd5e1;line-height:1.6;">
        <p style="margin:0 0 12px;">${greeting}</p>
        ${bodyHtml}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function dispatchEmail({ to, subject, html, text, previewId, attachments = [], pdfUrl = "" }) {
  ensureOutbox();
  const safeId = String(previewId || `mail_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
  const filePath = path.join(EMAIL_OUTBOX_DIR, `${safeId}.html`);
  fs.writeFileSync(filePath, html, "utf-8");

  const previewUrl = `/api/emails/${safeId}`;
  const { transporter, from } = createTransporter();

  if (!transporter) {
    console.log(`[MAIL PREVIEW] SMTP not configured. Saved ticket email for ${to} -> ${previewUrl}`);
    return {
      sent: false,
      mode: "preview",
      to,
      subject,
      previewUrl,
      pdfUrl,
      note: "Saved locally as HTML + PDF ticket preview (add GMAIL_APP_PASSWORD in .env to deliver to real inbox).",
    };
  }

  try {
    const info = await transporter.sendMail({ from, to, subject, text, html, attachments });
    console.log(`[MAIL SENT] ${subject} -> ${to} (messageId: ${info.messageId})`);
    return {
      sent: true,
      mode: "smtp",
      to,
      subject,
      messageId: info.messageId,
      previewUrl,
      pdfUrl,
      note: `Email delivered to ${to}.`,
    };
  } catch (err) {
    console.warn(`[MAIL ERROR] Failed SMTP send to ${to}: ${err.message}`);
    return {
      sent: false,
      mode: "preview_fallback",
      to,
      subject,
      previewUrl,
      pdfUrl,
      error: err.message,
      note: `SMTP send failed (${err.message}); email + PDF saved for preview.`,
    };
  }
}

export async function sendBookingTicketEmail({ user, booking, movie, theater, show }) {
  if (!user?.email) return { sent: false, mode: "skipped", note: "No email on user account." };
  let pdfInfo = null;
  try {
    pdfInfo = await generateBookingTicketPdf({ user, booking, movie, theater, show });
  } catch (err) {
    console.warn("[PDF ERROR]", err.message);
  }
  const html = buildBookingEmailHtml({ user, booking, movie, theater, show });
  const subject = `🎬 Ticket Confirmed: ${movie?.title || "Movie"} (${(booking.seats || []).join(", ")}) — ${booking.id}`;
  const text = `Hi ${user.name}, your CinePlus booking ${booking.id} for ${movie?.title} at ${theater?.name} (${show?.screenName}) is confirmed. Seats: ${(booking.seats || []).join(", ")}. Total Paid: ${fmtInr(booking.totalPaid)} (includes 18% common GST). PDF ticket attached.`;
  return dispatchEmail({
    to: user.email,
    subject,
    html,
    text,
    previewId: booking.id,
    pdfUrl: pdfInfo?.pdfUrl || "",
    attachments: pdfInfo ? [{ filename: pdfInfo.filename, path: pdfInfo.pdfPath }] : [],
  });
}

export async function sendCancellationEmail({ user, booking, movie, routedToPrime }) {
  if (!user?.email) return { sent: false, mode: "skipped" };
  const html = buildGenericEmailHtml({
    title: "Ticket Cancelled — CinePlus",
    accentColor: routedToPrime ? "#f59e0b" : "#e11d48",
    greeting: `Hi <strong style="color:#ffffff;">${user.name}</strong>,`,
    bodyHtml: `
      <p>Your booking <strong>${booking.id}</strong> for <strong>${movie?.title || "Movie"}</strong> (Seats: <strong>${(booking.seats || []).join(", ")}</strong>) has been cancelled.</p>
      <p>${
        routedToPrime
          ? "Because this cancellation happened near showtime, your seats were immediately routed to <strong>₹200/month Prime Subscribers</strong> with top priority (and any unclaimed seats open to General Users 15 mins before showtime)."
          : "Your seats have been released back to general availability."
      }</p>
      <p style="font-size:12px;color:#94a3b8;">Refundable ticket + 18% GST amount: <strong style="color:#34d399;">${fmtInr((booking.baseAmount || 0) + (booking.gstAmount || 0))}</strong></p>
    `,
  });
  return dispatchEmail({
    to: user.email,
    subject: `Cancellation Confirmed: ${booking.id} — ${movie?.title || "CinePlus"}`,
    html,
    text: `Your booking ${booking.id} for ${movie?.title} has been cancelled.`,
    previewId: `cancel_${booking.id}`,
  });
}

export async function sendPrimeActivationEmail({ user }) {
  if (!user?.email) return { sent: false, mode: "skipped" };
  const html = buildGenericEmailHtml({
    title: "Welcome to CinePlus Prime (₹200/month)",
    accentColor: "#f59e0b",
    greeting: `Hi <strong style="color:#ffffff;">${user.name}</strong>,`,
    bodyHtml: `
      <p>Your <strong>CinePlus Prime Pass (₹200/month)</strong> is now active!</p>
      <ul style="padding-left:18px;color:#e2e8f0;">
        <li>Top priority on tickets cancelled in the <strong>30–60m</strong> and urgent <strong>15–30m</strong> windows.</li>
        <li><strong>₹0 handling fee</strong> on Prime Priority cancelled seats.</li>
        <li>Note: <strong>18% GST</strong> remains common for all users.</li>
      </ul>
      <p style="font-size:12px;color:#94a3b8;">Payment Ref: <strong style="color:#34d399;">${user.subscription?.paymentRef || ""}</strong></p>
    `,
  });
  return dispatchEmail({
    to: user.email,
    subject: "👑 CinePlus Prime Pass Activated (₹200/month)",
    html,
    text: `Hi ${user.name}, your CinePlus Prime Pass (₹200/month) is now active.`,
    previewId: `prime_${user.id}_${Date.now()}`,
  });
}

export function getSavedEmailHtml(previewId) {
  const safeId = String(previewId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filePath = path.join(EMAIL_OUTBOX_DIR, `${safeId}.html`);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, "utf-8");
}

export function getSavedTicketPdfPath(previewId) {
  const safeId = String(previewId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filePath = path.join(EMAIL_OUTBOX_DIR, `${safeId}.pdf`);
  if (!fs.existsSync(filePath)) return null;
  return filePath;
}
