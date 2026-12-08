// Poll the primary aggregate first. Never replace the displayed view automatically.
export const SNAPSHOT_REFRESH_MS = 5 * 60_000;
const ALLOWED_CLOCK_SKEW_MS = 5 * 60_000;

export function validSnapshot(snap, now = Date.now()) {
  if (typeof snap?.generatedAt !== 'string') return false;
  const stamp = Date.parse(snap.generatedAt);
  return snap.schema === 1 && ['live', 'snapshot', 'demo'].includes(snap.mode)
    && Number.isFinite(stamp) && stamp <= now + ALLOWED_CLOCK_SKEW_MS
    && Array.isArray(snap.scenarios) && snap.scenarios.length > 0
    && snap.scenarios.every((sc) => typeof sc?.id === 'string' && Array.isArray(sc.domains)
      && sc.domains.every((d) => typeof d?.id === 'string' && Array.isArray(d.signals)
        && d.signals.every((s) => typeof s?.id === 'string')));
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
