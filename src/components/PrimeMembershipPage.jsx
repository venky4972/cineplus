import React, { useState } from "react";
import {
  Crown,
  Check,
  X as XIcon,
  ShieldCheck,
  Bell,
  Clock,
  Sparkles,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { apiFetch, formatInr, formatDateShort, formatShowTime } from "../lib/api.js";
import PriorityTimeline from "./PriorityTimeline.jsx";
import PaymentModal from "./PaymentModal.jsx";

export default function PrimeMembershipPage({ user, catalog, navigate, onUserUpdate, onOpenAuth }) {
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);

  const stdFee = catalog?.settings?.standardHandlingFeePerSeat ?? 35;
  const commonRed = catalog?.settings?.commonUserFeeReductionPerSeat ?? 0;
  const effectiveGeneralFee = Math.max(0, stdFee - commonRed);
  const primeShows = (catalog?.shows || []).filter((s) => (s.availability?.prioritySeatCount || 0) > 0);

  function handleActivate() {
    if (!user) return onOpenAuth();
    setError("");
    setStatusMsg("");
    setPaymentOpen(true);
  }

  async function handlePrimePaymentComplete({ paymentMethod, paymentRef }) {
    setBusy(true);
    try {
      const data = await apiFetch("/api/subscriptions/activate", {
        method: "POST",
        body: JSON.stringify({ paymentMethod, paymentRef }),
      });
      onUserUpdate(data.user);
      setStatusMsg(`${data.message} (Txn: ${paymentRef})`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelSub() {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const data = await apiFetch("/api/subscriptions/cancel", { method: "POST" });
      onUserUpdate(data.user);
      setStatusMsg(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Example comparison math for 2 Gold tickets @ ₹330 each = ₹660 base
  const exampleBase = 660;
  const genHandling = effectiveGeneralFee * 2;
  const genGst = Math.round((exampleBase + genHandling) * 0.18);
  const genTotal = exampleBase + genHandling + genGst;

  const primeHandling = 0;
  const primeGst = Math.round((exampleBase + primeHandling) * 0.18);
  const primeTotal = exampleBase + primeHandling + primeGst;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-[#131926] to-[#0B0F19] p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            <Crown className="h-3.5 w-3.5" /> CinePlus Prime Membership Mode
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            First Priority on Cancelled Seats.{" "}
            <span className="text-amber-400">Zero Handling Fee.</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            Subscribe for just <strong className="text-white">₹200 / month</strong>. Whenever any ticket is cancelled in the{" "}
            <strong className="text-amber-300">last 30–60 minutes</strong> or{" "}
            <strong className="text-amber-300">last 30 minutes</strong> before showtime, it reaches active Prime Members first — with{" "}
            <strong className="text-emerald-300">₹0 handling fee</strong>.{" "}
            <strong className="text-white">18% GST remains common</strong> for both general users and Prime members.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            {user?.isPrime ? (
              <>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-3 text-sm font-bold text-emerald-300">
                  <Check className="h-4 w-4" /> Active Prime Pass · Valid till{" "}
                  {formatDateShort(user.subscription?.currentPeriodEnd)}
                </div>
                <button
                  onClick={handleCancelSub}
                  disabled={busy}
                  className="rounded-2xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
                >
                  Cancel Subscription
                </button>
              </>
            ) : (
              <button
                onClick={handleActivate}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-900/30 transition hover:brightness-110 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
                Activate Prime Membership — ₹200 / month
              </button>
            )}
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-200">
              {statusMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}
        </div>
      </section>

      {/* Transparent Comparison Table */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* General User */}
        <div className="rounded-3xl border border-slate-800 bg-[#131926] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">General User</h2>
              <p className="text-xs text-slate-400">Standard pay-per-booking access</p>
            </div>
            <span className="text-2xl font-extrabold text-white">₹0<span className="text-xs font-normal text-slate-400">/mo</span></span>
          </div>

          <ul className="mt-6 space-y-3 text-xs">
            <li className="flex items-center gap-2.5 text-slate-300">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" /> Cancel allowed up to 30 mins before showtime
            </li>
            <li className="flex items-center gap-2.5 text-slate-300">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" /> Handling fee: <strong className="text-white">{formatInr(effectiveGeneralFee)}/seat</strong> (reducible via coupons/ops)
            </li>
            <li className="flex items-center gap-2.5 text-slate-300">
              <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" /> GST: <strong className="text-white">18% (Common for all users)</strong>
            </li>
            <li className="flex items-center gap-2.5 text-slate-500">
              <XIcon className="h-4 w-4 text-slate-600 shrink-0" /> No first priority on 30–60m / last 30m cancelled seats
            </li>
            <li className="flex items-center gap-2.5 text-slate-500">
              <XIcon className="h-4 w-4 text-slate-600 shrink-0" /> No instant last-hour cancellation alerts
            </li>
          </ul>

          <div className="mt-6 rounded-2xl border border-slate-800 bg-[#0B0F19] p-4 text-xs">
            <p className="font-bold text-slate-300">Example: 2 Gold Seats (₹660 Base)</p>
            <div className="mt-2 space-y-1 text-slate-400">
              <div className="flex justify-between"><span>Ticket Base</span><span>{formatInr(exampleBase)}</span></div>
              <div className="flex justify-between"><span>Handling Fee ({formatInr(effectiveGeneralFee)} × 2)</span><span>{formatInr(genHandling)}</span></div>
              <div className="flex justify-between text-sky-300"><span>GST (18% Common)</span><span>{formatInr(genGst)}</span></div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold text-white"><span>Total Payable</span><span>{formatInr(genTotal)}</span></div>
            </div>
          </div>
        </div>

        {/* Prime Member */}
        <div className="relative rounded-3xl border border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-[#131926] p-6 shadow-xl shadow-amber-950/20">
          <span className="absolute -top-3 right-6 rounded-full bg-amber-400 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
            First Priority
          </span>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Crown className="h-5 w-5 text-amber-400" /> Prime Member
              </h2>
              <p className="text-xs text-amber-200/80">Priority access + ₹0 handling fee</p>
            </div>
            <span className="text-2xl font-extrabold text-amber-300">₹200<span className="text-xs font-normal text-slate-300">/mo</span></span>
          </div>

          <ul className="mt-6 space-y-3 text-xs">
            <li className="flex items-center gap-2.5 text-slate-100">
              <Bell className="h-4 w-4 text-amber-400 shrink-0" /> Instant alerts when seats cancel in <strong>30–60m &amp; last 30m</strong>
            </li>
            <li className="flex items-center gap-2.5 text-slate-100">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" /> <strong>First priority lock</strong> on cancelled seats before general users
            </li>
            <li className="flex items-center gap-2.5 text-slate-100">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" /> Handling fee: <strong className="text-emerald-300">₹0 / seat</strong> on Prime priority seats
            </li>
            <li className="flex items-center gap-2.5 text-slate-100">
              <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" /> GST: <strong className="text-white">18% (Common — same as General Users)</strong>
            </li>
            <li className="flex items-center gap-2.5 text-slate-100">
              <Clock className="h-4 w-4 text-rose-400 shrink-0" /> Cancel allowed up to 30 mins before showtime
            </li>
          </ul>

          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-[#0B0F19] p-4 text-xs">
            <p className="font-bold text-amber-300">Example: 2 Priority Gold Seats (₹660 Base)</p>
            <div className="mt-2 space-y-1 text-slate-400">
              <div className="flex justify-between"><span>Ticket Base</span><span>{formatInr(exampleBase)}</span></div>
              <div className="flex justify-between text-emerald-400 font-semibold"><span>Handling Fee (Prime Perk)</span><span>₹0</span></div>
              <div className="flex justify-between text-sky-300"><span>GST (18% Common)</span><span>{formatInr(primeGst)}</span></div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold text-white"><span>Total Payable</span><span className="text-emerald-400">{formatInr(primeTotal)}</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 30m -> 15m Timeline */}
      <PriorityTimeline />

      {/* Active Prime Priority Seats Feed */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Live Priority Cancelled Seats</h2>
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            {primeShows.length} Show{primeShows.length === 1 ? "" : "s"} Active
          </span>
        </div>

        {primeShows.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#131926] p-8 text-center text-sm text-slate-400">
            No cancelled priority seats available right now. Try cancelling a booking in the 30–60m window from <strong>My Tickets</strong> to see it pop up here in real time!
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {primeShows.map((show) => (
              <div
                key={show.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-amber-500/40 bg-[#131926] p-4"
              >
                <div>
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    <Crown className="h-3 w-3" /> {show.availability.prioritySeatCount} Priority Seat{show.availability.prioritySeatCount > 1 ? "s" : ""}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-white">{show.movieTitle}</h3>
                  <p className="text-xs text-slate-400">
                    {show.theaterName} · {formatShowTime(show.startTime)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-amber-300">
                    Seats: {Object.keys(show.availability.primePriorityPool || {}).join(", ")}
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/shows/${show.id}`)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  Claim <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      <PaymentModal
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Prime Membership Checkout"
        subtitle="CinePlus Prime Pass · ₹200 / month (30-day cycle)"
        amount={200}
        onSuccess={handlePrimePaymentComplete}
      />
    </div>
  );
}
