const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = (p) => fs.readFileSync(p, 'utf8');
const ctx = {};
vm.runInNewContext(
  read('src/utils/barterPackage.js').replace(/export /g, '') +
    '\nthis.m = { COINS_PER_HOUR, COINS_PER_BOARDING_DAY, NEW_USER_STARTER_TREATCOINS, FOUNDING_STARTER_TREATCOINS, REFERRAL_TREATCOINS, coinEquivalence, BARTER_PACKAGE_LINES };',
  ctx,
);
const m = ctx.m;

test('1440 is the boarding day rate: 1 coin/min, 60/hour', () => {
  assert.equal(m.COINS_PER_HOUR, 60);
  assert.equal(m.COINS_PER_BOARDING_DAY, 1440);
  assert.equal(m.COINS_PER_BOARDING_DAY, m.COINS_PER_HOUR * 24);
  // Sitter setup defaults must match the package card.
  assert.ok(read('src/screens/sitter/service-setup/BoardingSettingsScreen.js').includes("DEFAULT_BASE_RATE = '1440'"));
  for (const f of ['DayCareSettingsScreen', 'DropInVisitSettingsScreen', 'HouseSittingSettingsScreen', 'PetWalkingSettingsScreen']) {
    assert.ok(read(`src/screens/sitter/service-setup/${f}.js`).includes("DEFAULT_BASE_RATE = '60'"), f);
  }
});

test('starter/referral equivalence is honest at current rates', () => {
  assert.equal(m.coinEquivalence(300), '5 hours of care');
  assert.equal(m.coinEquivalence(100), '1 hr 40 min of care');
  assert.equal(m.coinEquivalence(1440), '1 boarding day');
  assert.equal(m.NEW_USER_STARTER_TREATCOINS, 1440);
  assert.equal(m.NEW_USER_STARTER_TREATCOINS, m.COINS_PER_BOARDING_DAY, 'new-user starter = 1 boarding day');
  assert.equal(m.coinEquivalence(m.NEW_USER_STARTER_TREATCOINS), '1 boarding day');
  assert.equal(m.FOUNDING_STARTER_TREATCOINS, 4320);
  assert.equal(m.FOUNDING_STARTER_TREATCOINS, m.COINS_PER_BOARDING_DAY * 3, 'founding starter = 3 boarding days');
  assert.equal(m.coinEquivalence(m.FOUNDING_STARTER_TREATCOINS), '3 boarding days');
});

test('package card shows earn/spend, new-user + founding starter, fee, no buy/cash-out', () => {
  const text = m.BARTER_PACKAGE_LINES.map((l) => `${l.title} ${l.body}`).join('\n');
  for (const needle of ['Earn by sitting', 'Spend on your pet', 'Every new member starts with 1,440 starter TreatCoins', 'founding 23 members received 4,320', 'first completed booking has no service fee', 'US$4.99', 'cannot be bought or cashed out', 'no cash value']) {
    assert.ok(text.includes(needle), needle);
  }
  assert.ok(read('src/screens/financial/ShopCoinsScreen.js').includes('BarterPackageCard'));
  assert.ok(read('src/screens/main/HomeScreen.js').includes('barterPackage'));
  assert.ok(read('src/components/BarterPackageCard.js').includes('BARTER_PACKAGE_LINES'));
});
