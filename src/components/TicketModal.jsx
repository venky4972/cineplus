import React from "react";
import { CheckCircle2, Crown, X, Calendar, MapPin, Armchair, QrCode, ArrowRight, Mail, ExternalLink } from "lucide-react";
import { formatInr, formatShowTime } from "../lib/api.js";

export default function TicketModal({ booking, onClose, onViewBookings }) {
  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-700 bg-[#131926] shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-full bg-black/40 p-1.5 text-slate-200 backdrop-blur hover:bg-black/60"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Success header */}
        <div className="bg-gradient-to-br from-emerald-600/30 via-[#131926] to-[#131926] px-6 pt-6 pb-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-xl font-bold text-white">Booking Confirmed!</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Booking ID: <span className="font-mono font-semibold text-slate-200">{booking.id}</span>
          </p>
          {booking.isPrimePriorityDeal && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
              <Crown className="h-3.5 w-3.5" /> Prime Priority Claim — ₹0 Handling Fee
            </div>
          )}
        </div>

        {/* Boarding pass body */}
        <div className="mx-5 rounded-2xl border border-slate-800 bg-[#0B0F19] p-4">
          <div className="flex gap-3">
            {booking.posterPath && (
              <img
                src={booking.posterPath}
                alt={booking.movieTitle}
                className="h-24 w-16 rounded-xl object-cover ring-1 ring-slate-700"
              />
            )}
            <div className="flex-1 min-w-0">
              <h3 className="truncate text-base font-bold text-white">{booking.movieTitle}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                <span className="truncate">{booking.theaterName} · {booking.screenName}</span>
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                <span>Today, {formatShowTime(booking.startTime)}</span>
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <Armchair className="h-3.5 w-3.5 shrink-0" />
                <span>Seats: {booking.seats?.join(", ")}</span>
              </p>
            </div>
          </div>

          <div className="my-3 border-t border-dashed border-slate-700" />

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>Base Ticket Fare</span>
              <span>{formatInr(booking.baseAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Handling Fee</span>
              <span className={booking.handlingFee === 0 ? "font-semibold text-emerald-400" : ""}>
                {booking.handlingFee === 0 ? "₹0 (Waived)" : formatInr(booking.handlingFee)}
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>GST ({booking.gstRatePercent || 18}% Common)</span>
              <span>{formatInr(booking.gstAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
              <span>Total Paid</span>
              <span className="text-rose-400">{formatInr(booking.totalPaid)}</span>
            </div>
            {booking.paymentRef && (
              <div className="flex justify-between pt-1 text-[10px] text-slate-400">
                <span>{booking.paymentMethod || "Verified Payment"}</span>
                <span className="font-mono text-emerald-400">{booking.paymentRef}</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-900/90 px-3 py-2">
            <div className="text-[10px] leading-snug text-slate-400">
              Cancel allowed up to <strong className="text-slate-200">30 mins</strong> before showtime.
              <br />30–60m cancellations route to Prime Members.
            </div>
            <QrCode className="h-8 w-8 text-slate-300 shrink-0" />
          </div>

          {booking.emailStatus && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0 text-emerald-200">
                <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {booking.emailStatus.sent
                    ? `Emailed to ${booking.emailStatus.to}`
                    : `Ticket ready for ${booking.emailStatus.to}`}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {booking.emailStatus.pdfUrl && (
                  <a
                    href={booking.emailStatus.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-500"
                  >
                    PDF
                  </a>
                )}
                {booking.emailStatus.previewUrl && (
                  <a
                    href={booking.emailStatus.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    Email <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2.5 p-5">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            Done
          </button>
          <button
            onClick={() => {
              onClose();
              onViewBookings();
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500"
          >
            View My Tickets <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
