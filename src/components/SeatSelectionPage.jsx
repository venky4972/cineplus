import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  ArrowLeft,
  Crown,
  Clock,
  MapPin,
  ShieldCheck,
  Tag,
  Lock,
  AlertTriangle,
  Sparkles,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  apiFetch,
  formatInr,
  formatShowTime,
  formatShowDateLabel,
  formatMinutesLabel,
  formatCountdownSec,
} from "../lib/api.js";
import PaymentModal from "./PaymentModal.jsx";

const ROW_LABELS = {
  A: "Silver",
  B: "Silver",
  C: "Gold",
  D: "Gold",
  E: "Platinum",
  F: "Platinum",
};

const ROW_DELTAS = { A: 0, B: 0, C: 50, D: 50, E: 110, F: 110 };

export default function SeatSelectionPage({
  showId,
  socket,
  user,
  navigate,
  onOpenAuth,
  onBookingConfirmed,
  nowMs,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [lockedByOthers, setLockedByOthers] = useState({});
  const [lockExpiresAt, setLockExpiresAt] = useState(null);
  const [quote, setQuote] = useState(null);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [seatNotice, setSeatNotice] = useState(null);
  const [paying, setPaying] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const loadShow = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/shows/${showId}`);
      setData(res);
      const others = {};
      (res.show?.availability?.lockedSeats || []).forEach((l) => {
        if (!user || l.userId !== user.id) others[l.seatId] = l;
      });
      setLockedByOthers(others);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [showId, user]);

  useEffect(() => {
    setLoading(true);
    setSelectedSeats([]);
    setLockExpiresAt(null);
    setQuote(null);
    loadShow();
  }, [loadShow]);

  // Socket.IO live room sync
  useEffect(() => {
    if (!socket || !showId) return;
    socket.emit("join:show", { showId, userId: user?.id });

    const onSync = ({ lockedSeats }) => {
      const others = {};
      Object.entries(lockedSeats || {}).forEach(([sId, info]) => {
        if (!user || info.userId !== user.id) others[sId] = info;
      });
      setLockedByOthers(others);
    };
    const onLocked = ({ seatIds, userId, expiresAt }) => {
      if (user && userId === user.id) {
        setLockExpiresAt(expiresAt);
      } else {
        setLockedByOthers((prev) => {
          const next = { ...prev };
          seatIds.forEach((s) => (next[s] = { userId, expiresAt }));
          return next;
        });
      }
    };
    const onReleased = ({ seatIds }) => {
      setLockedByOthers((prev) => {
        const next = { ...prev };
        seatIds.forEach((s) => delete next[s]);
        return next;
      });
      setSelectedSeats((prev) => prev.filter((s) => !seatIds.includes(s)));
    };
    const onLockFailed = ({ error: errMsg, requiresPrime }) => {
      setSeatNotice({ type: requiresPrime ? "prime" : "error", message: errMsg });
    };
    const onBooked = () => loadShow();
    const onFreed = () => loadShow();
    const onAvailability = (updatedShow) => {
      setData((prev) => (prev ? { ...prev, show: updatedShow } : prev));
    };
    const onPricing = (newSettings) => {
      setData((prev) => (prev ? { ...prev, settings: newSettings } : prev));
    };

    socket.on("seats:sync", onSync);
    socket.on("seats:locked", onLocked);
    socket.on("seats:released", onReleased);
    socket.on("seats:lock_failed", onLockFailed);
    socket.on("seats:booked", onBooked);
    socket.on("seats:freed", onFreed);
    socket.on("show:availability_updated", onAvailability);
    socket.on("pricing:updated", onPricing);

    return () => {
      socket.emit("leave:show", { showId });
      socket.off("seats:sync", onSync);
      socket.off("seats:locked", onLocked);
      socket.off("seats:released", onReleased);
      socket.off("seats:lock_failed", onLockFailed);
      socket.off("seats:booked", onBooked);
      socket.off("seats:freed", onFreed);
      socket.off("show:availability_updated", onAvailability);
      socket.off("pricing:updated", onPricing);
    };
  }, [socket, showId, user, loadShow]);

  // Fetch transparent quote whenever selection, promo, user, or settings change
  useEffect(() => {
    if (!showId || selectedSeats.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    apiFetch("/api/bookings/quote", {
      method: "POST",
      body: JSON.stringify({ showId, seatIds: selectedSeats, promoCode: appliedPromo }),
    })
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showId, selectedSeats, appliedPromo, user?.id, user?.isPrime, data?.settings]);

  const show = data?.show;
  const movie = data?.movie;
  const theater = data?.theater;
  const rows = data?.seatLayout?.rows || ["A", "B", "C", "D", "E", "F"];
  const cols = data?.seatLayout?.cols || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const availability = show?.availability || {};
  const bookedSet = useMemo(() => new Set(availability.bookedSeats || []), [availability.bookedSeats]);
  const blockedSet = useMemo(() => new Set(availability.blockedSeats || []), [availability.blockedSeats]);
  const priorityPool = availability.primePriorityPool || {};

  const lockSecondsLeft = lockExpiresAt ? Math.max(0, Math.floor((lockExpiresAt - nowMs) / 1000)) : 0;

  async function toggleSeat(seatId) {
    setSeatNotice(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    if (bookedSet.has(seatId) || blockedSet.has(seatId) || lockedByOthers[seatId]) return;

    const isAlreadySelected = selectedSeats.includes(seatId);
    if (isAlreadySelected) {
      const next = selectedSeats.filter((s) => s !== seatId);
      setSelectedSeats(next);
      if (next.length === 0) setLockExpiresAt(null);
      try {
        await apiFetch(`/api/shows/${showId}/release`, {
          method: "POST",
          body: JSON.stringify({ seatIds: [seatId] }),
        });
      } catch {}
      return;
    }

    // Check Prime Priority restriction locally for instant UX feedback (backend enforces too!)
    const isSecondPriorityOpen = show?.cancellationPolicy?.priorityStage === "GENERAL_SECOND_PRIORITY";
    if (priorityPool[seatId] && !user.isPrime && !isSecondPriorityOpen) {
      setSeatNotice({
        type: "prime",
        message: `Seat ${seatId} is Top Priority for ₹200/month Prime Subscribers until 15 mins before showtime. General Users get 2nd priority access in the last 15 mins!`,
      });
      return;
    }

    if (selectedSeats.length >= 6) {
      setSeatNotice({ type: "error", message: "You can select up to 6 seats per booking." });
      return;
    }

    try {
      const res = await apiFetch(`/api/shows/${showId}/lock`, {
        method: "POST",
        body: JSON.stringify({ seatIds: [seatId] }),
      });
      setSelectedSeats((prev) => [...prev, seatId]);
      setLockExpiresAt(res.expiresAt);
    } catch (err) {
      setSeatNotice({
        type: err.data?.requiresPrime ? "prime" : "error",
        message: err.message,
      });
    }
  }

  async function handleOpenPayment() {
    if (!user) return onOpenAuth();
    if (selectedSeats.length === 0 || !quote) return;
    setSeatNotice(null);
    setPaymentOpen(true);
  }

  async function handlePaymentComplete({ paymentMethod, paymentRef }) {
    setPaying(true);
    try {
      const res = await apiFetch("/api/bookings/confirm", {
        method: "POST",
        body: JSON.stringify({
          showId,
          seatIds: selectedSeats,
          promoCode: appliedPromo,
          paymentMethod,
          paymentRef,
        }),
      });
      setSelectedSeats([]);
      setLockExpiresAt(null);
      setQuote(null);
      onBookingConfirmed(res.booking);
      loadShow();
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rose-500" />
      </div>
    );
  }

  if (error || !show) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-sm text-rose-300">{error || "Show not found."}</p>
        <button
          onClick={() => navigate("/")}
          className="mt-4 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
        >
          Back to Movies
        </button>
      </div>
    );
  }

  const win = show.cancellationPolicy?.window;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-slate-800 bg-[#131926] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <button
            onClick={() => navigate("/")}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#0B0F19] text-slate-300 transition hover:border-rose-500 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-white">{movie?.title}</h1>
              <span className="rounded-md bg-rose-600/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                {movie?.format}
              </span>
              {win === "PRIORITY_30_60" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  <Crown className="h-3 w-3" /> 30–60m · Top Priority: Prime
                </span>
              )}
              {win === "LAST_30" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  <Clock className="h-3 w-3" /> 15–30m · Top Priority: Prime
                </span>
              )}
              {win === "LAST_15" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <Clock className="h-3 w-3" /> Last 15m · 2nd Priority Open
                </span>
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-rose-400" />
                {theater?.name}
                {theater?.area || theater?.city
                  ? ` — ${[theater.area, theater.city].filter(Boolean).join(", ")}`
                  : ""}{" "}
                · {show.screenName}
              </span>
              <span>•</span>
              <span className="font-semibold text-slate-200">
                {formatShowDateLabel(show.startTime)} · {formatShowTime(show.startTime)} ({formatMinutesLabel(show.startTime, nowMs)})
              </span>
            </p>
          </div>
        </div>

        {/* Availability Status Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            {availability.availableCount} / {availability.totalSeats} seats open
          </div>
          {availability.isCapRestricted && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
              <Lock className="h-3.5 w-3.5" /> Capacity Limited ({availability.availabilityCap} max)
            </div>
          )}
          {lockSecondsLeft > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-mono text-xs font-bold text-rose-300">
              <Clock className="h-3.5 w-3.5" /> Hold {formatCountdownSec(lockSecondsLeft)}
            </div>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Seat Map */}
        <div className="lg:col-span-8">
          <div className="rounded-3xl border border-slate-800 bg-[#131926] p-5 sm:p-8">
            {/* Notices */}
            {seatNotice && (
              <div
                className={`mb-5 flex flex-col gap-2 rounded-2xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                  seatNotice.type === "prime"
                    ? "border-amber-500/50 bg-amber-500/10 text-amber-200"
                    : "border-rose-500/50 bg-rose-500/10 text-rose-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  {seatNotice.type === "prime" ? (
                    <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  )}
                  <span>{seatNotice.message}</span>
                </div>
                {seatNotice.type === "prime" && (
                  <button
                    onClick={() => navigate("/prime")}
                    className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Join Prime ₹200/mo
                  </button>
                )}
              </div>
            )}

            {/* Priority banner if show has cancelled Prime seats */}
            {Object.keys(priorityPool).length > 0 && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  {show.cancellationPolicy?.priorityStage === "GENERAL_SECOND_PRIORITY" ? (
                    <>
                      Last 15m 2nd Priority Open ({Object.keys(priorityPool).join(", ")}) —{" "}
                      <strong className="text-emerald-300">General Users can now book!</strong> Prime Subscribers still pay ₹0 handling fee.
                    </>
                  ) : (
                    <>
                      Gold seats ({Object.keys(priorityPool).join(", ")}) —{" "}
                      <strong className="text-amber-300">Top Priority: ₹200/mo Prime Subscribers (₹0 fee)</strong> until 15 mins before showtime, then 2nd priority opens to General Users.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Curved Screen */}
            <div className="mb-10 text-center">
              <div className="screen-curve mx-auto h-2 w-4/5 rounded-full" />
              <p className="mt-2.5 text-[10px] font-bold uppercase tracking-[0.35em] text-slate-400">
                Screen This Way
              </p>
            </div>

            {/* Rows */}
            <div className="overflow-x-auto pb-2">
              <div className="mx-auto min-w-[500px] max-w-xl space-y-3">
                {rows.map((row, idx) => {
                  const tierLabel = ROW_LABELS[row] || "Silver";
                  const prevTier = idx > 0 ? ROW_LABELS[rows[idx - 1]] : null;
                  const rowPrice = Math.round(show.basePrice + (ROW_DELTAS[row] || 0));

                  return (
                    <div key={row}>
                      {tierLabel !== prevTier && (
                        <div className="mb-2 mt-4 flex items-center justify-between border-b border-slate-800/80 pb-1 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-slate-400">
                            {tierLabel}
                          </span>
                          <span className="font-semibold text-slate-300">{formatInr(rowPrice)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-center gap-2">
                        <span className="w-5 text-center text-xs font-bold text-slate-500">{row}</span>
                        {cols.map((col) => {
                          const seatId = `${row}${col}`;
                          const isBooked = bookedSet.has(seatId);
                          const isBlocked = blockedSet.has(seatId);
                          const isLockedOther = Boolean(lockedByOthers[seatId]);
                          const isMine = selectedSeats.includes(seatId);
                          const isPrimeSeat = Boolean(priorityPool[seatId]);

                          let cls =
                            "border-slate-700 bg-[#0B0F19] text-slate-300 hover:border-rose-500 hover:text-white";
                          let title = `${seatId} — ${tierLabel} (${formatInr(rowPrice)})`;

                          if (isBooked) {
                            cls = "border-slate-800 bg-slate-800/70 text-slate-600 cursor-not-allowed";
                            title = `${seatId} — Sold`;
                          } else if (isBlocked) {
                            cls = "seat-unavailable-pattern border-slate-700/60 text-slate-500 cursor-not-allowed";
                            title = `${seatId} — Held unavailable by theater ops`;
                          } else if (isLockedOther) {
                            cls = "border-orange-500/60 bg-orange-500/20 text-orange-300 cursor-not-allowed";
                            title = `${seatId} — Temporarily held by another customer`;
                          } else if (isMine) {
                            cls = "border-rose-400 bg-rose-600 text-white shadow-lg shadow-rose-600/40 scale-105";
                            title = `${seatId} — Selected by you`;
                          } else if (isPrimeSeat) {
                            cls = "prime-seat-glow border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35";
                            title = `${seatId} — PRIME PRIORITY cancelled seat (₹0 handling fee for Prime Members!)`;
                          }

                          return (
                            <React.Fragment key={seatId}>
                              <button
                                type="button"
                                disabled={isBooked || isBlocked || isLockedOther}
                                onClick={() => toggleSeat(seatId)}
                                title={title}
                                className={`relative flex h-9 w-9 items-center justify-center rounded-t-xl border text-xs font-semibold transition ${cls}`}
                              >
                                {isPrimeSeat && !isMine && !isBooked && (
                                  <Crown className="absolute -right-1 -top-1.5 h-3.5 w-3.5 fill-amber-400 text-amber-300 drop-shadow" />
                                )}
                                {col}
                              </button>
                              {col === 5 && <div className="w-4" />}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Legend */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-800 pt-5 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-t border border-slate-700 bg-[#0B0F19]" /> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-t border border-rose-400 bg-rose-600" /> Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-t border border-amber-400 bg-amber-500/25" /> Prime Priority
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-t border border-orange-500/60 bg-orange-500/20" /> Held Live
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-t bg-slate-800" /> Booked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="seat-unavailable-pattern h-4 w-4 rounded-t border border-slate-700" /> Unavailable Hold
              </span>
            </div>
          </div>
        </div>

        {/* Sticky Checkout Summary */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 space-y-4 rounded-3xl border border-slate-800 bg-[#131926] p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Booking Summary</h2>
              {user?.isPrime ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  <Crown className="h-3 w-3" /> Prime Active
                </span>
              ) : (
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  General User
                </span>
              )}
            </div>

            {selectedSeats.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0B0F19] p-6 text-center">
                <p className="text-xs font-medium text-slate-400">
                  Tap seats on the map to acquire a live 5-minute hold and view exact pricing.
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Selected Seats ({selectedSeats.length})</span>
                    <span className="font-bold text-white">{selectedSeats.join(", ")}</span>
                  </div>
                  {quote?.isPrimePriorityDeal && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-300">
                      <Crown className="h-3 w-3" /> Priority Claim — ₹0 Handling Fee!
                    </div>
                  )}
                </div>

                {/* Handling-Fee-Only Coupon (General Users only!) */}
                {!user?.isPrime && (
                  <div className="space-y-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                      <Tag className="h-3.5 w-3.5 text-emerald-400" />
                      Reduce Handling Fee (Common User Promo)
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="SAVEFEE / CINE20 / HANDLEZERO"
                        className="flex-1 rounded-xl border border-slate-700 bg-[#0B0F19] px-3 py-2 text-xs uppercase text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedPromo(promoInput.trim().toUpperCase())}
                        className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                      >
                        Apply
                      </button>
                    </div>
                    {quote?.promoApplied && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {quote.promoCode} applied — GST remains 18% common.
                      </p>
                    )}
                    <p className="text-[10px] text-slate-500">
                      Tip: Promo codes reduce only handling fees — try <code className="text-slate-300">SAVEFEE</code> or <code className="text-slate-300">HANDLEZERO</code>.
                    </p>
                  </div>
                )}

                {/* Transparent Breakdown */}
                {quote && (
                  <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Ticket Base ({quote.seatCount} seat{quote.seatCount > 1 ? "s" : ""})</span>
                      <span className="font-semibold text-white">{formatInr(quote.baseAmount)}</span>
                    </div>

                    <div className="flex items-start justify-between gap-2 text-slate-300">
                      <div>
                        <div>Handling Fee</div>
                        <div className="text-[10px] text-emerald-400">{quote.handlingReason}</div>
                      </div>
                      <div className="text-right">
                        {quote.handlingFeeDiscount > 0 && (
                          <span className="mr-1.5 text-[10px] text-slate-500 line-through">
                            {formatInr(quote.handlingFeeBeforeDiscount)}
                          </span>
                        )}
                        <span className={`font-semibold ${quote.handlingFee === 0 ? "text-emerald-400" : "text-white"}`}>
                          {quote.handlingFee === 0 ? "₹0" : formatInr(quote.handlingFee)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 p-2.5 text-sky-200">
                      <div>
                        <div className="flex items-center gap-1 font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                          GST ({quote.gstRatePercent}% Common)
                        </div>
                        <div className="text-[10px] text-sky-300/80">
                          Same 18% GST for General &amp; Prime users
                        </div>
                      </div>
                      <span className="font-bold text-white">{formatInr(quote.gstAmount)}</span>
                    </div>

                    <div className="flex justify-between border-t border-slate-800 pt-3 text-base font-extrabold text-white">
                      <span>Total Payable</span>
                      <span className="text-rose-400">{formatInr(quote.totalPayable)}</span>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleOpenPayment}
                  disabled={paying || !quote}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-xl shadow-rose-900/40 transition hover:bg-rose-500 disabled:opacity-60"
                >
                  {paying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>Proceed to Pay {quote ? formatInr(quote.totalPayable) : ""}</>
                  )}
                </button>
              </>
            )}

            {/* Policy note */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-3.5 text-[11px] leading-relaxed text-slate-400">
              <strong className="text-slate-200">Cancellation &amp; Priority:</strong> Cancel allowed until{" "}
              <strong className="text-white">30 mins</strong> before showtime. Cancelled seats go to{" "}
              <strong className="text-amber-300">Prime Subscribers (Top Priority, ₹0 fee)</strong> until{" "}
              <strong className="text-white">15 mins</strong> before showtime; unclaimed seats then open to{" "}
              <strong className="text-emerald-300">General Users (2nd Priority)</strong>.
            </div>
          </div>
        </div>
      </div>
      <PaymentModal
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Complete Ticket Payment"
        subtitle={`${movie?.title || ""} · Seats: ${selectedSeats.join(", ")}`}
        amount={quote?.totalPayable || 0}
        breakdown={quote}
        onSuccess={handlePaymentComplete}
      />
    </div>
  );
}
