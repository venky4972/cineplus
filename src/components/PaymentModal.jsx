import React, { useState } from "react";
import {
  X,
  ShieldCheck,
  Smartphone,
  CreditCard,
  Landmark,
  Wallet,
  Lock,
  CheckCircle2,
  Loader2,
  QrCode,
  AlertCircle,
} from "lucide-react";
import { formatInr } from "../lib/api.js";

const TABS = [
  { id: "upi", label: "UPI / QR", icon: Smartphone },
  { id: "card", label: "Card", icon: CreditCard },
  { id: "netbanking", label: "Net Banking", icon: Landmark },
  { id: "wallet", label: "Wallet", icon: Wallet },
];

const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra"];
const WALLETS = ["Paytm Wallet", "Amazon Pay", "PhonePe Wallet", "Freecharge"];

export default function PaymentModal({
  isOpen,
  onClose,
  title = "CinePlus Secure Checkout",
  subtitle = "",
  amount = 0,
  breakdown = null,
  onSuccess,
}) {
  const [tab, setTab] = useState("upi");
  const [upiId, setUpiId] = useState("venky@upi");
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 8910");
  const [cardName, setCardName] = useState("CinePlus Member");
  const [cardExpiry, setCardExpiry] = useState("08/29");
  const [cardCvv, setCardCvv] = useState("427");
  const [bank, setBank] = useState("HDFC Bank");
  const [wallet, setWallet] = useState("Paytm Wallet");

  const [phase, setPhase] = useState("idle"); // idle | processing | success | failed
  const [errorMsg, setErrorMsg] = useState("");
  const [paymentRef, setPaymentRef] = useState("");

  if (!isOpen) return null;

  function getMethodLabel() {
    if (tab === "upi") return `UPI (${upiId || "QR Scan"})`;
    if (tab === "card") return `Card ending ${String(cardNumber).replace(/\D/g, "").slice(-4) || "8910"}`;
    if (tab === "netbanking") return `Net Banking · ${bank}`;
    return wallet;
  }

  async function handlePay({ simulateFail = false } = {}) {
    setErrorMsg("");
    if (tab === "upi" && upiId.trim() && !upiId.includes("@")) {
      setErrorMsg("Enter a valid UPI ID (example: name@upi) or clear it to use QR.");
      return;
    }
    if (tab === "card" && cardCvv.trim().length < 3) {
      setErrorMsg("Enter a valid 3-digit CVV.");
      return;
    }

    setPhase("processing");
    await new Promise((r) => setTimeout(r, 1200));

    if (simulateFail) {
      setPhase("failed");
      setErrorMsg("Bank declined the test transaction (simulated). Please retry.");
      return;
    }

    const refId = `pay_CP${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    setPaymentRef(refId);
    setPhase("success");

    try {
      await onSuccess({
        paymentMethod: getMethodLabel(),
        paymentRef: refId,
      });
      await new Promise((r) => setTimeout(r, 700));
      setPhase("idle");
      onClose();
    } catch (err) {
      setPhase("failed");
      setErrorMsg(err.message || "Payment succeeded, but booking confirmation failed.");
    }
  }

  function handleSafeClose() {
    if (phase === "processing") return;
    setPhase("idle");
    setErrorMsg("");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-700 bg-[#131926] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 bg-gradient-to-r from-[#0B0F19] via-[#171f33] to-[#291320] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-xs font-extrabold text-white">
                C+
              </span>
              <h3 className="text-base font-bold text-white">{title}</h3>
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">To Pay</p>
              <p className="text-lg font-extrabold text-white">{formatInr(amount)}</p>
            </div>
            <button
              onClick={handleSafeClose}
              disabled={phase === "processing"}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {phase === "processing" ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-rose-500" />
            <h4 className="mt-4 text-base font-bold text-white">Processing Payment Securely…</h4>
            <p className="mt-1 text-xs text-slate-400">
              Verifying {getMethodLabel()} · Please do not close this window.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <Lock className="h-3 w-3" /> 256-bit Encrypted Test Gateway
            </div>
          </div>
        ) : phase === "success" ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h4 className="mt-4 text-lg font-bold text-white">Payment Successful!</h4>
            <p className="mt-1 text-xs text-slate-300">
              Transaction ID: <span className="font-mono font-bold text-emerald-300">{paymentRef}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-400">Confirming your order…</p>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-4">
            {/* Compact Breakdown Strip */}
            {breakdown && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0B0F19] px-4 py-2.5 text-[11px] text-slate-300">
                <span>Base: <strong className="text-white">{formatInr(breakdown.baseAmount)}</strong></span>
                <span>
                  Handling:{" "}
                  <strong className={breakdown.handlingFee === 0 ? "text-emerald-400" : "text-white"}>
                    {breakdown.handlingFee === 0 ? "₹0" : formatInr(breakdown.handlingFee)}
                  </strong>
                </span>
                <span className="text-sky-300">
                  GST (18%): <strong className="text-white">{formatInr(breakdown.gstAmount)}</strong>
                </span>
              </div>
            )}

            {/* Method Tabs */}
            <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-[#0B0F19] p-1">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { setTab(t.id); setErrorMsg(""); setPhase("idle"); }}
                    className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
                      active ? "bg-rose-600 text-white shadow" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Method Fields */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-4">
              {tab === "upi" && (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex shrink-0 flex-col items-center rounded-xl border border-slate-700 bg-white p-2.5 text-slate-900">
                    <QrCode className="h-20 w-20" />
                    <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-slate-600">
                      Scan Demo QR
                    </span>
                  </div>
                  <div className="flex-1 space-y-2.5">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      Or enter UPI ID (GPay / PhonePe / Paytm)
                    </label>
                    <input
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi"
                      className="w-full rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      {["GPay", "PhonePe", "Paytm", "BHIM"].map((app) => (
                        <span
                          key={app}
                          className="rounded-full border border-slate-700 bg-[#131926] px-2.5 py-0.5 text-slate-300"
                        >
                          {app}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === "card" && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">Card Number</label>
                    <input
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 font-mono text-xs text-white focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">Name on Card</label>
                    <input
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">Expiry</label>
                      <input
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/YY"
                        className="w-full rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 font-mono text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">CVV</label>
                      <input
                        type="password"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#131926] px-3 py-2 font-mono text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {tab === "netbanking" && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BANKS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBank(b)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        bank === b
                          ? "border-rose-500 bg-rose-500/15 text-white"
                          : "border-slate-700 bg-[#131926] text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}

              {tab === "wallet" && (
                <div className="grid grid-cols-2 gap-2">
                  {WALLETS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWallet(w)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        wallet === w
                          ? "border-rose-500 bg-rose-500/15 text-white"
                          : "border-slate-700 bg-[#131926] text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => handlePay({ simulateFail: false })}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-950/40 transition hover:brightness-110"
            >
              <ShieldCheck className="h-4 w-4" />
              Pay {formatInr(amount)} Now
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-emerald-400" />
                Simulated Test Mode — no real money charged
              </span>
              <button
                type="button"
                onClick={() => handlePay({ simulateFail: true })}
                className="text-slate-500 underline hover:text-rose-300"
              >
                Simulate Failed Payment
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
