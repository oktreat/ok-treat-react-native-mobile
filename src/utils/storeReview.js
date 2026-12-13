import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import Constants from 'expo-constants';

const KEY = 'oktreat-store-review-last-ask';
const COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;

export async function maybeAskForReview() {
  try {
    const version = Constants.expoConfig?.version || 'unknown';
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const last = JSON.parse(raw);
      if (last.version === version) return;
      if (Date.now() - (last.at || 0) < COOLDOWN_MS) return;
    }
    if (!(await StoreReview.isAvailableAsync())) return;
    if (!(await StoreReview.hasAction())) return;
    await AsyncStorage.setItem(KEY, JSON.stringify({ version, at: Date.now() }));
    await StoreReview.requestReview();
  } catch (_e) {}
}
