// Poll only the primary aggregate snapshot. Never replace the displayed view automatically.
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

export function createSnapshotRefresh({ read, displayed, visible, onChange, now = Date.now, intervalMs = SNAPSHOT_REFRESH_MS }) {
  let lastStarted = now();
  let active = false;
  let pending = null;

  async function check() {
    const started = now();
    if (active || !visible() || started - lastStarted < intervalMs) return;

    active = true;
    lastStarted = started;
    try {
      let candidate;
      try { candidate = await read(); } catch { return; } // Keep the last known data on a failed check.
      if (!validSnapshot(candidate, now()) || candidate.mode !== 'live') return;
      const stamp = Date.parse(candidate.generatedAt);
      const { snap, fallback } = displayed();
      const shown = Date.parse(snap.generatedAt);
      if (stamp === shown && fallback && snap.mode === 'live') onChange('recovered');
      if (stamp > shown && (!pending || stamp > Date.parse(pending.generatedAt))) {
        pending = candidate;
        onChange('available');
      }
    } finally {
      active = false;
    }
  }

  return {
    check,
    hasPending: () => pending !== null,
    take() {
      const candidate = pending;
      pending = null;
      return candidate;
    },
  };
}
