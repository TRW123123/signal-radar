/** Distinguish preliminary baselines without changing which areas the engine counts. */
export function coverageEvidence(domains) {
  const fehlt = [], vorlaeufig = [];
  for (const domain of domains) {
    const comparisons = domain.signals.filter((s) => s.fresh && s.baseline);
    if (!comparisons.length) fehlt.push(domain);
    else if (comparisons.every((s) => s.baseline.mature === false)) vorlaeufig.push(domain);
  }
  return { fehlt, vorlaeufig, mit: domains.length - fehlt.length, alle: domains.length };
}
