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
