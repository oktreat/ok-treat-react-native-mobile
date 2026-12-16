// Barter package — single source of truth for the coin rates the app
// shows users. Current sitter defaults (service-setup screens):
//   1 coin = 1 minute of care, so 60 coins/hour for hour-based
//   services (Day Care, Drop-In, House Sitting, Pet Walking) and
//   1,440 coins/day for Boarding. Sitters can edit their own rate;
//   these are the recommended defaults the package card explains.
//
// Starter/referral amounts mirror backend: referral 100/100
// (backend src/utils/referral.js). Patrick's decisions (2026-12-16):
// founding 23 original members received 4,320 TreatCoins (= 3 boarding
// days); every NEW verified member receives 1,440 (= 1 boarding day)
// at signup (backend src/utils/newUserStarter.js). Change these here
// and in the backend grants together.
export const COINS_PER_HOUR = 60;
export const COINS_PER_BOARDING_DAY = 1440;
export const NEW_USER_STARTER_TREATCOINS = 1440;
export const FOUNDING_STARTER_TREATCOINS = 4320;
export const REFERRAL_TREATCOINS = 100;

// Human equivalence for a coin amount at the default rates, e.g.
// 300 -> "5 hours of care", 1440 -> "1 boarding day",
// 4320 -> "3 boarding days".
export function coinEquivalence(coins) {
  const c = Number(coins) || 0;
  if (c <= 0) return '';
  if (c % COINS_PER_BOARDING_DAY === 0) {
    const days = c / COINS_PER_BOARDING_DAY;
    return days === 1 ? '1 boarding day' : `${days} boarding days`;
  }
  const hours = c / COINS_PER_HOUR;
  if (Number.isInteger(hours)) return hours === 1 ? '1 hour of care' : `${hours} hours of care`;
  const whole = Math.floor(hours);
  const mins = Math.round((hours - whole) * 60);
  return whole > 0 ? `${whole} hr ${mins} min of care` : `${mins} min of care`;
}

export const BARTER_PACKAGE_LINES = [
  {
    title: 'Earn by sitting',
    body: `Sit for a member's pet and earn TreatCoins: ${COINS_PER_HOUR} per hour, ${COINS_PER_BOARDING_DAY.toLocaleString()} per boarding day at the recommended rate.`,
  },
  {
    title: 'Spend on your pet',
    body: `When a member sits for your pet, you spend TreatCoins at their rate — for example ${COINS_PER_HOUR} for an hour or ${COINS_PER_BOARDING_DAY.toLocaleString()} for a boarding day.`,
  },
  {
    title: 'Starter TreatCoins',
    body: `Every new member starts with ${NEW_USER_STARTER_TREATCOINS.toLocaleString()} starter TreatCoins (${coinEquivalence(NEW_USER_STARTER_TREATCOINS)}). Our founding 23 members received ${FOUNDING_STARTER_TREATCOINS.toLocaleString()} (${coinEquivalence(FOUNDING_STARTER_TREATCOINS)}). Invite a friend and you each get ${REFERRAL_TREATCOINS} TreatCoins (${coinEquivalence(REFERRAL_TREATCOINS)}).`,
  },
  {
    title: 'Booking fee',
    body: 'Your first completed booking has no service fee. After that, a US$4.99 service fee by card applies per completed booking. TreatCoins themselves cannot be bought or cashed out and have no cash value.',
  },
];
