// Revenue outside the coins (Patrick-approved prices, 2026-12-16).
// TreatCoins stay true barter: never bought, never cashed out, no cash
// value. Money comes from (a) a card service fee per completed barter
// booking, (b) Plus membership, and (c) an optional paid-sitter lane.
// Every surface is behind a remote-config flag, default OFF, until the
// backend, store products, and Stripe Connect onboarding are live.
export const BOOKING_SERVICE_FEE_USD = 4.99;
export const PLUS_MONTHLY_USD = 6.99;
export const PLUS_YEARLY_USD = 59;
export const PAID_LANE_PLATFORM_FEE_PERCENT = 15;

export const DEFAULT_REVENUE_CONFIG = {
  bookingServiceFee: { enabled: false, amountUsd: BOOKING_SERVICE_FEE_USD },
  plusMembership: { enabled: false, monthlyUsd: PLUS_MONTHLY_USD, yearlyUsd: PLUS_YEARLY_USD },
  paidSitterLane: { enabled: false, platformFeePercent: PAID_LANE_PLATFORM_FEE_PERCENT },
};

const positiveNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

// Normalize whatever remote config sends. Flags are strictly opt-in:
// only boolean true enables a surface, so a missing/partial backend
// config can never turn payments on by accident.
export function normalizeRevenueConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {};
  const fee = cfg.bookingServiceFee || {};
  const plus = cfg.plusMembership || {};
  const paid = cfg.paidSitterLane || {};
  return {
    bookingServiceFee: {
      enabled: fee.enabled === true,
      amountUsd: positiveNumber(fee.amountUsd, BOOKING_SERVICE_FEE_USD),
    },
    plusMembership: {
      enabled: plus.enabled === true,
      monthlyUsd: positiveNumber(plus.monthlyUsd, PLUS_MONTHLY_USD),
      yearlyUsd: positiveNumber(plus.yearlyUsd, PLUS_YEARLY_USD),
    },
    paidSitterLane: {
      enabled: paid.enabled === true,
      platformFeePercent: positiveNumber(paid.platformFeePercent, PAID_LANE_PLATFORM_FEE_PERCENT),
    },
  };
}

export function formatUsd(amount) {
  const n = Number(amount) || 0;
  return `US$${n.toFixed(2)}`;
}

// A booking is exactly one lane, chosen before acceptance. Paid only when
// the lane flag is on AND the sitter/booking is explicitly marked paid;
// everything else is barter. Hard separation: paid bookings earn no
// coins, barter bookings pay no cash to the sitter.
export function resolveBookingLane(revenue, { sitter, bookingLane } = {}) {
  if (!revenue?.paidSitterLane?.enabled) return 'barter';
  if (bookingLane === 'PAID' || bookingLane === 'paid') return 'paid';
  if (sitter?.bookingLane === 'PAID' || sitter?.paidSitter === true || sitter?.paidLaneEnabled === true) return 'paid';
  return 'barter';
}
