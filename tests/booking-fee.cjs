const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (p) => fs.readFileSync(p, 'utf8');
const ctx = {};
vm.runInNewContext(read('src/utils/revenueModel.js').replace(/export /g, '') +
  '\nthis.m = { normalizeRevenueConfig, bookingFeeDisclosure, bookingFeePayState, DEFAULT_REVENUE_CONFIG };', ctx);
const { normalizeRevenueConfig, bookingFeeDisclosure, bookingFeePayState } = ctx.m;
const off = normalizeRevenueConfig({});
const on = normalizeRevenueConfig({ bookingServiceFee: { enabled: true, amountUsd: 4.99, firstCompletedBookingFree: true } });

test('fee disclosure hidden flag-off, first-free then US$4.99 flag-on', () => {
  assert.equal(off.bookingServiceFee.enabled, false);
  assert.equal(bookingFeeDisclosure(off), null);
  const d = bookingFeeDisclosure(on);
  assert.match(d.headline, /First completed booking free, then US\$4\.99/);
  assert.match(d.body, /first completed booking has no service fee/);
  assert.match(d.body, /only when the booking completes/);
  assert.match(d.body, /does not buy TreatCoins/);
  const contact = read('src/screens/services/ContactSitterScreen.js');
  assert.ok(contact.includes('bookingFeeDisclosure(revenue)'));
});

test('pay state: hidden off/sitter/paid, waived/paid not payable, pending payable', () => {
  const completed = { id: 'b1', status: 'COMPLETED', bookingType: 'BARTER', bookingFeeStatus: 'PENDING', bookingFeeCents: 499 };
  assert.equal(bookingFeePayState(off, { booking: completed, isOwner: true }).kind, 'hidden');
  assert.equal(bookingFeePayState(on, { booking: completed, isOwner: false }).kind, 'hidden');
  assert.equal(bookingFeePayState(on, { booking: { ...completed, bookingType: 'PAID' }, isOwner: true }).kind, 'hidden');
  assert.equal(bookingFeePayState(on, { booking: { ...completed, status: 'CANCELLED' }, isOwner: true }).kind, 'hidden');
  const waived = bookingFeePayState(on, { booking: completed, fee: { status: 'WAIVED', amountCents: 0, waivedFirstBooking: true, payable: false }, isOwner: true });
  assert.equal(waived.kind, 'waived'); assert.equal(waived.amountUsd, 0);
  assert.equal(bookingFeePayState(on, { booking: completed, fee: { status: 'PAID', amountCents: 499 }, isOwner: true }).kind, 'paid');
  const payable = bookingFeePayState(on, { booking: completed, fee: { status: 'FAILED', amountCents: 499, payable: true }, isOwner: true });
  assert.equal(payable.kind, 'payable'); assert.equal(payable.amountUsd, 4.99); assert.equal(payable.retry, true);
  const disclosure = bookingFeePayState(on, { booking: { ...completed, status: 'CONFIRMED', bookingFeeStatus: 'NONE', bookingFeeCents: 0 }, isOwner: true });
  assert.equal(disclosure.kind, 'disclosure');
  assert.match(disclosure.headline, /First completed booking free/);
});

test('BookingDetail pay surface is flag-gated and only follows Stripe Checkout', () => {
  const detail = read('src/screens/main/BookingDetailScreen.js');
  assert.ok(detail.includes('useRevenueFlags'));
  assert.ok(detail.includes('/revenue/bookings/${bookingId}/booking-fee'));
  assert.ok(detail.includes('/booking-fee/checkout'));
  assert.ok(detail.includes("u.hostname === 'checkout.stripe.com'"));
  assert.ok(detail.includes('bookingFeePayState'));
});
