import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../config/api';
import { DEFAULT_REVENUE_CONFIG, normalizeRevenueConfig } from '../utils/revenueModel';

// Remote app config (admin-editable via /api/app/config). Fetched on launch.
// Keep these defaults in sync with the backend's DEFAULT_APP_CONFIG so the app
// still has sensible values before the first fetch / when offline.
const CACHE_KEY = 'app_remote_config';

export const DEFAULT_MAINTENANCE = {
  enabled: false,
  title: "We'll be right back",
  message: 'OkTreat is undergoing scheduled maintenance. Please check back shortly.',
};

export const DEFAULT_REMOTE_CONFIG = {
  amazonTagsUrl: 'https://www.amazon.com/stores/OKTreat/page/39C7FC72-20EB-4F6A-AE27-53D4958D9361?ref_=cm_sw_r_mwn_ast_store_H4ANNKFBEKG9BCYV8SS2',
  playStoreUrl: 'https://play.google.com/store/apps/details?id=com.oktreat.app',
  appStoreUrl: 'https://apps.apple.com/us/app/oktreat-pet-sitting-boarding/id6479255523',
  supportEmail: 'careteam@oktreat.com',
  supportPhone: '+1 (778) 772-3666',
  supportWhatsapp: '+1 (778) 772-3666',
  // Never advertise the new offer against an older backend without the policy.
  referralProgram: { enabled: false, referrerReward: 100, referredReward: 100, qualification: 'NEW_USER_VERIFIED_REFERRER_FIRST_BOOKING' },
  maintenance: { ...DEFAULT_MAINTENANCE },
  // Revenue surfaces (service fee / Plus / paid lane): all OFF until the
  // backend explicitly enables each one. See utils/revenueModel.js.
  revenue: DEFAULT_REVENUE_CONFIG,
};

// Merge a raw config object over defaults, deep-merging `maintenance` so a
// partial/missing nested object never leaves undefined fields.
function mergeConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {};
  return {
    ...DEFAULT_REMOTE_CONFIG,
    ...cfg,
    referralProgram: { ...DEFAULT_REMOTE_CONFIG.referralProgram, ...(cfg.referralProgram || {}) },
    maintenance: { ...DEFAULT_MAINTENANCE, ...(cfg.maintenance || {}) },
    revenue: normalizeRevenueConfig(cfg.revenue),
  };
}

// Last cached config (or defaults) — instantly available for first paint/offline.
export async function getCachedAppConfig() {
  try {
    const s = await AsyncStorage.getItem(CACHE_KEY);
    if (s) return mergeConfig(JSON.parse(s));
  } catch (e) {
    // ignore — fall through to defaults
  }
  return DEFAULT_REMOTE_CONFIG;
}

// Fetch fresh config, cache it, return it. Fail-open: on any error/timeout,
// returns the last cached values (or defaults) so launch is never blocked.
export async function fetchAppConfig() {
  try {
    const res = await api.get('/app/config', { timeout: 6000 });
    const cfg = res.data?.data;
    if (cfg && typeof cfg === 'object') {
      const merged = mergeConfig(cfg);
      try {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(merged));
      } catch (e) {
        // cache write failure is non-fatal
      }
      return merged;
    }
  } catch (e) {
    // network/timeout — fall back to cache
  }
  return getCachedAppConfig();
}
