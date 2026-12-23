/**
 * CinePlus Pricing Engine — Single Source of Truth
 *
 * Core Business Rules:
 * 1. GST (18%) is COMMON for BOTH General Users and Prime Members (₹200/month).
 * 2. Handling Fee (standard ₹35/seat) applies to General Users, and CAN BE REDUCED
 *    for common users via Admin reduction settings or handling-fee promo rules.
 * 3. Prime Members (₹200/month) receive ₹0 Handling Fee on Prime Priority cancelled seats
 *    (tickets cancelled in the last 30–60 mins or last 30 mins), and a reduced/waived
 *    handling fee perk on regular seats as configured by Admin.
 * 4. Cancellation is permitted up to 30 minutes before showtime.
 *    - > 60 mins before show: Standard cancellation -> General Pool
 *    - 30–60 mins before show: Allowed -> Goes to PRIME PRIORITY POOL (alerts ₹200/mo Prime Members)
 *    - < 30 mins before show: Self-service blocked (Admin/emergency release goes to PRIME PRIORITY POOL)
 */

export const PRIME_PLAN_PRICE_INR = 200;
export const GST_RATE = 0.18; // Common 18% GST for ALL users (General & Prime)
export const SELF_CANCEL_CUTOFF_MINS = 30;
export const PRIME_TO_GENERAL_HANDOFF_MINS = 15; // At 15 mins before showtime, unclaimed priority seats open to General Users (2nd priority)
export const PRIME_PRIORITY_WINDOW_START_MINS = 60; // 60 mins -> 30 mins (+ <30m admin release)

/**
 * Determines who has access to a cancelled priority seat right now:
 * - > 15 mins before showtime: "PRIME_TOP_PRIORITY" (Subscribers only, ₹0 handling fee)
 * - 1..15 mins before showtime: "GENERAL_SECOND_PRIORITY" (Open to General Users too; Subscribers keep ₹0 fee)
 * - <= 0 mins: "EXPIRED"
 */
export function getPriorityStage(startTimeIso, nowMs = Date.now()) {
  const minsLeft = getMinutesUntilShow(startTimeIso, nowMs);
  if (minsLeft <= 0) return "EXPIRED";
  if (minsLeft > PRIME_TO_GENERAL_HANDOFF_MINS) return "PRIME_TOP_PRIORITY";
  return "GENERAL_SECOND_PRIORITY";
}

export const ROW_TIERS = {
  A: { tier: "Silver", delta: 0 },
  B: { tier: "Silver", delta: 0 },
  C: { tier: "Gold", delta: 50 },
  D: { tier: "Gold", delta: 50 },
  E: { tier: "Platinum", delta: 110 },
  F: { tier: "Platinum", delta: 110 },
};

export function getSeatTier(seatId) {
  const row = String(seatId || "A")[0].toUpperCase();
  return ROW_TIERS[row] || { tier: "Silver", delta: 0 };
}

export function getSeatPrice(basePrice, seatId) {
  const { delta } = getSeatTier(seatId);
  return Math.round(Number(basePrice) + delta);
}

export function getMinutesUntilShow(startTimeIso, nowMs = Date.now()) {
  const diffMs = new Date(startTimeIso).getTime() - nowMs;
  return diffMs / 60000;
}

export function isSubscriptionActive(user, nowMs = Date.now()) {
  const sub = user?.subscription;
  if (!sub || sub.status !== "ACTIVE") return false;
  return new Date(sub.currentPeriodEnd).getTime() > nowMs;
}

export function getCancellationPolicy(startTimeIso, nowMs = Date.now()) {
  const minsLeft = getMinutesUntilShow(startTimeIso, nowMs);
  if (minsLeft <= 0) {
    return {
      minsLeft: 0,
      window: "STARTED",
      canSelfCancel: false,
      routesToPrimePriority: false,
      label: "Show Started",
      description: "Show has already begun. Cancellation is closed.",
    };
  }
  if (minsLeft <= PRIME_TO_GENERAL_HANDOFF_MINS) {
    return {
      minsLeft: Math.ceil(minsLeft),
      window: "LAST_15",
      canSelfCancel: false,
      routesToPrimePriority: true,
      priorityStage: "GENERAL_SECOND_PRIORITY",
      label: "Last 15 Mins (2nd Priority Open)",
      description:
        "Cancellation closed (30m cutoff). Unclaimed cancelled seats are now open to General Users (2nd priority); Prime Members keep ₹0 handling fee.",
    };
  }
  if (minsLeft < SELF_CANCEL_CUTOFF_MINS) {
    return {
      minsLeft: Math.ceil(minsLeft),
      window: "LAST_30",
      canSelfCancel: false,
      routesToPrimePriority: true,
      priorityStage: "PRIME_TOP_PRIORITY",
      label: "15–30 Mins (Top Priority: Prime)",
      description:
        "Self-service cancellation closes 30 mins before showtime. Cancelled seats stay exclusive to Prime Members until 15 mins before showtime, then open to General Users.",
    };
  }
  if (minsLeft <= PRIME_PRIORITY_WINDOW_START_MINS) {
    return {
      minsLeft: Math.ceil(minsLeft),
      window: "PRIORITY_30_60",
      canSelfCancel: true,
      routesToPrimePriority: true,
      priorityStage: "PRIME_TOP_PRIORITY",
      label: "Prime Priority Window (30–60m)",
      description:
        "Cancellation allowed! Seats go to Prime Members FIRST (top priority, ₹0 handling fee). Any unclaimed seats open to General Users 15 mins before showtime.",
    };
  }
  return {
    minsLeft: Math.ceil(minsLeft),
    window: "STANDARD",
    canSelfCancel: true,
    routesToPrimePriority: false,
    label: "Standard Window (>60m)",
    description:
      "Free cancellation available. Cancelled seats return to general availability.",
  };
}

/**
 * Calculates a complete transparent booking quote.
 */
export function calculateBookingQuote({
  show,
  user,
  seatIds,
  primePriorityPool = {},
  settings,
  promoCode = "",
  nowMs = Date.now(),
}) {
  const uniqueSeats = [...new Set(seatIds || [])];
  const isPrime = isSubscriptionActive(user, nowMs);
  const minsUntilShow = Math.max(0, Math.ceil(getMinutesUntilShow(show.startTime, nowMs)));

  const seatBreakdown = uniqueSeats.map((seatId) => {
    const tierInfo = getSeatTier(seatId);
    const price = getSeatPrice(show.basePrice, seatId);
    const isPrioritySeat = Boolean(primePriorityPool[seatId]);
    return { seatId, tier: tierInfo.tier, price, isPrioritySeat };
  });

  const baseAmount = seatBreakdown.reduce((sum, s) => sum + s.price, 0);
  const prioritySeatCount = seatBreakdown.filter((s) => s.isPrioritySeat).length;
  const allPrioritySeats = uniqueSeats.length > 0 && prioritySeatCount === uniqueSeats.length;
  const hasPrioritySeat = prioritySeatCount > 0;

  const baseHandlingPerSeat = Number(settings?.standardHandlingFeePerSeat ?? 35);
  const commonUserReductionPerSeat = Math.min(
    baseHandlingPerSeat,
    Math.max(0, Number(settings?.commonUserFeeReductionPerSeat ?? 0))
  );
  const primeRegularHandlingPerSeat = Math.min(
    baseHandlingPerSeat,
    Math.max(0, Number(settings?.primeRegularHandlingFeePerSeat ?? 0))
  );

  // Promo codes only reduce HANDLING FEE for common users — NEVER GST!
  const normalizedPromo = String(promoCode || "").trim().toUpperCase();
  const promoMap = {
    SAVEFEE: { discountPerSeat: 15, label: "₹15/seat handling fee reduced" },
    HANDLEZERO: { discountPerSeat: baseHandlingPerSeat, label: "100% handling fee reduced" },
    CINE20: { discountPerSeat: 20, label: "₹20/seat handling fee reduced" },
  };
  const appliedPromo = promoMap[normalizedPromo] || null;

  let handlingFeeBeforeDiscount = baseHandlingPerSeat * uniqueSeats.length;
  let handlingFee = 0;
  let handlingFeeDiscount = 0;
  let handlingReason = "";

  if (isPrime) {
    // Prime Member: ₹0 handling fee on Prime Priority cancelled seats; configured Prime rate on regular seats
    handlingFee = seatBreakdown.reduce((sum, s) => {
      if (s.isPrioritySeat) return sum;
      return sum + primeRegularHandlingPerSeat;
    }, 0);
    handlingFeeDiscount = Math.max(0, handlingFeeBeforeDiscount - handlingFee);
    handlingReason = allPrioritySeats
      ? "Prime Priority Perk — ₹0 Handling Fee"
      : hasPrioritySeat
        ? "Prime Member — ₹0 Fee on Priority Seats"
        : primeRegularHandlingPerSeat === 0
          ? "Prime Member — ₹0 Handling Fee"
          : `Prime Member — Reduced ₹${primeRegularHandlingPerSeat}/seat`;
  } else {
    // Common/General User: standard fee reduced by Admin setting + optional handling-fee promo
    const perSeatReduction = Math.min(
      baseHandlingPerSeat,
      commonUserReductionPerSeat + (appliedPromo ? appliedPromo.discountPerSeat : 0)
    );
    const effectivePerSeat = Math.max(0, baseHandlingPerSeat - perSeatReduction);
    handlingFee = effectivePerSeat * uniqueSeats.length;
    handlingFeeDiscount = Math.max(0, handlingFeeBeforeDiscount - handlingFee);
    if (appliedPromo) {
      handlingReason = `Common User Fee Reduced (${normalizedPromo}: ${appliedPromo.label})`;
    } else if (commonUserReductionPerSeat > 0) {
      handlingReason = `Common User Fee Reduced (-₹${commonUserReductionPerSeat}/seat)`;
    } else {
      handlingReason = `Standard Handling Fee (₹${baseHandlingPerSeat}/seat)`;
    }
  }

  // IMPORTANT: GST (18%) is COMMON for BOTH General Users AND Prime Members!
  const taxableAmount = baseAmount + handlingFee;
  const gstAmount = Math.round(taxableAmount * GST_RATE);
  const totalPayable = taxableAmount + gstAmount;

  return {
    seatCount: uniqueSeats.length,
    seats: seatBreakdown,
    baseAmount,
    handlingFeeBeforeDiscount,
    handlingFee,
    handlingFeeDiscount,
    handlingReason,
    promoCode: appliedPromo ? normalizedPromo : "",
    promoApplied: Boolean(appliedPromo && !isPrime),
    gstRate: GST_RATE,
    gstRatePercent: 18,
    taxableAmount,
    gstAmount,
    totalPayable,
    isPrimeMember: isPrime,
    isPrimePriorityDeal: Boolean(isPrime && hasPrioritySeat),
    hasPrioritySeat,
    allPrioritySeats,
    minutesUntilShow: minsUntilShow,
    primePlanPriceInr: PRIME_PLAN_PRICE_INR,
    gstNote: "18% GST is common for both General Users and Prime Members.",
  };
}
