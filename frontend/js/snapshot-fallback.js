import { validSnapshot } from './snapshot-refresh.js';

export const SNAPSHOT_CACHE_KEY = 'sr-last-primary-snapshot-v1';
export const SNAPSHOT_STALE_MS = 3 * 60 * 60_000;
// Bound synchronous storage work. Bundled/network paths still work without browser storage.
const MAX_CACHE_CHARS = 1_500_000;
const stamp = (snap) => Date.parse(snap.generatedAt);

export function createSnapshotCache({ storage, now = Date.now }) {
  function load() {
    try {
      const value = storage()?.getItem(SNAPSHOT_CACHE_KEY);
      if (!value || value.length > MAX_CACHE_CHARS) return null;
      const snap = JSON.parse(value);
      return snap.mode === 'live' && validSnapshot(snap, now()) ? snap : null;
    } catch { return null; }
  }
  return {
    load,
    save(snap) {
      if (snap?.mode !== 'live' || !validSnapshot(snap, now())) return;
      try {
        const previous = load();
        if (previous && stamp(previous) >= stamp(snap)) return;
        const value = JSON.stringify(snap);
        if (value.length <= MAX_CACHE_CHARS) storage()?.setItem(SNAPSHOT_CACHE_KEY, value);
      } catch { /* disabled, full or ephemeral storage is not a loading error */ }
    },
  };
}

/**
 * Prefer the current primary on ties, otherwise keep the newest valid observation.
 * Check the bundled file only on an unavailable or stale primary; avoid a second
 * large network download on a healthy load. No demo can enter the public live path.
 */
export async function loadPublicSnapshot({ readPrimary, readBundle, cache, now = Date.now, invalid }) {
  let best = null, lastError;
  const consider = (snap, source) => {
    if (!best || stamp(snap) > stamp(best.snap)) best = { snap, source };
  };
  try {
    const snap = await readPrimary();
    if (snap?.mode !== 'live' || !validSnapshot(snap, now())) throw invalid();
    consider(snap, 'primary');
    cache.save(snap);
  } catch (error) { lastError = error; }
  const cached = cache.load();
  if (cached) consider(cached, 'browser');
  if (best?.source === 'primary' && now() - stamp(best.snap) < SNAPSHOT_STALE_MS) return best;
  try {
    const snap = await readBundle();
    if (!validSnapshot(snap, now()) || snap.mode === 'demo') throw invalid();
    consider(snap, 'bundle');
  } catch (error) { lastError = error; }
  if (best) return best;
  throw lastError;
}
