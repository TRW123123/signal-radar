// Exclude unlocated series from regional feeds. Point coordinates alone do not
// prove which geography a measurement describes.
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
const MIDEAST = new Set('AE BH EG IL IQ IR JO KW LB OM PS QA SA SY TR YE'.split(' '));
const VERIFIED_POINT_SCOPE = new Map([
  ['cyber.markets.financial_stress_index', 'US'],
  ['finance.money_market.us_tga_balance', 'US'],
]);
const MAX_SNAPSHOT_AGE = 3 * 60 * 60 * 1000;

export function belongsToRegion(signal, region) {
  if (region === 'global') return true;
  const country = signal.geo?.cc || VERIFIED_POINT_SCOPE.get(signal.id);
  if (region === 'europe') return EU.has(country);
  if (region === 'us') return country === 'US';
  if (region === 'mideast') return MIDEAST.has(country);
  return false;
}

export function regionFeed(signals, region, generatedAt, now = Date.now()) {
  const snapshotTime = Date.parse(generatedAt);
  if (!Number.isFinite(snapshotTime) || snapshotTime > now) {
    return { status: 'unavailable', count: 0, rows: [] };
  }
  const eligible = signals.filter(signal => signal.status === 'active' && signal.value != null &&
    signal.fresh === true && belongsToRegion(signal, region));
  const distinct = new Map();
  for (const signal of eligible) {
    if (!distinct.has(signal.id)) distinct.set(signal.id, signal);
  }
  const score = signal => Number.isFinite(signal.z) ? Math.abs(signal.z) : 0;
  const rows = [...distinct.values()].filter(signal => signal.anomaly > 0 || score(signal) >= 2)
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id)).slice(0, 4);
  return { status: now - snapshotTime >= MAX_SNAPSHOT_AGE ? 'stale' : 'fresh', count: distinct.size, rows };
}
