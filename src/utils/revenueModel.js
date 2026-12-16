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
  bookingServiceFee: { enabled: false, amountUsd: BOOKING_SERVICE_FEE_USD, firstCompletedBookingFree: true },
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
      // Policy default; only an explicit false from the backend turns
      // the first-completed-free promise off in copy. The backend
      // charge row remains the truth for any specific booking.
      firstCompletedBookingFree: fee.firstCompletedBookingFree !== false,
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

// Fee disclosure shown before a barter booking is confirmed. Returns
// null while the flag is off so no fee copy renders at all.
export function bookingFeeDisclosure(revenue) {
  const fee = revenue?.bookingServiceFee;
  if (!fee?.enabled) return null;
  const amount = formatUsd(fee.amountUsd);
  return {
    headline: fee.firstCompletedBookingFree
      ? `First completed booking free, then ${amount}`
      : `${amount} per completed booking`,
    body: fee.firstCompletedBookingFree
      ? `Your first completed booking has no service fee. After that, a ${amount} service fee by card applies per completed booking, paid by you, the owner, only when the booking completes — never if it is cancelled or declined. This is OkTreat's service fee for matching and support — it does not buy TreatCoins. TreatCoins are barter only: earned by sitting, spent on sitting, never bought or cashed out.`
      : `Paid by card by you, the owner, per completed barter booking — only when the booking completes, never if it is cancelled or declined. This is OkTreat's service fee for matching and support — it does not buy TreatCoins. TreatCoins are barter only: earned by sitting, spent on sitting, never bought or cashed out.`,
  };
}

// Pay-surface state for one booking on BookingDetail. Hidden unless
// the flag is on, the viewer is the owner, and the booking is barter.
// `fee` is GET /revenue/bookings/:id/booking-fee data when loaded;
// before that the booking snapshot fields are used. Backend status is
// authoritative: WAIVED (first completed) and PAID are never payable.
export function bookingFeePayState(revenue, { booking, fee, isOwner } = {}) {
  const cfg = revenue?.bookingServiceFee;
  if (!cfg?.enabled || !isOwner || !booking) return { kind: 'hidden' };
  if (String(booking.bookingType || 'BARTER').toUpperCase() === 'PAID') return { kind: 'hidden' };
  const status = String(fee?.status || booking.bookingFeeStatus || 'NONE').toUpperCase();
  const amountCents = Number.isFinite(fee?.amountCents) ? fee.amountCents : booking.bookingFeeCents;
  const amountUsd = Number.isFinite(amountCents) ? amountCents / 100 : cfg.amountUsd;
  const bookingStatus = String(booking.status || '').toUpperCase();
  if (status === 'WAIVED' || fee?.waivedFirstBooking) {
    return { kind: 'waived', amountUsd: 0, headline: 'No service fee', body: 'Your first completed booking has no service fee. Nothing to pay.' };
  }
  if (status === 'PAID') {
    return { kind: 'paid', amountUsd, headline: 'Service fee paid', body: `${formatUsd(amountUsd)} booking service fee paid. Thank you.` };
  }
  if (bookingStatus === 'COMPLETED' && (status === 'PENDING' || status === 'FAILED' || fee?.payable)) {
    return {
      kind: 'payable',
      amountUsd: amountUsd > 0 ? amountUsd : cfg.amountUsd,
      headline: 'Booking service fee due',
      body: `${formatUsd(amountUsd > 0 ? amountUsd : cfg.amountUsd)} by card for this completed booking. This is OkTreat's service fee — it does not buy TreatCoins.`,
      retry: status === 'FAILED',
    };
  }
  if (['CANCELLED', 'DECLINED', 'EXPIRED'].includes(bookingStatus) || status === 'VOID') {
    return { kind: 'hidden' };
  }
  const disclosure = bookingFeeDisclosure(revenue);
  return { kind: 'disclosure', amountUsd: cfg.amountUsd, headline: disclosure.headline, body: disclosure.body };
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
