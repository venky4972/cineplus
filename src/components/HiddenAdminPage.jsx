import React, { useState, useEffect, useCallback } from "react";
import {
  Shield,
  Sliders,
  Lock,
  Crown,
  IndianRupee,
  Armchair,
  Clock,
  Plus,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Zap,
  MapPin,
  CalendarClock,
} from "lucide-react";
import {
  apiFetch,
  getAdminCredentials,
  setAdminCredentials,
  formatInr,
  formatShowTime,
  formatShowDateLabel,
  formatMinutesLabel,
} from "../lib/api.js";

function defaultDateTimeLocal(offsetMins = 180) {
  const d = new Date(Date.now() + offsetMins * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const ROWS = ["A", "B", "C", "D", "E", "F"];
const COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function HiddenAdminPage({ adminSlug, navigate, onCatalogRefresh }) {
  const saved = getAdminCredentials();
  const [masterKey, setMasterKey] = useState(saved.masterKey || "");
  const [adminToken, setAdminToken] = useState(saved.token || "");
  const [email, setEmail] = useState("admin@cineplus.in");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [selectedShowId, setSelectedShowId] = useState("");
  const [capValue, setCapValue] = useState(60);
  const [blockedSeats, setBlockedSeats] = useState([]);

  const [stdFee, setStdFee] = useState(35);
  const [commonReduction, setCommonReduction] = useState(0);
  const [primeRegFee, setPrimeRegFee] = useState(0);

  const [newMovieTitle, setNewMovieTitle] = useState("");
  const [newMovieGenre, setNewMovieGenre] = useState("Action / Sci-Fi");
  const [newMovieLang, setNewMovieLang] = useState("English");

  // Add Place / Venue form
  const [placeName, setPlaceName] = useState("");
  const [placeArea, setPlaceArea] = useState("");
  const [placeCity, setPlaceCity] = useState("");
  const [placeAddress, setPlaceAddress] = useState("");

  // Add Show Timing form
  const [showMovieId, setShowMovieId] = useState("");
  const [showTheaterId, setShowTheaterId] = useState("");
  const [showScreenName, setShowScreenName] = useState("Audi 1 — Dolby Atmos");
  const [showStartTime, setShowStartTime] = useState(defaultDateTimeLocal(180));
  const [showBasePrice, setShowBasePrice] = useState(250);
  const [showCap, setShowCap] = useState(60);

  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadDashboard = useCallback(
    async (tok = adminToken, mKey = masterKey) => {
      if (!tok || !mKey) return;
      try {
        const res = await apiFetch(`/api/internal-gate/${adminSlug}/dashboard`, {
          adminToken: tok,
          headers: { "x-admin-master-key": mKey },
        });
        setDashboard(res);
        setStdFee(res.settings.standardHandlingFeePerSeat);
        setCommonReduction(res.settings.commonUserFeeReductionPerSeat);
        setPrimeRegFee(res.settings.primeRegularHandlingFeePerSeat);
        if (res.shows.length > 0) {
          setSelectedShowId((prev) => prev || res.shows[0].id);
        }
        if (res.movies.length > 0) {
          setShowMovieId((prev) => prev || res.movies[0].id);
        }
        if (res.theaters.length > 0) {
          setShowTheaterId((prev) => prev || res.theaters[0].id);
        }
        setAuthError("");
      } catch (err) {
        setDashboard(null);
        setAuthError(
          err.status === 404
            ? "Access denied (404 Not Found). Check your route slug, Master Key, and Admin JWT."
            : err.message
        );
      }
    },
    [adminSlug, adminToken, masterKey]
  );

  useEffect(() => {
    if (adminToken && masterKey) {
      loadDashboard(adminToken, masterKey);
    }
  }, []);

  useEffect(() => {
    const sh = dashboard?.shows?.find((s) => s.id === selectedShowId);
    if (sh) {
      setCapValue(sh.availability.availabilityCap);
      setBlockedSeats(sh.availability.blockedSeats || []);
    }
  }, [selectedShowId, dashboard]);

  async function handleAdminSignIn(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const loginRes = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (loginRes.user.role !== "ADMIN") {
        throw new Error("This account does not have ADMIN privileges.");
      }
      setAdminToken(loginRes.token);
      setAdminCredentials(loginRes.token, masterKey);
      await loadDashboard(loginRes.token, masterKey);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function adminCall(path, options = {}) {
    return apiFetch(`/api/internal-gate/${adminSlug}${path}`, {
      ...options,
      adminToken,
      headers: {
        "x-admin-master-key": masterKey,
        ...(options.headers || {}),
      },
    });
  }

  async function saveHandlingFeeSettings() {
    try {
      const res = await adminCall("/settings", {
        method: "PUT",
        body: JSON.stringify({
          standardHandlingFeePerSeat: Number(stdFee),
          commonUserFeeReductionPerSeat: Number(commonReduction),
          primeRegularHandlingFeePerSeat: Number(primeRegFee),
        }),
      });
      showToast(res.message);
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function saveShowAvailability(nextCap = capValue, nextBlocked = blockedSeats) {
    try {
      const res = await adminCall(`/shows/${selectedShowId}/availability`, {
        method: "PUT",
        body: JSON.stringify({
          availabilityCap: Number(nextCap),
          blockedSeats: nextBlocked,
        }),
      });
      showToast(res.message);
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function shiftShowtime(mins) {
    try {
      const res = await adminCall(`/shows/${selectedShowId}/time`, {
        method: "PUT",
        body: JSON.stringify({ minutesFromNow: mins }),
      });
      showToast(res.message);
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function emergencyCancelBooking(bookingId) {
    try {
      const res = await adminCall(`/bookings/${bookingId}/emergency-cancel`, {
        method: "POST",
      });
      showToast(
        res.routedToPrimePriority
          ? `Urgent release done! Seats pushed straight to ₹200/mo Prime Members!`
          : "Booking cancelled and seats released."
      );
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function createMovie(e) {
    e.preventDefault();
    if (!newMovieTitle.trim()) return;
    try {
      await adminCall("/movies", {
        method: "POST",
        body: JSON.stringify({
          title: newMovieTitle,
          genre: newMovieGenre,
          language: newMovieLang,
        }),
      });
      setNewMovieTitle("");
      showToast("New movie published to live catalog!");
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function createPlace(e) {
    e.preventDefault();
    if (!placeName.trim() || !placeCity.trim()) return;
    try {
      const res = await adminCall("/theaters", {
        method: "POST",
        body: JSON.stringify({
          name: placeName,
          area: placeArea,
          city: placeCity,
          address: placeAddress,
        }),
      });
      setPlaceName("");
      setPlaceArea("");
      setPlaceCity("");
      setPlaceAddress("");
      setShowTheaterId(res.theater.id);
      showToast(res.message || "New venue place added!");
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function createShowTiming(e) {
    e.preventDefault();
    if (!showMovieId || !showTheaterId || !showStartTime) return;
    try {
      const isoStart = new Date(showStartTime).toISOString();
      const res = await adminCall("/shows", {
        method: "POST",
        body: JSON.stringify({
          movieId: showMovieId,
          theaterId: showTheaterId,
          screenName: showScreenName,
          startTime: isoStart,
          basePrice: Number(showBasePrice),
          availabilityCap: Number(showCap),
        }),
      });
      showToast(res.message || "New show timing scheduled!");
      setSelectedShowId(res.show.id);
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function resetDemo() {
    try {
      await adminCall("/reset-demo", { method: "POST" });
      showToast("Demo database restored to fresh state.");
      await loadDashboard();
      onCatalogRefresh?.();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  if (!dashboard) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <button
          onClick={() => navigate("/")}
          className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to CinePlus
        </button>
        <div className="rounded-3xl border border-rose-500/30 bg-[#131926] p-7 shadow-2xl">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/40">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-white">Restricted Operations Gate</h1>
          <p className="mt-1 text-xs text-slate-400">
            Dual-verified admin portal (<code className="text-rose-300">/_ops/{adminSlug}</code>). Invalid slugs or keys return 404.
          </p>

          <form onSubmit={handleAdminSignIn} className="mt-5 space-y-3">
            <input
              required
              type="password"
              value={masterKey}
              onChange={(e) => setMasterKey(e.target.value)}
              placeholder="Admin Master Key (x-admin-master-key)"
              className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Admin Email"
              className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin Password"
              className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
            {authError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Unlock Operations Console
            </button>
          </form>
        </div>
      </div>
    );
  }

  const m = dashboard.metrics;
  const currentShow = dashboard.shows.find((s) => s.id === selectedShowId);
  const currentBookedSet = new Set(currentShow?.availability?.bookedSeats || []);
  const currentPriorityPool = currentShow?.availability?.primePriorityPool || {};

  function toggleAdminBlockSeat(seatId) {
    if (currentBookedSet.has(seatId)) return;
    const next = blockedSeats.includes(seatId)
      ? blockedSeats.filter((s) => s !== seatId)
      : [...blockedSeats, seatId];
    setBlockedSeats(next);
    saveShowAvailability(capValue, next);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
            <Shield className="h-3 w-3" /> CinePlus Operations Console
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold text-white">
            Availability, Fee Controls &amp; Prime Priority Monitor
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={resetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
          <button
            onClick={() => {
              setAdminCredentials("", "");
              setAdminToken("");
              setDashboard(null);
            }}
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            Lock Console
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            toast.type === "err"
              ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {toast.type === "err" ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-[#131926] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Ticket Revenue</p>
          <p className="mt-1.5 text-2xl font-extrabold text-white">{formatInr(m.totalRevenue)}</p>
          <p className="mt-0.5 text-[11px] text-emerald-400">{m.confirmedBookings} confirmed · {m.cancelledBookings} cancelled</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#131926] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Common 18% GST</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-300">{formatInr(m.totalGstCollected)}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Collected uniformly from all users</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#131926] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Handling Fees</p>
          <p className="mt-1.5 text-2xl font-extrabold text-white">{formatInr(m.totalHandlingCollected)}</p>
          <p className="mt-0.5 text-[11px] text-amber-300">{formatInr(m.totalHandlingWaived)} reduced/waived</p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Crown className="h-3.5 w-3.5" /> Prime ₹200/mo Pass
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-white">{m.activePrimeMembers} Active</p>
          <p className="mt-0.5 text-[11px] text-amber-200">MRR {formatInr(m.subscriptionMrr)} · {m.primeRecoveredBookings} recovered</p>
        </div>
      </div>

      {/* Seat Availability Reducer + Handling Fee Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Seat Availability Control */}
        <div className="space-y-4 rounded-3xl border border-slate-800 bg-[#131926] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Armchair className="h-5 w-5 text-rose-400" />
                Reduce Seat Booking Availability
              </h2>
              <p className="text-xs text-slate-400">
                Lower the customer booking cap OR click seats below to hold them unavailable live.
              </p>
            </div>
          </div>

          <select
            value={selectedShowId}
            onChange={(e) => setSelectedShowId(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs font-semibold text-white focus:border-rose-500 focus:outline-none"
          >
            {dashboard.shows.map((s) => (
              <option key={s.id} value={s.id}>
                {s.movieTitle} — {s.theaterName} ({[s.theaterArea, s.theaterCity].filter(Boolean).join(", ")}) · {formatShowDateLabel(s.startTime)} {formatShowTime(s.startTime)} ({formatMinutesLabel(s.startTime)}) — Open: {s.availability.availableCount}/{s.availability.totalSeats}
              </option>
            ))}
          </select>

          {currentShow && (
            <>
              {/* Availability Cap Slider */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Customer Booking Availability Cap
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {capValue} / 60 seats max
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={capValue}
                  onChange={(e) => setCapValue(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Booked: <strong className="text-white">{currentShow.availability.bookedSeats.length}</strong> ·
                    Blocked: <strong className="text-rose-300">{blockedSeats.length}</strong> ·
                    Live Open: <strong className="text-emerald-400">{currentShow.availability.availableCount}</strong>
                  </span>
                  <button
                    onClick={() => saveShowAvailability(capValue, blockedSeats)}
                    className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    Apply Cap Live
                  </button>
                </div>
              </div>

              {/* Showtime Window Simulator */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-[#0B0F19] p-3">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 mr-1">
                  <Clock className="h-3.5 w-3.5 text-amber-400" /> Shift Showtime:
                </span>
                <button
                  onClick={() => shiftShowtime(12)}
                  className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                >
                  12m (2nd Priority: General)
                </button>
                <button
                  onClick={() => shiftShowtime(22)}
                  className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/30"
                >
                  22m (15–30m: Prime)
                </button>
                <button
                  onClick={() => shiftShowtime(45)}
                  className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
                >
                  45m (30–60m: Prime)
                </button>
                <button
                  onClick={() => shiftShowtime(150)}
                  className="rounded-lg bg-slate-700/60 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
                >
                  150m (Standard)
                </button>
              </div>

              {/* Clickable Block/Unblock Seat Grid */}
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B0F19] p-4">
                <p className="mb-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Click any open seat to toggle Blocked / Unavailable Hold
                </p>
                <div className="mx-auto min-w-[420px] max-w-md space-y-2">
                  {ROWS.map((row) => (
                    <div key={row} className="flex items-center justify-center gap-1.5">
                      <span className="w-4 text-[11px] font-bold text-slate-500">{row}</span>
                      {COLS.map((col) => {
                        const sId = `${row}${col}`;
                        const isBooked = currentBookedSet.has(sId);
                        const isBlocked = blockedSeats.includes(sId);
                        const isPrime = Boolean(currentPriorityPool[sId]);
                        let cls = "border-slate-700 bg-[#131926] text-slate-300 hover:border-rose-400";
                        if (isBooked) cls = "border-slate-800 bg-slate-800 text-slate-600 cursor-not-allowed";
                        else if (isBlocked) cls = "border-rose-500 bg-rose-500/25 text-rose-200";
                        else if (isPrime) cls = "border-amber-400 bg-amber-500/25 text-amber-200";
                        return (
                          <button
                            key={sId}
                            disabled={isBooked}
                            onClick={() => toggleAdminBlockSeat(sId)}
                            className={`h-7 w-7 rounded-md border text-[10px] font-bold transition ${cls}`}
                            title={isBooked ? "Already booked" : isBlocked ? "Blocked (click to open)" : "Open (click to block)"}
                          >
                            {col}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Handling Fee Reduction Manager */}
        <div className="space-y-4 rounded-3xl border border-slate-800 bg-[#131926] p-6 lg:col-span-5">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Sliders className="h-5 w-5 text-emerald-400" />
              Handling Fee Controls
            </h2>
            <p className="text-xs text-slate-400">
              Reduce handling fees for common users. GST stays strictly 18% common to all.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0B0F19] p-4 text-xs">
            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-200">Standard Handling Fee / Seat</span>
                <span className="font-bold text-white">{formatInr(stdFee)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={stdFee}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setStdFee(val);
                  if (commonReduction > val) setCommonReduction(val);
                  if (primeRegFee > val) setPrimeRegFee(val);
                }}
                className="w-full accent-rose-500"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-emerald-300">Common User Fee Reduction / Seat</span>
                <span className="font-bold text-emerald-400">-{formatInr(commonReduction)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={stdFee}
                value={commonReduction}
                onChange={(e) => setCommonReduction(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
              <p className="text-[11px] text-slate-400">
                Effective General User Handling Fee:{" "}
                <strong className="text-white">{formatInr(Math.max(0, stdFee - commonReduction))}/seat</strong>
              </p>
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-amber-300">Prime Regular Seat Fee / Seat</span>
                <span className="font-bold text-amber-300">{formatInr(primeRegFee)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={stdFee}
                value={primeRegFee}
                onChange={(e) => setPrimeRegFee(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
              <p className="text-[10px] text-slate-400">
                Note: Prime Priority cancelled seats are always <strong>₹0 handling fee</strong>.
              </p>
            </label>

            {/* Locked Common GST indicator */}
            <div className="flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sky-200">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Lock className="h-3.5 w-3.5 text-sky-400" /> Common GST Rate (Locked)
              </span>
              <span className="font-bold text-white">18%</span>
            </div>

            <button
              onClick={saveHandlingFeeSettings}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Save Handling Fee Rules Live
            </button>
          </div>

          {/* Quick Add Movie */}
          <form onSubmit={createMovie} className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#0B0F19] p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Plus className="h-3.5 w-3.5 text-rose-400" /> Publish New Movie
            </h3>
            <input
              value={newMovieTitle}
              onChange={(e) => setNewMovieTitle(e.target.value)}
              placeholder="Movie Title"
              className="w-full rounded-lg border border-slate-700 bg-[#131926] px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={newMovieGenre}
                onChange={(e) => setNewMovieGenre(e.target.value)}
                placeholder="Genre"
                className="rounded-lg border border-slate-700 bg-[#131926] px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input
                value={newMovieLang}
                onChange={(e) => setNewMovieLang(e.target.value)}
                placeholder="Language"
                className="rounded-lg border border-slate-700 bg-[#131926] px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-800 py-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              Add to Catalog
            </button>
          </form>
        </div>
      </div>

      {/* Add Place (Theater Location) & Add Show Timing */}
      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={createPlace}
          className="space-y-3 rounded-3xl border border-slate-800 bg-[#131926] p-6"
        >
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <MapPin className="h-5 w-5 text-rose-400" />
              Add Place / Venue Location
            </h2>
            <p className="text-xs text-slate-400">
              Add a new theater name, area, city, and address for showtimes.
            </p>
          </div>
          <input
            required
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            placeholder="Theater / Place Name (e.g. PVR Orion Mall)"
            className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={placeArea}
              onChange={(e) => setPlaceArea(e.target.value)}
              placeholder="Area / Locality (e.g. Rajajinagar)"
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
            <input
              required
              value={placeCity}
              onChange={(e) => setPlaceCity(e.target.value)}
              placeholder="City (e.g. Bengaluru)"
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
          </div>
          <input
            value={placeAddress}
            onChange={(e) => setPlaceAddress(e.target.value)}
            placeholder="Landmark / Full Address (optional)"
            className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
          >
            Add Venue Place Live
          </button>
          <div className="pt-1 text-[11px] text-slate-400">
            Active places:{" "}
            <span className="text-slate-200">
              {dashboard.theaters
                .map((t) => `${t.name} (${t.area ? `${t.area}, ` : ""}${t.city})`)
                .join(" · ")}
            </span>
          </div>
        </form>

        <form
          onSubmit={createShowTiming}
          className="space-y-3 rounded-3xl border border-slate-800 bg-[#131926] p-6"
        >
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <CalendarClock className="h-5 w-5 text-amber-400" />
              Add Show Timing
            </h2>
            <p className="text-xs text-slate-400">
              Schedule an exact date, time, venue place, base price, and seat cap.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <select
              required
              value={showMovieId}
              onChange={(e) => setShowMovieId(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              {dashboard.movies.map((mv) => (
                <option key={mv.id} value={mv.id}>
                  {mv.title} ({mv.language})
                </option>
              ))}
            </select>
            <select
              required
              value={showTheaterId}
              onChange={(e) => setShowTheaterId(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              {dashboard.theaters.map((th) => (
                <option key={th.id} value={th.id}>
                  {th.name} — {th.area ? `${th.area}, ` : ""}{th.city}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              required
              type="datetime-local"
              value={showStartTime}
              onChange={(e) => setShowStartTime(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
            <input
              required
              value={showScreenName}
              onChange={(e) => setShowScreenName(e.target.value)}
              placeholder="Screen Name (e.g. Audi 2)"
              className="rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] text-slate-400">
              <span>Base Ticket Price (₹)</span>
              <input
                type="number"
                min={50}
                value={showBasePrice}
                onChange={(e) => setShowBasePrice(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[11px] text-slate-400">
              <span>Seat Cap (0–60)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={showCap}
                onChange={(e) => setShowCap(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            Schedule Show Timing Live
          </button>
        </form>
      </div>

      {/* Recent Bookings & Last-30m Urgent Release Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-800 bg-[#131926]">
        <div className="border-b border-slate-800 px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Zap className="h-5 w-5 text-amber-400" />
            Bookings &amp; Urgent Release to Prime Members
          </h2>
          <p className="text-xs text-slate-400">
            Test cancelling a booking inside the last 30 mins (e.g. Kabir Rao&apos;s booking) — it immediately routes to active Prime Members!
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0F19] text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Movie &amp; Seats</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Fee / GST (18%)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {dashboard.recentBookings.map((bk) => (
                <tr key={bk.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">{bk.id}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{bk.customerName}</div>
                    <div className="text-[10px] text-slate-500">{bk.customerEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-200">{bk.movieTitle}</div>
                    <div className="text-[10px] text-amber-300">{bk.seats?.join(", ")}</div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-300">
                    {bk.cancellationPolicy?.label || "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div>Fee: {formatInr(bk.handlingFee)}</div>
                    <div className="text-[10px] text-sky-300">GST: {formatInr(bk.gstAmount)}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        bk.status === "CONFIRMED"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : bk.routedToPrimePriority
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {bk.status === "CANCELLED" && bk.routedToPrimePriority ? "TO PRIME POOL" : bk.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {bk.status === "CONFIRMED" && (
                      <button
                        onClick={() => emergencyCancelBooking(bk.id)}
                        className="rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30 whitespace-nowrap"
                      >
                        Release → Prime
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
