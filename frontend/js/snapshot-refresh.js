// Poll the primary aggregate first. Never replace the displayed view automatically.
export const SNAPSHOT_REFRESH_MS = 5 * 60_000;
const ALLOWED_CLOCK_SKEW_MS = 5 * 60_000;

// Callers look up these objects by id. Duplicates make first-match lookups
// depend on ordering, so an ambiguous response must not replace the reserve.
function takeId(item, seen) {
  const id = item?.id;
  if (typeof id !== 'string' || !id.trim() || seen.has(id)) return false;
  seen.add(id);
  return true;
}

export function validSnapshot(snap, now = Date.now()) {
  if (typeof snap?.generatedAt !== 'string') return false;
  const stamp = Date.parse(snap.generatedAt);
  if (snap.schema !== 1 || !['live', 'snapshot', 'demo'].includes(snap.mode)
      || !Number.isFinite(stamp) || stamp > now + ALLOWED_CLOCK_SKEW_MS
      || !Array.isArray(snap.scenarios) || !snap.scenarios.length) return false;
  const scenarios = new Set();
  for (const sc of snap.scenarios) {
    if (!takeId(sc, scenarios) || !Array.isArray(sc.domains)) return false;
    const domains = new Set();
    const signals = new Set();
    for (const d of sc.domains) {
      if (!takeId(d, domains) || !Array.isArray(d.signals)) return false;
      for (const row of d.signals) if (!takeId(row, signals)) return false;
    }
  }
  return true;
}

export function createSnapshotRefresh({ read, readBundle, displayed, visible, onChange,
  now = Date.now, intervalMs = SNAPSHOT_REFRESH_MS, maxAgeMs = Infinity }) {
  let lastStarted = now();
  let active = false;
  let pending = null;

  async function check() {
    const started = now();
    if (active || !visible() || started - lastStarted < intervalMs) return;

    active = true;
    lastStarted = started;
    try {
      const validated = (candidate) => candidate?.mode === 'live' && validSnapshot(candidate, now());
      const shown = () => Date.parse(displayed().snap.generatedAt);
      const pendingStamp = () => pending ? Date.parse(pending.snap.generatedAt) : -Infinity;
      const offer = (candidate, fallback) => {
        const stamp = Date.parse(candidate.generatedAt);
        if (stamp > shown() && (stamp > pendingStamp() || (stamp === pendingStamp() && pending.fallback && !fallback))) {
          pending = { snap: candidate, fallback };
          onChange('available');
        }
      };
      let primary;
      try { primary = await read(); } catch { /* The same-origin reserve may still be reachable. */ }
      if (validated(primary)) {
        const { snap, fallback } = displayed();
        const stamp = Date.parse(primary.generatedAt);
        if (stamp === shown() && fallback && snap.mode === 'live') onChange('recovered');
        offer(primary, '');
        if (now() - stamp < maxAgeMs) return;
      }
      if (!readBundle) return;
      let backup;
      try { backup = await readBundle(Math.max(shown(), pendingStamp())); } catch { return; }
      if (validated(backup)) offer(backup, 'bundle');
    } finally {
      active = false;
    }
  }

  return {
    check,
    hasPending: () => pending !== null,
    pendingFallback: () => pending?.fallback ?? '',
    take() {
      const candidate = pending;
      pending = null;
      return candidate;
    },
  };
}
