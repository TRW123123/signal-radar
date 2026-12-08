import { SNAPSHOT_STALE_MS } from './snapshot-fallback.js';

// Four missed quarter-hour slots. A readable historic copy is not a current assessment.
export const SNAPSHOT_DELAY_MS = 60 * 60_000;

export function snapshotAvailability(snap, now = Date.now(), fallback = false) {
  const age = now - Date.parse(snap?.generatedAt);
  const known = Number.isFinite(age) && age >= 0;
  const liveOrigin = snap?.mode === 'live' && known;
  const stale = liveOrigin && age >= SNAPSHOT_STALE_MS;
  const delayed = liveOrigin && age >= SNAPSHOT_DELAY_MS && !stale;
  return { age, stale, delayed, live: liveOrigin && !delayed && !stale && !fallback };
}

export function nextAvailabilityChange(snap, now = Date.now()) {
  const at = Date.parse(snap?.generatedAt);
  if (snap?.mode !== 'live' || !Number.isFinite(at)) return null;
  return [at + SNAPSHOT_DELAY_MS, at + SNAPSHOT_STALE_MS].find(t => t > now) ?? null;
}
