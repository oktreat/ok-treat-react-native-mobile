// Edit Details phone change (2.2.8): the stored E.164 must display with
// the correct country code (+44 7418343382, not "+4 47418343382"), the
// number is editable via the country picker, and a change only saves
// after an SMS OTP to the NEW number is verified. Email stays locked.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = (p) => fs.readFileSync(p, 'utf8');
const ctx = {};
vm.runInNewContext(
  read('src/utils/phone.js')
    .replace(/^import .*$/m, '')
    .replace(/export /g, '') +
    '\nthis.m = { parsePhone, toE164, isValidPhone, formatPhoneDisplay };',
  ctx,
);
const m = ctx.m;
const parsed = (v) => JSON.parse(JSON.stringify(m.parsePhone(v)));

test('country code parsing/display: +44 is GB, never +4', () => {
  assert.deepEqual(parsed('+447418343382'), { dialCode: '+44', national: '7418343382' });
  assert.equal(m.formatPhoneDisplay('+447418343382'), '+44 7418343382');
  assert.deepEqual(parsed('+17787723666'), { dialCode: '+1', national: '7787723666' });
  assert.equal(m.formatPhoneDisplay('+17787723666'), '+1 7787723666');
  assert.deepEqual(parsed('+923001234567'), { dialCode: '+92', national: '3001234567' });
  assert.deepEqual(parsed('+353871234567'), { dialCode: '+353', national: '871234567' });
  assert.equal(m.formatPhoneDisplay(''), '');
});

test('storage is clean E.164, trunk 0 dropped (except Italy)', () => {
  assert.equal(m.toE164('+44', '07418343382'), '+447418343382');
  assert.equal(m.toE164('+44', '7418 343 382'), '+447418343382');
  assert.equal(m.toE164('+1', '(778) 772-3666'), '+17787723666');
  assert.equal(m.toE164('+39', '0612345678'), '+390612345678');
  assert.ok(m.isValidPhone('+44', '7418343382'));
  assert.ok(!m.isValidPhone('+44', '123'));
});

test('Edit Details: phone editable with OTP to new number, email locked', () => {
  const screen = read('src/screens/profile/EditProfileDetailsScreen.js');
  assert.ok(!screen.includes('Phone number cannot be changed'));
  assert.ok(screen.includes('Email cannot be changed'));
  assert.ok(screen.includes('PhoneInput'));
  assert.ok(screen.includes('PHONE_CHANGE_REQUEST'));
  assert.ok(screen.includes('PHONE_CHANGE_VERIFY'));
  assert.ok(screen.includes('currentPhoneDisplay'));
  assert.ok(screen.includes('phoneDisplay'));
  assert.ok(screen.includes("countryCode: phoneDial, nationalNumber: phoneNational"));
  assert.ok(screen.includes('copy("Change")'));
  for (const code of ['INVALID_PHONE','PHONE_UNCHANGED','PHONE_IN_USE','OTP_RATE_LIMITED','OTP_INVALID','OTP_EXPIRED_OR_INVALID','OTP_ATTEMPTS_EXCEEDED','OTP_SEND_FAILED']) assert.ok(screen.includes(code), code);
  // Profile Save must not silently write the phone without OTP.
  const saveBody = screen.slice(screen.indexOf('UPDATE_PROFILE'), screen.indexOf('UPDATE_PROFILE') + 500);
  assert.ok(!/phone/.test(saveBody), 'profile save does not send phone');

  const api = read('src/config/api.js');
  assert.ok(api.includes('/api/users/phone/change/request'));
  assert.ok(api.includes('/api/users/phone/change/verify'));
});
