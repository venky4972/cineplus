import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { fileURLToPath } from "url";
import { store, ALL_SEATS, DEFAULT_ROWS, DEFAULT_COLS } from "./store.js";
import {
  PRIME_PLAN_PRICE_INR,
  GST_RATE,
  calculateBookingQuote,
  getCancellationPolicy,
  getPriorityStage,
  isSubscriptionActive,
  getMinutesUntilShow,
} from "./pricing.js";
import {
  sendBookingTicketEmail,
  sendCancellationEmail,
  sendPrimeActivationEmail,
  getSavedEmailHtml,
  getSavedTicketPdfPath,
} from "./mailer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT_DIR, ".env");
if (fs.existsSync(ENV_PATH)) {
  for (const line of fs.readFileSync(ENV_PATH, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || "cineplus_dev_jwt_secret_2026_change_in_prod";
const HIDDEN_ADMIN_SLUG = process.env.HIDDEN_ADMIN_SLUG || "ops-vault-9f3a7c21";
const ADMIN_MASTER_KEY = process.env.ADMIN_MASTER_KEY || "cineplus-admin-2026";
const SEAT_LOCK_TTL_MS = 5 * 60 * 1000; // 5-minute atomic hold

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true, credentials: true } });

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use("/posters", express.static(path.join(PUBLIC_DIR, "posters")));

// In-memory atomic seat locks (Redis SET NX EX equivalent with zero external dependency)
// Structure: Map<showId, Map<seatId, { userId, userName, expiresAt }>>
const seatLocks = new Map();

function getShowLockMap(showId) {
  if (!seatLocks.has(showId)) seatLocks.set(showId, new Map());
  return seatLocks.get(showId);
}

function getActiveLocksObject(showId) {
  const now = Date.now();
  const map = seatLocks.get(showId);
  const obj = {};
  if (!map) return obj;
  for (const [seatId, lock] of map.entries()) {
    if (lock.expiresAt > now) {
      obj[seatId] = lock;
    } else {
      map.delete(seatId);
    }
  }
  return obj;
}

function releaseUserLocks(showId, seatIds, userId) {
  const map = seatLocks.get(showId);
  if (!map) return [];
  const released = [];
  for (const seatId of seatIds) {
    const existing = map.get(seatId);
    if (existing && (!userId || existing.userId === userId)) {
      map.delete(seatId);
      released.push(seatId);
    }
  }
  return released;
}

function acquireLocksAtomic(showId, seatIds, user) {
  const now = Date.now();
  const map = getShowLockMap(showId);
  const show = store.data.shows.find((s) => s.id === showId);
  if (!show) return { ok: false, error: "Show not found." };

  const availability = store.computeShowAvailability(show, getActiveLocksObject(showId));
  const bookedSet = new Set(availability.bookedSeats);
  const blockedSet = new Set(availability.blockedSeats);
  const isPrime = isSubscriptionActive(user, now);

  // Check if any requested seat is unavailable or reserved for Prime members
  for (const seatId of seatIds) {
    if (!ALL_SEATS.includes(seatId)) {
      return { ok: false, error: `Invalid seat ${seatId}.` };
    }
    if (bookedSet.has(seatId)) {
      return { ok: false, error: `Seat ${seatId} is already booked.` };
    }
    if (blockedSet.has(seatId)) {
      return { ok: false, error: `Seat ${seatId} is currently held unavailable by theater ops.` };
    }
    if (show.primePriorityPool?.[seatId]) {
      const stage = getPriorityStage(show.startTime, now);
      if (stage === "PRIME_TOP_PRIORITY" && !isPrime) {
        return {
          ok: false,
          error: `Seat ${seatId} is reserved for Top Priority ₹200/month Prime Subscribers until 15 mins before showtime. General Users get 2nd priority access in the last 15 mins!`,
          requiresPrime: true,
        };
      }
    }
    const existing = map.get(seatId);
    if (existing && existing.expiresAt > now && existing.userId !== user.id) {
      return {
        ok: false,
        error: `Seat ${seatId} is temporarily held by another customer.`,
      };
    }
  }

  // Enforce Admin seat availability cap
  const currentUserOtherLocked = [...map.entries()].filter(
    ([sId, l]) => l.userId === user.id && l.expiresAt > now && !seatIds.includes(sId)
  ).length;
  const requestedTotal = seatIds.length + currentUserOtherLocked;
  if (requestedTotal > availability.availableCount && availability.isCapRestricted) {
    return {
      ok: false,
      error: `Booking availability limit reached. Only ${availability.availableCount} seat(s) remain open for this show.`,
    };
  }

  // Acquire all locks atomically
  const expiresAt = now + SEAT_LOCK_TTL_MS;
  for (const seatId of seatIds) {
    map.set(seatId, {
      userId: user.id,
      userName: user.name,
      expiresAt,
    });
  }
  return { ok: true, expiresAt, seats: seatIds };
}

// Sweep expired locks every 2 seconds and broadcast releases
setInterval(() => {
  const now = Date.now();
  for (const [showId, map] of seatLocks.entries()) {
    const expired = [];
    for (const [seatId, lock] of map.entries()) {
      if (lock.expiresAt <= now) {
        map.delete(seatId);
        expired.push(seatId);
      }
    }
    if (expired.length > 0) {
      io.to(`show:${showId}`).emit("seats:released", { showId, seatIds: expired, reason: "expired" });
    }
  }
}, 2000);

// Auto-refresh stale showtimes every 10 minutes so the app never shows all-"Started" shows next day
setInterval(() => {
  if (store.refreshStaleScheduleIfNeeded()) {
    io.emit("catalog:updated", { refreshed: true });
  }
}, 10 * 60 * 1000);

// ---------- Auth Middleware ----------

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
}

function getOptionalUser(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    return store.data.users.find((u) => u.id === payload.userId) || null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = getOptionalUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in to continue." });
  req.user = user;
  next();
}

// Hidden Admin Guard — returns 404 (not 403) on invalid slug or keys so probes can't discover the route
function verifyHiddenAdmin(req, res, next) {
  const slug = req.params.adminSlug;
  if (!slug || slug !== HIDDEN_ADMIN_SLUG) {
    return res.status(404).json({ error: "Not Found" });
  }
  const masterKey = req.headers["x-admin-master-key"];
  if (masterKey !== ADMIN_MASTER_KEY) {
    return res.status(404).json({ error: "Not Found" });
  }
  const user = getOptionalUser(req);
  if (!user || user.role !== "ADMIN") {
    return res.status(404).json({ error: "Not Found" });
  }
  req.adminUser = user;
  next();
}

// ---------- Helpers ----------

function enrichShow(show) {
  const movie = store.data.movies.find((m) => m.id === show.movieId);
  const theater = store.data.theaters.find((t) => t.id === show.theaterId);
  const availability = store.computeShowAvailability(show, getActiveLocksObject(show.id));
  const policy = getCancellationPolicy(show.startTime);
  return {
    ...show,
    movieTitle: movie?.title || "Unknown Movie",
    theaterName: theater?.name || "Unknown Theater",
    theaterArea: theater?.area || "",
    theaterCity: theater?.city || "",
    theaterAddress: theater?.address || "",
    availability,
    cancellationPolicy: policy,
  };
}

function broadcastShowUpdate(show) {
  const enriched = enrichShow(show);
  io.to(`show:${show.id}`).emit("show:availability_updated", enriched);
  io.emit("catalog:updated", { showId: show.id });
}

function performCancellation(booking, { isAdminOverride = false } = {}) {
  const show = store.data.shows.find((s) => s.id === booking.showId);
  if (!show) return { ok: false, status: 404, error: "Show not found." };
  if (booking.status === "CANCELLED") {
    return { ok: false, status: 400, error: "This booking is already cancelled." };
  }

  const now = Date.now();
  const policy = getCancellationPolicy(show.startTime, now);

  if (!isAdminOverride && !policy.canSelfCancel) {
    return {
      ok: false,
      status: 400,
      error:
        policy.window === "STARTED"
          ? "Show has already started. Cancellation is no longer allowed."
          : "Self-service cancellation closes 30 minutes before showtime. In the last 30 mins, only urgent ops releases route directly to Prime Members.",
    };
  }

  const movie = store.data.movies.find((m) => m.id === show.movieId);
  const theater = store.data.theaters.find((t) => t.id === show.theaterId);

  // Route to Prime Priority Pool if cancelled in 30–60 min window OR in last 30 mins (admin/emergency release)
  const routeToPrime =
    policy.window === "PRIORITY_30_60" ||
    policy.window === "LAST_30" ||
    policy.window === "LAST_15";

  booking.status = "CANCELLED";
  booking.cancelledAt = new Date(now).toISOString();
  booking.routedToPrimePriority = routeToPrime;
  booking.cancellationWindow = policy.window;
  booking.cancelledByAdmin = Boolean(isAdminOverride);

  // Release any lingering locks on these seats
  releaseUserLocks(show.id, booking.seats, null);

  let alertNotification = null;
  if (routeToPrime) {
    if (!show.primePriorityPool) show.primePriorityPool = {};
    const windowLabel =
      policy.window === "LAST_30"
        ? `Urgent release (${policy.minsLeft}m before showtime)`
        : `Cancelled ${policy.minsLeft}m before showtime (30–60m priority window)`;

    for (const seat of booking.seats) {
      show.primePriorityPool[seat] = {
        cancelledByBookingId: booking.id,
        cancelledAt: new Date(now).toISOString(),
        expiresAt: show.startTime,
        windowType: policy.window,
        reason: windowLabel,
      };
    }

    alertNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: "PRIME_PRIORITY_RELEASE",
      showId: show.id,
      movieTitle: movie?.title || "Movie",
      theaterName: theater?.name || "Theater",
      seats: booking.seats,
      windowType: policy.window,
      minutesLeft: policy.minsLeft,
      message: `${
        policy.window === "LAST_30" ? "LAST 30-MIN PRIORITY" : "PRIME PRIORITY (30–60m)"
      }: Seat(s) ${booking.seats.join(", ")} for ${movie?.title || "Movie"} just opened! Claim first with ₹0 Handling Fee (18% GST common).`,
      createdAt: new Date(now).toISOString(),
    };
    store.data.notifications.unshift(alertNotification);
    if (store.data.notifications.length > 30) {
      store.data.notifications = store.data.notifications.slice(0, 30);
    }

    // Notify all active Prime subscribers in real time!
    const activePrimeUsers = store.data.users.filter((u) => isSubscriptionActive(u, now));
    activePrimeUsers.forEach((u) => {
      io.to(`user:${u.id}`).emit("alert:prime_priority_seats", alertNotification);
    });
    // Also broadcast a general pool update event so non-prime viewers see seats flipped to Prime Priority
    io.to(`show:${show.id}`).emit("seats:freed", {
      showId: show.id,
      seatIds: booking.seats,
      routedToPrimePriority: true,
      windowType: policy.window,
    });
  } else {
    io.to(`show:${show.id}`).emit("seats:freed", {
      showId: show.id,
      seatIds: booking.seats,
      routedToPrimePriority: false,
      windowType: policy.window,
    });
  }

  store.save();
  broadcastShowUpdate(show);

  return {
    ok: true,
    booking,
    routedToPrimePriority: routeToPrime,
    windowType: policy.window,
    alertNotification,
    refundSummary: {
      ticketRefundAmount: booking.baseAmount + booking.gstAmount,
      handlingFeeRetained: routeToPrime ? booking.handlingFee : 0,
      note: routeToPrime
        ? "Cancelled in Prime Priority window — seats pushed immediately to ₹200/month Prime Members."
        : "Standard cancellation — seats returned immediately to general availability.",
    },
  };
}

// ---------- Public & Auth APIs ----------

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "CinePlus",
    primePlanPriceInr: PRIME_PLAN_PRICE_INR,
    gstRatePercent: Math.round(GST_RATE * 100),
    time: new Date().toISOString(),
  });
});

app.get("/api/demo-accounts", (_req, res) => {
  const demoUsers = store.data.users
    .filter((u) => u.role === "USER")
    .map((u) => {
      const safe = store.sanitizeUser(u);
      return {
        id: safe.id,
        name: safe.name,
        email: safe.email,
        isPrime: safe.isPrime,
        label: safe.isPrime ? "Prime Member (₹200/mo)" : "General User",
      };
    });
  res.json({ accounts: demoUsers });
});

app.post("/api/auth/register", (req, res) => {
  const { name, email, phone, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }
  const normalized = String(email).trim().toLowerCase();
  if (store.data.users.some((u) => u.email === normalized)) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }
  const user = {
    id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(name).trim(),
    email: normalized,
    phone: String(phone || "").trim(),
    passwordHash: bcrypt.hashSync(String(password), 10),
    role: "USER",
    subscription: null,
    createdAt: new Date().toISOString(),
  };
  store.data.users.push(user);
  store.save();
  res.status(201).json({
    token: signToken(user),
    user: store.sanitizeUser(user),
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const normalized = String(email || "").trim().toLowerCase();
  const user = store.data.users.find((u) => u.email === normalized);
  if (!user || !bcrypt.compareSync(String(password || ""), user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  res.json({
    token: signToken(user),
    user: store.sanitizeUser(user),
  });
});

app.post("/api/auth/demo-switch", (req, res) => {
  const { userId } = req.body || {};
  const user = store.data.users.find((u) => u.id === userId && u.role === "USER");
  if (!user) return res.status(404).json({ error: "Demo account not found." });
  res.json({
    token: signToken(user),
    user: store.sanitizeUser(user),
  });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: store.sanitizeUser(req.user) });
});

// Public catalog & pricing settings
app.get("/api/catalog", (_req, res) => {
  const movies = store.data.movies;
  const theaters = store.data.theaters;
  const shows = store.data.shows.map(enrichShow);
  const primeAlerts = store.data.notifications.slice(0, 10);
  res.json({
    movies,
    theaters,
    shows,
    settings: store.data.settings,
    seatLayout: { rows: DEFAULT_ROWS, cols: DEFAULT_COLS },
    primeAlerts,
  });
});

app.get("/api/shows/:showId", (req, res) => {
  const show = store.data.shows.find((s) => s.id === req.params.showId);
  if (!show) return res.status(404).json({ error: "Show not found." });
  const movie = store.data.movies.find((m) => m.id === show.movieId);
  const theater = store.data.theaters.find((t) => t.id === show.theaterId);
  res.json({
    show: enrichShow(show),
    movie,
    theater,
    settings: store.data.settings,
    seatLayout: { rows: DEFAULT_ROWS, cols: DEFAULT_COLS },
  });
});

// Live notifications for Prime Priority seats
app.get("/api/alerts/prime", (req, res) => {
  const now = Date.now();
  const activePriorityShows = store.data.shows
    .map(enrichShow)
    .filter((s) => s.availability.prioritySeatCount > 0 && new Date(s.startTime).getTime() > now);
  res.json({
    notifications: store.data.notifications.slice(0, 15),
    activePriorityShows,
  });
});

// Quote endpoint — computes transparent Handling Fee & Common 18% GST
app.post("/api/bookings/quote", (req, res) => {
  const user = getOptionalUser(req);
  const { showId, seatIds, promoCode } = req.body || {};
  const show = store.data.shows.find((s) => s.id === showId);
  if (!show) return res.status(404).json({ error: "Show not found." });
  store.cleanupExpiredPrioritySeats(show);
  const quote = calculateBookingQuote({
    show,
    user,
    seatIds: seatIds || [],
    primePriorityPool: show.primePriorityPool || {},
    settings: store.data.settings,
    promoCode: promoCode || "",
  });
  res.json(quote);
});

// Lock / release seats over REST (mirrors Socket.IO so both channels stay consistent)
app.post("/api/shows/:showId/lock", requireAuth, (req, res) => {
  const { seatIds } = req.body || {};
  const result = acquireLocksAtomic(req.params.showId, seatIds || [], req.user);
  if (!result.ok) return res.status(result.requiresPrime ? 403 : 409).json(result);
  io.to(`show:${req.params.showId}`).emit("seats:locked", {
    showId: req.params.showId,
    seatIds: result.seats,
    userId: req.user.id,
    userName: req.user.name,
    expiresAt: result.expiresAt,
  });
  res.json(result);
});

app.post("/api/shows/:showId/release", requireAuth, (req, res) => {
  const { seatIds } = req.body || {};
  const released = releaseUserLocks(req.params.showId, seatIds || [], req.user.id);
  if (released.length > 0) {
    io.to(`show:${req.params.showId}`).emit("seats:released", {
      showId: req.params.showId,
      seatIds: released,
    });
  }
  res.json({ ok: true, released });
});

// Confirm booking
app.post("/api/bookings/confirm", requireAuth, async (req, res) => {
  const { showId, seatIds, promoCode, paymentMethod, paymentRef } = req.body || {};
  if (!Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: "Select at least one seat to book." });
  }
  const show = store.data.shows.find((s) => s.id === showId);
  if (!show) return res.status(404).json({ error: "Show not found." });

  if (getMinutesUntilShow(show.startTime) <= 0) {
    return res.status(400).json({ error: "This show has already started." });
  }

  // Acquire atomic locks right before committing
  const lockRes = acquireLocksAtomic(showId, seatIds, req.user);
  if (!lockRes.ok) {
    return res.status(lockRes.requiresPrime ? 403 : 409).json(lockRes);
  }

  // Final availability double-check
  const booked = new Set(store.getShowBookedSeats(showId));
  if (seatIds.some((s) => booked.has(s))) {
    return res.status(409).json({ error: "One or more selected seats were just booked." });
  }

  const quote = calculateBookingQuote({
    show,
    user: req.user,
    seatIds,
    primePriorityPool: show.primePriorityPool || {},
    settings: store.data.settings,
    promoCode: promoCode || "",
  });

  const booking = {
    id: `CP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    userId: req.user.id,
    showId,
    seats: [...seatIds],
    baseAmount: quote.baseAmount,
    handlingFeeBeforeDiscount: quote.handlingFeeBeforeDiscount,
    handlingFee: quote.handlingFee,
    handlingFeeDiscount: quote.handlingFeeDiscount,
    handlingReason: quote.handlingReason,
    gstRatePercent: quote.gstRatePercent,
    gstAmount: quote.gstAmount,
    totalPaid: quote.totalPayable,
    isPrimeMember: quote.isPrimeMember,
    isPrimePriorityDeal: quote.isPrimePriorityDeal,
    promoCode: quote.promoCode,
    paymentMethod: paymentMethod || "UPI / Card (Demo)",
    paymentRef: paymentRef || `pay_CP${Date.now().toString(36).toUpperCase()}`,
    status: "CONFIRMED",
    cancelledAt: null,
    createdAt: new Date().toISOString(),
  };

  store.data.bookings.unshift(booking);

  // Consume claimed Prime Priority pool flags
  if (show.primePriorityPool) {
    for (const s of seatIds) {
      delete show.primePriorityPool[s];
    }
  }
  store.save();

  // Clear seat locks & broadcast
  releaseUserLocks(showId, seatIds, req.user.id);
  io.to(`show:${showId}`).emit("seats:booked", { showId, seatIds });
  broadcastShowUpdate(show);

  const movie = store.data.movies.find((m) => m.id === show.movieId);
  const theater = store.data.theaters.find((t) => t.id === show.theaterId);

  const emailStatus = await sendBookingTicketEmail({
    user: req.user,
    booking,
    movie,
    theater,
    show,
  });

  res.status(201).json({
    booking: {
      ...booking,
      movieTitle: movie?.title,
      posterPath: movie?.posterPath,
      theaterName: theater?.name,
      screenName: show.screenName,
      startTime: show.startTime,
      emailStatus,
    },
    quote,
  });
});

// Preview saved HTML email copy or download attached PDF e-ticket
app.get("/api/emails/:previewId", (req, res) => {
  const html = getSavedEmailHtml(req.params.previewId);
  if (!html) return res.status(404).send("Email preview not found.");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});

app.get("/api/emails/:previewId/pdf", (req, res) => {
  const pdfPath = getSavedTicketPdfPath(req.params.previewId);
  if (!pdfPath) return res.status(404).send("PDF ticket not found.");
  res.download(pdfPath, `CinePlus_Ticket_${req.params.previewId}.pdf`);
});

// User bookings list
app.get("/api/bookings/mine", requireAuth, (req, res) => {
  const list = store.data.bookings
    .filter((b) => b.userId === req.user.id)
    .map((b) => {
      const show = store.data.shows.find((s) => s.id === b.showId);
      const movie = show ? store.data.movies.find((m) => m.id === show.movieId) : null;
      const theater = show ? store.data.theaters.find((t) => t.id === show.theaterId) : null;
      return {
        ...b,
        movieTitle: movie?.title || "Movie",
        posterPath: movie?.posterPath || "",
        theaterName: theater?.name || "Theater",
        screenName: show?.screenName || "",
        startTime: show?.startTime || "",
        cancellationPolicy: show ? getCancellationPolicy(show.startTime) : null,
      };
    });
  res.json({ bookings: list });
});

// User cancels booking (allowed until 30 mins before showtime!)
app.post("/api/bookings/:bookingId/cancel", requireAuth, async (req, res) => {
  const booking = store.data.bookings.find((b) => b.id === req.params.bookingId);
  if (!booking) return res.status(404).json({ error: "Booking not found." });
  if (booking.userId !== req.user.id && req.user.role !== "ADMIN") {
    return res.status(403).json({ error: "You can only cancel your own bookings." });
  }
  const result = performCancellation(booking, { isAdminOverride: false });
  if (!result.ok) return res.status(result.status).json({ error: result.error });

  const owner = store.data.users.find((u) => u.id === booking.userId);
  const show = store.data.shows.find((s) => s.id === booking.showId);
  const movie = show ? store.data.movies.find((m) => m.id === show.movieId) : null;
  const emailStatus = await sendCancellationEmail({
    user: owner,
    booking,
    movie,
    routedToPrime: result.routedToPrimePriority,
  });
  res.json({ ...result, emailStatus });
});

// Subscription — ₹200 / month Prime Membership
app.post("/api/subscriptions/activate", requireAuth, async (req, res) => {
  const { paymentMethod, paymentRef } = req.body || {};
  const now = Date.now();
  const periodEnd = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  req.user.subscription = {
    status: "ACTIVE",
    planName: "CinePlus Prime Pass",
    planPriceInr: PRIME_PLAN_PRICE_INR,
    paymentMethod: paymentMethod || "UPI (Demo)",
    paymentRef: paymentRef || `pay_PRIME_${Date.now().toString(36).toUpperCase()}`,
    currentPeriodStart: new Date(now).toISOString(),
    currentPeriodEnd: periodEnd,
    razorpaySubId: `sub_prime_${Date.now()}`,
  };
  store.save();
  const emailStatus = await sendPrimeActivationEmail({ user: req.user });
  res.json({
    user: store.sanitizeUser(req.user),
    emailStatus,
    message: "CinePlus Prime Membership (₹200/month) activated! You now get priority alerts & ₹0 handling fee on cancelled priority seats (18% GST common).",
  });
});

app.post("/api/subscriptions/cancel", requireAuth, (req, res) => {
  if (req.user.subscription) {
    req.user.subscription.status = "CANCELLED";
    store.save();
  }
  res.json({
    user: store.sanitizeUser(req.user),
    message: "Prime Membership cancelled. You are now on the General User plan.",
  });
});

// ---------- Hidden Admin Operations Gate ----------
// Route: /api/internal-gate/:adminSlug/*
// Requires: valid slug + x-admin-master-key header + ADMIN role JWT (otherwise 404!)

const adminRouter = express.Router({ mergeParams: true });
adminRouter.use(verifyHiddenAdmin);

adminRouter.get("/dashboard", (_req, res) => {
  const now = Date.now();
  const confirmed = store.data.bookings.filter((b) => b.status === "CONFIRMED");
  const cancelled = store.data.bookings.filter((b) => b.status === "CANCELLED");
  const primeUsers = store.data.users.filter((u) => isSubscriptionActive(u, now));
  const totalRevenue = confirmed.reduce((s, b) => s + b.totalPaid, 0);
  const totalGstCollected = confirmed.reduce((s, b) => s + b.gstAmount, 0);
  const totalHandlingCollected = confirmed.reduce((s, b) => s + b.handlingFee, 0);
  const totalHandlingWaived = confirmed.reduce((s, b) => s + (b.handlingFeeDiscount || 0), 0);
  const primeRecoveredBookings = confirmed.filter((b) => b.isPrimePriorityDeal).length;

  const shows = store.data.shows.map(enrichShow);
  const recentBookings = store.data.bookings.slice(0, 20).map((b) => {
    const user = store.data.users.find((u) => u.id === b.userId);
    const show = store.data.shows.find((s) => s.id === b.showId);
    const movie = show ? store.data.movies.find((m) => m.id === show.movieId) : null;
    return {
      ...b,
      customerName: user?.name || "Customer",
      customerEmail: user?.email || "",
      movieTitle: movie?.title || "Movie",
      startTime: show?.startTime || "",
      cancellationPolicy: show ? getCancellationPolicy(show.startTime) : null,
    };
  });

  res.json({
    metrics: {
      totalRevenue,
      totalGstCollected,
      totalHandlingCollected,
      totalHandlingWaived,
      confirmedBookings: confirmed.length,
      cancelledBookings: cancelled.length,
      activePrimeMembers: primeUsers.length,
      primeRecoveredBookings,
      subscriptionMrr: primeUsers.length * PRIME_PLAN_PRICE_INR,
    },
    settings: store.data.settings,
    movies: store.data.movies,
    theaters: store.data.theaters,
    shows,
    recentBookings,
  });
});

// Update Handling Fee Settings (GST stays locked at 18% common for all!)
adminRouter.put("/settings", (req, res) => {
  const {
    standardHandlingFeePerSeat,
    commonUserFeeReductionPerSeat,
    primeRegularHandlingFeePerSeat,
  } = req.body || {};

  const stdFee = Math.max(0, Math.min(100, Number(standardHandlingFeePerSeat ?? store.data.settings.standardHandlingFeePerSeat)));
  const commonRed = Math.max(0, Math.min(stdFee, Number(commonUserFeeReductionPerSeat ?? store.data.settings.commonUserFeeReductionPerSeat)));
  const primeReg = Math.max(0, Math.min(stdFee, Number(primeRegularHandlingFeePerSeat ?? store.data.settings.primeRegularHandlingFeePerSeat)));

  store.data.settings = {
    ...store.data.settings,
    standardHandlingFeePerSeat: stdFee,
    commonUserFeeReductionPerSeat: commonRed,
    primeRegularHandlingFeePerSeat: primeReg,
    gstRatePercent: 18, // Immutable: common for BOTH General & Prime users
    primePlanPriceInr: PRIME_PLAN_PRICE_INR,
  };
  store.save();
  io.emit("pricing:updated", store.data.settings);
  res.json({ settings: store.data.settings, message: "Handling fee rules updated. GST remains 18% common for all users." });
});

// Reduce / update seat booking availability (cap + individual blocked seats)
adminRouter.put("/shows/:showId/availability", (req, res) => {
  const show = store.data.shows.find((s) => s.id === req.params.showId);
  if (!show) return res.status(404).json({ error: "Show not found." });

  const { availabilityCap, blockedSeats } = req.body || {};
  if (typeof availabilityCap === "number") {
    show.availabilityCap = Math.max(0, Math.min(ALL_SEATS.length, Math.round(availabilityCap)));
  }
  if (Array.isArray(blockedSeats)) {
    const booked = new Set(store.getShowBookedSeats(show.id));
    show.blockedSeats = [...new Set(blockedSeats.filter((s) => ALL_SEATS.includes(s) && !booked.has(s)))];
  }
  store.save();
  broadcastShowUpdate(show);
  res.json({ show: enrichShow(show), message: "Show seat availability updated live." });
});

// Shift showtime to quickly test >60m, 30–60m, and <30m cancellation windows
adminRouter.put("/shows/:showId/time", (req, res) => {
  const show = store.data.shows.find((s) => s.id === req.params.showId);
  if (!show) return res.status(404).json({ error: "Show not found." });
  const { minutesFromNow } = req.body || {};
  const mins = Number(minutesFromNow);
  if (Number.isNaN(mins) || mins < 5 || mins > 2880) {
    return res.status(400).json({ error: "minutesFromNow must be between 5 and 2880." });
  }
  const newStartIso = new Date(Date.now() + mins * 60 * 1000).toISOString();
  show.startTime = newStartIso;
  if (show.primePriorityPool) {
    Object.values(show.primePriorityPool).forEach((entry) => {
      entry.expiresAt = newStartIso;
    });
  }
  store.save();
  broadcastShowUpdate(show);
  res.json({ show: enrichShow(show), message: `Showtime moved to ${mins} mins from now.` });
});

// Admin urgent release / cancellation (including inside the last 30 mins -> routes to Prime Priority!)
adminRouter.post("/bookings/:bookingId/emergency-cancel", (req, res) => {
  const booking = store.data.bookings.find((b) => b.id === req.params.bookingId);
  if (!booking) return res.status(404).json({ error: "Booking not found." });
  const result = performCancellation(booking, { isAdminOverride: true });
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  res.json(result);
});

// Create Movie
adminRouter.post("/movies", (req, res) => {
  const { title, genre, language, durationMin, rating, synopsis, format } = req.body || {};
  if (!title) return res.status(400).json({ error: "Movie title is required." });
  const movie = {
    id: `mov_${Date.now()}`,
    title: String(title).trim(),
    tagline: "Now showing exclusively in CinePlus.",
    genre: genre || "Drama / Thriller",
    language: language || "English",
    format: format || "IMAX 2D",
    durationMin: Number(durationMin || 135),
    rating: rating || "UA",
    imdb: 8.4,
    releaseDate: new Date().toISOString().slice(0, 10),
    director: "Featured Director",
    cast: ["Lead Star", "Co-Star"],
    synopsis: synopsis || "A newly scheduled theatrical feature available for live booking.",
    posterPath: "/posters/solaris-horizon.jpg",
    accentColor: "#e11d48",
  };
  store.data.movies.unshift(movie);
  store.save();
  io.emit("catalog:updated", { movieId: movie.id });
  res.status(201).json({ movie });
});

// Create Theater / Venue Place
adminRouter.post("/theaters", (req, res) => {
  const { name, area, city, address, amenities } = req.body || {};
  if (!name || !city) {
    return res.status(400).json({ error: "Place/theater name and city are required." });
  }
  const theater = {
    id: `th_${Date.now()}`,
    name: String(name).trim(),
    area: String(area || "").trim(),
    city: String(city).trim(),
    address: String(address || "").trim(),
    amenities: Array.isArray(amenities) && amenities.length > 0
      ? amenities
      : ["Dolby Atmos", "4K Projection"],
  };
  store.data.theaters.push(theater);
  store.save();
  io.emit("catalog:updated", { theaterId: theater.id });
  res.status(201).json({
    theater,
    message: `Added place "${theater.name}" (${[theater.area, theater.city].filter(Boolean).join(", ")}).`,
  });
});

// Create Showtime (supports exact date/time OR minutesFromNow)
adminRouter.post("/shows", (req, res) => {
  const { movieId, theaterId, screenName, startTime, minutesFromNow, basePrice, availabilityCap } = req.body || {};
  const movie = store.data.movies.find((m) => m.id === movieId);
  const theater = store.data.theaters.find((t) => t.id === theaterId);
  if (!movie || !theater) {
    return res.status(400).json({ error: "Valid movie and theater place are required." });
  }

  let parsedStart;
  if (startTime) {
    const dt = new Date(startTime);
    if (Number.isNaN(dt.getTime())) {
      return res.status(400).json({ error: "Invalid show date/time provided." });
    }
    if (dt.getTime() <= Date.now()) {
      return res.status(400).json({ error: "Show timing must be in the future." });
    }
    parsedStart = dt.toISOString();
  } else {
    parsedStart = new Date(Date.now() + Number(minutesFromNow || 90) * 60 * 1000).toISOString();
  }

  const show = {
    id: `show_${Date.now()}`,
    movieId,
    theaterId,
    screenName: screenName || "Audi 1 — Digital",
    startTime: parsedStart,
    basePrice: Math.max(50, Number(basePrice || 240)),
    availabilityCap: Math.max(0, Math.min(ALL_SEATS.length, Number(availabilityCap ?? ALL_SEATS.length))),
    blockedSeats: [],
    primePriorityPool: {},
  };
  store.data.shows.push(show);
  store.save();
  broadcastShowUpdate(show);
  res.status(201).json({
    show: enrichShow(show),
    message: `Show timing added for ${movie.title} at ${theater.name}.`,
  });
});

// Reset demo database
adminRouter.post("/reset-demo", (_req, res) => {
  seatLocks.clear();
  store.resetDemoData();
  io.emit("catalog:updated", { reset: true });
  res.json({ ok: true, message: "Demo catalog, shows, and bookings restored." });
});

app.use("/api/internal-gate/:adminSlug", adminRouter);

// ---------- Socket.IO Real-Time Seat Locking & Prime Alerts ----------

io.on("connection", (socket) => {
  socket.on("register:user", ({ userId }) => {
    if (userId) {
      socket.join(`user:${userId}`);
    }
  });

  socket.on("join:show", ({ showId, userId }) => {
    if (!showId) return;
    socket.join(`show:${showId}`);
    if (userId) socket.join(`user:${userId}`);
    socket.emit("seats:sync", {
      showId,
      lockedSeats: getActiveLocksObject(showId),
    });
  });

  socket.on("leave:show", ({ showId }) => {
    if (showId) socket.leave(`show:${showId}`);
  });

  socket.on("seats:lock", ({ showId, seatIds, userId }) => {
    const user = store.data.users.find((u) => u.id === userId);
    if (!user) {
      return socket.emit("seats:lock_failed", { seatIds, error: "Sign in to hold seats." });
    }
    const result = acquireLocksAtomic(showId, seatIds || [], user);
    if (!result.ok) {
      return socket.emit("seats:lock_failed", { seatIds, error: result.error, requiresPrime: result.requiresPrime });
    }
    io.to(`show:${showId}`).emit("seats:locked", {
      showId,
      seatIds: result.seats,
      userId: user.id,
      userName: user.name,
      expiresAt: result.expiresAt,
    });
  });

  socket.on("seats:release", ({ showId, seatIds, userId }) => {
    const released = releaseUserLocks(showId, seatIds || [], userId);
    if (released.length > 0) {
      io.to(`show:${showId}`).emit("seats:released", { showId, seatIds: released });
    }
  });
});

// Serve built React frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  CinePlus Full-Stack Server running at http://localhost:${PORT}`);
  console.log(`  Hidden Admin Console: http://localhost:${PORT}/_ops/${HIDDEN_ADMIN_SLUG}\n`);
});
