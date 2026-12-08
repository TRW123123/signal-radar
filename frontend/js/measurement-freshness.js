/** Count published readings and known expiries without recomputing the published assessment. */
export function measurementFreshness(signals, generatedAt, now) {
  const snapshot = Date.parse(generatedAt);
  let freshAtSnapshot = 0, expiredSince = 0;
  for (const s of signals) {
    if (s.fresh !== true || !Number.isFinite(s.value)) continue;
    freshAtSnapshot++;
    const time = Date.parse(s.ts);
    const deadline = s.freshUntilMs;
    // Older snapshots can lack a deadline. Neither assume freshness nor invent an expiry.
    if (Number.isFinite(time) && time <= snapshot && Number.isSafeInteger(deadline) &&
        deadline >= snapshot && now > deadline) expiredSince++;
  }
  return { total: signals.length, freshAtSnapshot, expiredSince };
}
