const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = (p) => fs.readFileSync(p, 'utf8');
const APPROVED = "TreatCoins are OkTreat's community barter credit. You earn them by sitting for other members' pets, and you spend them when a member sits for yours. TreatCoins cannot be bought, cannot be cashed out, and have no cash value. They move only through a completed booking.";

test('approved barter copy is the single explanation', () => {
  assert.ok(read('src/utils/treatCoinsCopy.js').includes(APPROVED));
  for (const f of [
    'src/screens/financial/ShopCoinsScreen.js',
    'src/screens/financial/CashOutScreen.js',
    'src/screens/financial/PaymentMethodsScreen.js',
    'src/screens/sitter/home/SitterEarningsScreen.js',
  ]) assert.ok(read(f).includes('TREATCOINS_BARTER_COPY'), f);
});

test('no coin purchase or cash-out flow is reachable in the app', () => {
  const src = fs.readdirSync('src', { recursive: true })
    .filter((f) => String(f).endsWith('.js') && !String(f).startsWith('i18n'))
    .map((f) => read(`src/${f}`)).join('\n');
  for (const banned of ['/coins/purchase', '/coins/packages', '/payouts/', 'StripeCardSheet', 'CashOutComingSoonDialog', 'Buy TreatCoins', 'Shop TreatCoins', 'coinsPerDollar']) {
    assert.ok(!src.includes(banned), banned);
  }
  for (const gone of ['src/components/StripeCardSheet.js', 'src/components/CashOutComingSoonDialog.js', 'src/services/payoutService.js', 'src/screens/settings/PaymentCountryScreen.js']) {
    assert.ok(!fs.existsSync(gone), gone);
  }
  // Route names are kept so old deep links land on the barter screens.
  const nav = read('src/navigation/MainNavigator.js');
  assert.ok(nav.includes('name="ShopCoins"') && nav.includes('name="CashOut"'));
  assert.ok(read('src/screens/financial/ShopCoinsScreen.js').includes('Earn TreatCoins'));
});

test('sitter rate helper shows barter credit, never dollars', () => {
  const ctx = {};
  vm.runInNewContext(read('src/utils/serviceUnits.js').replace(/export /g, '') + '\nthis.f = formatEarnRange;', ctx);
  const out = ctx.f(100);
  assert.ok(out.includes('100 TreatCoins') && out.includes('no cash value') && !out.includes('$'));
  assert.equal(ctx.f(0), null);
});

test('revenue surfaces default OFF and only explicit true enables them', () => {
  const ctx = {};
  vm.runInNewContext(read('src/utils/revenueModel.js').replace(/export /g, '') +
    '\nthis.m = { normalizeRevenueConfig, resolveBookingLane, formatUsd, DEFAULT_REVENUE_CONFIG };', ctx);
  const { normalizeRevenueConfig, resolveBookingLane, formatUsd } = ctx.m;
  for (const raw of [undefined, null, {}, { bookingServiceFee: { enabled: 'yes' } }, { plusMembership: { enabled: 1 } }]) {
    const r = normalizeRevenueConfig(raw);
    assert.equal(r.bookingServiceFee.enabled, false);
    assert.equal(r.plusMembership.enabled, false);
    assert.equal(r.paidSitterLane.enabled, false);
  }
  const on = normalizeRevenueConfig({ bookingServiceFee: { enabled: true }, plusMembership: { enabled: true }, paidSitterLane: { enabled: true } });
  assert.equal(on.bookingServiceFee.amountUsd, 4.99);
  assert.equal(on.plusMembership.monthlyUsd, 6.99);
  assert.equal(on.plusMembership.yearlyUsd, 59);
  assert.equal(on.paidSitterLane.platformFeePercent, 15);
  assert.equal(formatUsd(4.99), 'US$4.99');
  // Lane separation: paid only when flag on AND explicitly marked paid.
  assert.equal(resolveBookingLane(normalizeRevenueConfig({}), { sitter: { paidSitter: true } }), 'barter');
  assert.equal(resolveBookingLane(on, { sitter: { paidSitter: true } }), 'paid');
  assert.equal(resolveBookingLane(on, { sitter: {} }), 'barter');
  assert.ok(read('src/services/appConfigService.js').includes('revenue: DEFAULT_REVENUE_CONFIG'));
});

test('Plus paywall is a disabled IAP stub, never a fake purchase', () => {
  const plus = read('src/screens/financial/PlusMembershipScreen.js');
  for (const benefit of ['Priority matching', 'Verified badge', 'Unlimited bookings', 'Holiday priority requests', 'Booking service fee discount', 'Member support']) {
    assert.ok(plus.includes(benefit), benefit);
  }
  assert.ok(plus.includes('not available yet') && plus.includes('disabled'));
  assert.ok(!/setEntitlement\('active'\)/.test(plus.replace(/data\.plusActive[^\n]*/, '')));
  assert.ok(read('src/screens/main/MoreScreen.js').includes('plusMembership.enabled'));
  const contact = read('src/screens/services/ContactSitterScreen.js');
  assert.ok(contact.includes('revenue.bookingServiceFee.enabled') && contact.includes('bookingFeeDisclosure'));
  assert.ok(read('src/utils/revenueModel.js').includes("OkTreat's service fee"));
  assert.ok(contact.includes('No TreatCoins are earned or spent on a paid booking'));
});
