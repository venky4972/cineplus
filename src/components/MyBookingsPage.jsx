import React, { useEffect, useState, useCallback } from "react";
import {
  Ticket,
  Crown,
  Calendar,
  MapPin,
  Armchair,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Loader2,
  X,
} from "lucide-react";
import { apiFetch, formatInr, formatShowTime, formatMinutesLabel } from "../lib/api.js";

export default function MyBookingsPage({ user, onOpenAuth, navigate, nowMs, onBookingsChanged }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadBookings = useCallback(async () => {
    if (!user) {
      setBookings([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch("/api/bookings/mine");
      setBookings(data.bookings || []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    setLoading(true);
    loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel() {
    if (!confirmTarget) return;
    setCancelling(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/bookings/${confirmTarget.id}/cancel`, { method: "POST" });
      setFeedback({
        type: res.routedToPrimePriority ? "prime" : "success",
        message: res.routedToPrimePriority
          ? `Ticket ${confirmTarget.id} cancelled! Because it was in the 30–60m window, seat(s) ${confirmTarget.seats.join(", ")} were pushed immediately to active ₹200/month Prime Members with ₹0 handling fee.`
          : `Ticket ${confirmTarget.id} cancelled! Seat(s) ${confirmTarget.seats.join(", ")} returned to general availability.`,
      });
      setConfirmTarget(null);
      await loadBookings();
      onBookingsChanged?.();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
      setConfirmTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <Ticket className="mx-auto h-10 w-10 text-slate-600" />
        <h2 className="mt-4 text-xl font-bold text-white">Sign in to view your tickets</h2>
        <p className="mt-2 text-xs text-slate-400">
          Manage confirmed bookings and cancel up to 30 minutes before showtime.
        </p>
        <button
          onClick={onOpenAuth}
          className="mt-5 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-rose-500"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">My Tickets &amp; Cancellations</h1>
          <p className="mt-1 text-xs text-slate-400">
            Cancel allowed up to <strong className="text-slate-200">30 mins</strong> before showtime. Cancellations in the{" "}
            <strong className="text-amber-300">30–60m window</strong> immediately reach Prime Members!
          </p>
        </div>
        <button
          onClick={() => navigate("/")}
          className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          Book Another Movie
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs font-medium ${
            feedback.type === "prime"
              ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
              : feedback.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.type === "prime" ? (
            <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          ) : feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-rose-500" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-[#131926] p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-300">No bookings yet for {user.name}</p>
          <p className="mt-1 text-xs text-slate-500">
            Try switching to Kabir Rao or Aarav Sharma from the account menu to see pre-booked demo tickets ready to cancel!
          </p>
          <button
            onClick={() => navigate("/")}
            className="mt-4 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500"
          >
            Browse Movies
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((bk) => {
            const policy = bk.cancellationPolicy;
            const isCancelled = bk.status === "CANCELLED";
            return (
              <div
                key={bk.id}
                className={`overflow-hidden rounded-3xl border bg-[#131926] p-5 ${
                  isCancelled ? "border-slate-800/80 opacity-80" : "border-slate-700/80"
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex gap-4">
                    {bk.posterPath && (
                      <img
                        src={bk.posterPath}
                        alt={bk.movieTitle}
                        className="h-28 w-20 shrink-0 rounded-2xl object-cover ring-1 ring-slate-700"
                      />
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-400">{bk.id}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isCancelled
                              ? "bg-slate-800 text-slate-400"
                              : "bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          {bk.status}
                        </span>
                        {bk.isPrimePriorityDeal && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            <Crown className="h-2.5 w-2.5" /> Prime Priority Claim
                          </span>
                        )}
                        {bk.routedToPrimePriority && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            Sent to Prime Pool
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-white">{bk.movieTitle}</h3>
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 text-rose-400" />
                        {bk.theaterName} · {bk.screenName}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-slate-300">
                        <Calendar className="h-3.5 w-3.5 text-rose-400" />
                        {formatShowTime(bk.startTime)} ({formatMinutesLabel(bk.startTime, nowMs)})
                      </p>
                      <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <Armchair className="h-3.5 w-3.5" /> Seats: {bk.seats?.join(", ")}
                      </p>
                    </div>
                  </div>

                  {/* Right Side Pricing & Action */}
                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <div className="w-full rounded-2xl border border-slate-800 bg-[#0B0F19] p-3 text-xs sm:w-56">
                      <div className="flex justify-between text-slate-400">
                        <span>Base</span>
                        <span className="text-slate-200">{formatInr(bk.baseAmount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Handling Fee</span>
                        <span className={bk.handlingFee === 0 ? "text-emerald-400 font-semibold" : "text-slate-200"}>
                          {bk.handlingFee === 0 ? "₹0" : formatInr(bk.handlingFee)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>GST (18% Common)</span>
                        <span className="text-slate-200">{formatInr(bk.gstAmount)}</span>
                      </div>
                      <div className="mt-1.5 flex justify-between border-t border-slate-800 pt-1.5 font-bold text-white">
                        <span>Total Paid</span>
                        <span className="text-rose-400">{formatInr(bk.totalPaid)}</span>
                      </div>
                    </div>

                    {!isCancelled && policy && (
                      <div className="flex flex-col items-start gap-1.5 sm:items-end">
                        {policy.canSelfCancel ? (
                          <button
                            onClick={() => setConfirmTarget(bk)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                              policy.window === "PRIORITY_30_60"
                                ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                                : "border border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                            }`}
                          >
                            Cancel Ticket
                            {policy.window === "PRIORITY_30_60" && " (→ Prime Alert!)"}
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-[11px] font-semibold text-slate-400">
                            <Lock className="h-3.5 w-3.5" />
                            {policy.label}
                          </div>
                        )}
                        <span className="text-[10px] text-slate-500 max-w-[230px] sm:text-right">
                          {policy.description}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Cancel Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-700 bg-[#131926] p-6 shadow-2xl">
            <button
              onClick={() => setConfirmTarget(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-lg font-bold text-white">Cancel Ticket {confirmTarget.id}?</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Movie: <strong className="text-white">{confirmTarget.movieTitle}</strong> · Seats:{" "}
              <strong className="text-amber-300">{confirmTarget.seats.join(", ")}</strong>
            </p>
            <div
              className={`mt-4 rounded-2xl border p-3.5 text-xs ${
                confirmTarget.cancellationPolicy?.window === "PRIORITY_30_60"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                  : "border-slate-700 bg-[#0B0F19] text-slate-300"
              }`}
            >
              {confirmTarget.cancellationPolicy?.window === "PRIORITY_30_60" ? (
                <>
                  <strong className="text-amber-300">Prime Priority Routing Active!</strong> Because showtime is between{" "}
                  <strong>30 and 60 minutes</strong> away, cancelling now sends these seats immediately to active{" "}
                  <strong>₹200/month Prime Members</strong> with ₹0 handling fee.
                </>
              ) : (
                <>
                  Showtime is more than 60 minutes away. Cancelled seats will return immediately to general availability.
                </>
              )}
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setConfirmTarget(null)}
                className="flex-1 rounded-xl border border-slate-700 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Keep Ticket
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
