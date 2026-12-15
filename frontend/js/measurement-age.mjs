// Asset revision: tv-age-mime1
/** A capture's freshness flag must not promote an expired/undated observation. */
export function readingTimeState(signal, now = Date.now()) {
  const ms = typeof signal?.ts === 'string' ? Date.parse(signal.ts) : NaN;
  if (!Number.isFinite(ms) || ms > now) return { status: 'unverified', time: null };
  const time = new Date(ms).toISOString();
  if (signal.fresh === false) return { status: 'expired', time };
  if (signal.fresh !== true || !Number.isFinite(signal.freshUntilMs) || signal.freshUntilMs < ms)
    return { status: 'unknown', time };
  return { status: now <= signal.freshUntilMs ? 'within-window' : 'expired', time };
}
