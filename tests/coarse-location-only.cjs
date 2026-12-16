// OkTreat only ever needs approximate (city-level) location: nearby sitters,
// missing-pet alerts and PALS. ACCESS_FINE_LOCATION must stay out of the
// shipped Android manifest so Play's location declaration is coarse-only.
//
// Deleting it from app.json alone is NOT enough: expo-location's library
// AndroidManifest and its config plugin both declare ACCESS_FINE_LOCATION,
// so it comes back at manifest-merge / prebuild time unless it is actively
// blocked (android.blockedPermissions + tools:node="remove").
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const manifest = fs.readFileSync(
  path.join(root, 'android/app/src/main/AndroidManifest.xml'),
  'utf8'
);

test('app.json requests coarse location and blocks fine location', () => {
  const android = appJson.expo.android;
  assert.ok(android.permissions.includes('ACCESS_COARSE_LOCATION'));
  assert.ok(!android.permissions.includes('ACCESS_FINE_LOCATION'));
  // blockedPermissions makes prebuild emit tools:node="remove", which also
  // strips the copy the expo-location plugin/library would re-add.
  assert.ok((android.blockedPermissions || []).includes('ACCESS_FINE_LOCATION'));
});

test('checked-in AndroidManifest declares coarse and removes fine', () => {
  assert.match(
    manifest,
    /<uses-permission android:name="android\.permission\.ACCESS_COARSE_LOCATION"\/>/
  );
  const fine = manifest.match(
    /<uses-permission android:name="android\.permission\.ACCESS_FINE_LOCATION"[^>]*\/>/g
  );
  assert.ok(fine && fine.length === 1, 'fine location must appear exactly once');
  assert.match(fine[0], /tools:node="remove"/);
});

test('no screen asks expo-location for precise accuracy', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) {
        const code = fs.readFileSync(full, 'utf8');
        if (/Accuracy\.(High|Highest|BestForNavigation)\b/.test(code)) {
          offenders.push(path.relative(root, full));
        }
      }
    }
  };
  walk(path.join(root, 'src'));
  assert.deepEqual(offenders, []);
});
