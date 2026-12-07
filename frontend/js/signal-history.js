/** Chronological samples sent in the snapshot; spacing is ordinal, not time. */
export function signalHistory(spark) {
  const values = Array.isArray(spark) ? spark.filter(Number.isFinite) : [];
  if (values.length < 2) return null;
  let min = values[0], max = values[0];
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const last = values.at(-1), difference = last - values[0];
  // The snapshot producer stores four decimal places. Avoid floating-point residue.
  const delta = Number.isFinite(difference) ? Number(difference.toFixed(4)) || 0 : null;
  return { values, min, max, last, delta };
}

/**
 * Recover actual observation times. Use no partial or interpolated dates if the
 * older snapshot lacks timing, the series is malformed, or the end disagrees.
 */
export function historyTimeline(signal, count) {
  const values = signal?.spark, deltas = signal?.sparkDeltasMs;
  if (!Array.isArray(values) || !Array.isArray(deltas) || count < 2 || count > 60
      || values.length !== count || !values.every(Number.isFinite) || deltas.length !== count - 1) return null;
  const start = Date.parse(signal.sparkStart), end = Date.parse(signal.sparkEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  let time = start;
  const times = [start];
  for (const step of deltas) {
    if (!Number.isSafeInteger(step) || step <= 0) return null;
    time += step;
    if (!Number.isSafeInteger(time) || time > end) return null;
    times.push(time);
  }
  if (time !== end) return null;
  return { times, positions: times.map((t) => (t - start) / (end - start)) };
}

export function sampleIndex(raw, count) {
  const value = Number(raw);
  return Number.isInteger(value) ? Math.min(count - 1, Math.max(0, value - 1)) : count - 1;
}

export function historyUnit(unit, normal, english) {
  const percentage = typeof unit === 'string' && /^%(?:\s|$)/.test(unit);
  return {
    value: percentage ? '%' : normal,
    delta: percentage ? (english ? 'percentage points' : 'Prozentpunkte') : normal,
  };
}
