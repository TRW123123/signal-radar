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
 * Prefer primary on ties. If primary stalls, start the reserve after a short
 * grace period. A genuinely fresh reserve may open the page; an old one must
 * still wait for primary so it cannot hide a newer result.
 */
export async function loadPublicSnapshot({ readPrimary, readBundle, cache, now = Date.now, invalid,
  backupAfterMs = Infinity }) {
  const fresh = (snap) => now() - stamp(snap) < SNAPSHOT_STALE_MS;
  let bundle, timer;
  const startBundle = () => bundle ??= Promise.resolve().then(async () => {
    try {
      const snap = await readBundle();
      if (!validSnapshot(snap, now()) || snap.mode === 'demo') throw invalid();
      return { result: { snap, source: 'bundle' } };
    } catch (error) { return { error }; }
  });
  const primary = Promise.resolve().then(async () => {
    try {
      const snap = await readPrimary();
      if (snap?.mode !== 'live' || !validSnapshot(snap, now())) throw invalid();
      cache.save(snap);
      return { result: { snap, source: 'primary' } };
    } catch (error) { return { error }; }
  });
  const browser = () => {
    const snap = cache.load();
    return snap ? { snap, source: 'browser' } : null;
  };
  const newest = (...options) => options.reduce((best, candidate) =>
    candidate && (!best || stamp(candidate.snap) > stamp(best.snap)) ? candidate : best, null);

  try {
    let first = await (Number.isFinite(backupAfterMs) ? Promise.race([
      primary, new Promise(resolve => { timer = setTimeout(resolve, backupAfterMs); }),
    ]) : primary);
    if (!first) {
      // Start only once, whether the deadline or primary failure arrives first.
      const cached = browser();
      if (cached && fresh(cached.snap)) return cached;
      const hedge = startBundle();
      const winner = await Promise.race([primary.then(value => ({ value })), hedge.then(value => ({ backup: value }))]);
      if (winner.backup?.result?.snap.mode === 'live' && fresh(winner.backup.result.snap)) return winner.backup.result;
      first = winner.value ?? await primary;
    }
    const best = newest(first.result, browser());
    if (best?.source === 'primary' && fresh(best.snap)) return best;
    const reserve = await startBundle();
    const result = newest(best, reserve.result);
    if (result) return result;
    throw reserve.error ?? first.error;
  } finally { clearTimeout(timer); }
}
