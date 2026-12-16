import { useRemoteConfig } from './useRemoteConfig';
import { normalizeRevenueConfig } from '../utils/revenueModel';

// Flag-gated revenue surfaces (booking service fee, Plus, paid-sitter
// lane). All default OFF via DEFAULT_REMOTE_CONFIG; backend remote config
// must explicitly set enabled:true per surface to turn one on.
export function useRevenueFlags() {
  const remoteConfig = useRemoteConfig();
  return normalizeRevenueConfig(remoteConfig?.revenue);
}
