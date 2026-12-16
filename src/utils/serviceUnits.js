// Single source of truth for how each service type is priced and
// displayed. `unit` is the label on the sitter's base-rate input and
// the "/ per X" suffix throughout the app. `pricedBy` drives the
// booking-total math on the owner side and the server-side validation
// on the backend (mirror this file in backend/src/utils/serviceUnits.js
// when adding a new service).
//
// Product decision (2026-07-08, per client): House Sitting, Drop-In,
// Day Care, and Pet Walking are all hour-based — the sitter works a
// few hours within a single day (owners pick a time window in the
// search flow and total = baseRate × hours). Only Boarding is
// day-based (an overnight/multi-day stay; owners pick a date range,
// total = baseRate × days).

export const SERVICE_UNITS = {
  BOARDING:       { unit: 'day',  pricedBy: 'days'  },
  HOUSE_SITTING:  { unit: 'hour', pricedBy: 'hours' },
  DROP_IN_VISITS: { unit: 'hour', pricedBy: 'hours' },
  DAY_CARE:       { unit: 'hour', pricedBy: 'hours' },
  PET_WALKING:    { unit: 'hour', pricedBy: 'hours' },
};

// Safe lookup — returns 'day' defaults for any unknown/legacy service
// type so display code never blows up if a new type ships without
// updating this map.
export function getServiceUnit(serviceType) {
  return SERVICE_UNITS[serviceType] || { unit: 'day', pricedBy: 'days' };
}

export function isHourBasedService(serviceType) {
  return getServiceUnit(serviceType).pricedBy === 'hours';
}

// True barter: TreatCoins have no cash value and no exchange rate. This
// helper (name kept for existing callers) tells sitters what a coin rate
// earns in barter credit, or null when the rate is empty/zero.
export function formatEarnRange(coins) {
  const c = parseFloat(coins) || 0;
  if (c <= 0) return null;
  return `You'll earn ${c.toLocaleString()} TreatCoins at this rate, to spend when a member sits for your pet. TreatCoins cannot be bought or cashed out and have no cash value.`;
}

// Duration in whole hours between two HH:mm strings. Rounds up so a
// 30-minute booking bills as one hour — matching how the sitter's
// base rate is quoted.
export function hoursBetween(startTimeHHmm, endTimeHHmm) {
  if (!startTimeHHmm || !endTimeHHmm) return 0;
  const parse = (s) => {
    const [h, m] = s.split(':').map((n) => parseInt(n, 10));
    return h * 60 + m;
  };
  const mins = parse(endTimeHHmm) - parse(startTimeHHmm);
  if (mins <= 0) return 0;
  return Math.ceil(mins / 60);
}

// Whole days between two ISO date strings. Same convention as before —
// a same-day booking counts as 1 day, not 0.
export function daysBetween(startISO, endISO) {
  if (!startISO || !endISO) return 0;
  const ms = new Date(endISO).getTime() - new Date(startISO).getTime();
  if (Number.isNaN(ms)) return 0;
  const days = Math.round(ms / (1000 * 60 * 60 * 24));
  return days > 0 ? days : 1;
}
