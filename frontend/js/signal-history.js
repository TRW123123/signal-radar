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
