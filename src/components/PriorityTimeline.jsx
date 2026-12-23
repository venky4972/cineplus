import React from "react";
import { Crown, Users, Clock, Film } from "lucide-react";

/**
 * Interactive visual timeline explaining the exact cancellation & 15-min handoff rule:
 * - > 60m: Cancel freely, returns to everyone
 * - 30m–60m: Cancel allowed → seats go to Prime Subscribers first (₹0 handling fee)
 * - 15m–30m: Cancel closed; Prime Subscribers still hold top priority
 * - Last 15m: Any unclaimed seats open to General Users (2nd priority)
 */
export default function PriorityTimeline({ minsLeft = null }) {
  const steps = [
    {
      id: "cancel",
      title: "Cancel Anytime",
      range: "Until 30m before",
      detail: "Plans changed? Cancel your ticket freely before the 30-min mark.",
      icon: Clock,
      accent: "text-sky-300 bg-sky-500/15 border-sky-500/30",
      active: minsLeft !== null && minsLeft > 30,
    },
    {
      id: "prime",
      title: "1st Priority · Prime",
      range: "60m → 15m before",
      detail: "₹200/mo members get first pick with ₹0 handling fee.",
      icon: Crown,
      accent: "text-amber-300 bg-amber-500/15 border-amber-500/40",
      active: minsLeft !== null && minsLeft <= 60 && minsLeft > 15,
    },
    {
      id: "general",
      title: "2nd Priority · Everyone",
      range: "Last 15m",
      detail: "Unclaimed seats open to all users (standard/reduced fee).",
      icon: Users,
      accent: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
      active: minsLeft !== null && minsLeft > 0 && minsLeft <= 15,
    },
    {
      id: "show",
      title: "Showtime",
      range: "Lights down",
      detail: "18% GST is common for both Prime & general bookings.",
      icon: Film,
      accent: "text-rose-300 bg-rose-500/15 border-rose-500/30",
      active: minsLeft !== null && minsLeft <= 0,
    },
  ];

  return (
    <div className="rounded-3xl border border-slate-800/90 bg-gradient-to-br from-[#131a29] to-[#0f1522] p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-rose-400">
            How last-minute seats work
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-white">
            Fair, simple &amp; transparent before showtime
          </h3>
        </div>
        <span className="rounded-full border border-slate-700/80 bg-[#0B0F19] px-3 py-1 text-[11px] text-slate-300">
          GST <strong className="text-white">18%</strong> same for everyone
        </span>
      </div>

      {/* Horizontal Flow */}
      <div className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <div
              key={step.id}
              className={`group relative rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 ${
                step.active
                  ? "border-amber-400/70 bg-amber-500/10 shadow-lg shadow-amber-950/20"
                  : "border-slate-800/90 bg-[#0B0F19]/80 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${step.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-mono text-[10px] font-semibold text-slate-500">
                  0{i + 1}
                </span>
              </div>
              <p className="mt-3 text-[11px] font-semibold text-slate-400">{step.range}</p>
              <h4 className="mt-0.5 text-sm font-bold text-white">{step.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{step.detail}</p>
              {step.active && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  Active now
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
