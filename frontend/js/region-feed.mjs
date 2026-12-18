import { isContinentalFrequency } from './continental-frequency.mjs';
// Exclude unlocated series from regional feeds. Point coordinates alone do not
// prove which geography a measurement describes.
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
const MIDEAST = new Set('AE BH EG IL IQ IR JO KW LB OM PS QA SA SY TR YE'.split(' '));
const VERIFIED_COUNTRY_SCOPE = new Map([
  ['cyber.markets.financial_stress_index', 'US'],
  ['finance.money_market.us_tga_balance', 'US'],
  ['blackout.grid.cross_border_net_de_v2', 'DE'], // Energy-Charts CBET country=de; scheduled exchange
  ['blackout.markets.henry_hub_gas', 'US'], // EIA Henry Hub Natural Gas Spot Price, via the attributed mirror
]);
// These exact published series are EU aggregates, not measurements at the map marker.
const VERIFIED_EU_AGGREGATES = new Set([
  'cyber.physical.storage_level_anomaly_eu', // AGSI+ type=eu
  'war.energy.eu_gas_storage', // AGSI+ type=eu
  'blackout.gas.lng_terminal_sendout', // ALSI+ type=eu
  'blackout.gas.lng_inventory_eu', // ALSI+ type=eu
  'blackout.gas.storage_fill_eu', // explicitly EU AGSI+ mirror series
]);
const MAX_SNAPSHOT_AGE = 3 * 60 * 60 * 1000;

export function belongsToRegion(signal, region) {
  if (region === 'global') return true;
  if (isContinentalFrequency(signal.id)) return region === 'europe';
  const country = signal.geo?.cc || VERIFIED_COUNTRY_SCOPE.get(signal.id);
  if (region === 'europe') return EU.has(country) || (!country && VERIFIED_EU_AGGREGATES.has(signal.id));
  if (region === 'us') return country === 'US';
  if (region === 'mideast') return MIDEAST.has(country);
  return false;
}

export function regionFeed(signals, region, generatedAt, now = Date.now()) {
  const snapshotTime = Date.parse(generatedAt);
  if (!Number.isFinite(snapshotTime) || snapshotTime > now) {
    return { status: 'unavailable', count: 0, priorCount: 0, rows: [], nextChangeAt: Infinity };
  }
  const eligible = signals.filter(signal => signal.status === 'active' && signal.value != null &&
    signal.fresh === true && belongsToRegion(signal, region));
  const distinct = new Map();
  for (const signal of eligible) {
    if (!distinct.has(signal.id)) distinct.set(signal.id, signal);
  }
  const previous = [...distinct.values()];
  const snapshotExpiry = snapshotTime + MAX_SNAPSHOT_AGE;
  const snapshotStale = now >= snapshotExpiry;
  const current = previous.filter(signal => {
    const time = Date.parse(signal.ts);
    return Number.isFinite(time) && time <= snapshotTime && Number.isFinite(signal.freshUntilMs) &&
      signal.freshUntilMs >= snapshotTime && now <= signal.freshUntilMs;
  });
  const historical = snapshotStale || (previous.length > 0 && current.length === 0);
  const score = signal => Number.isFinite(signal.z) ? Math.abs(signal.z) : 0;
  const rows = (historical ? previous : current).filter(signal => signal.anomaly > 0 || score(signal) >= 2)
    .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id)).slice(0, 4);
  return {
    status: historical ? 'stale' : 'fresh',
    count: historical ? 0 : current.length,
    priorCount: previous.length,
    rows,
    nextChangeAt: snapshotStale ? Infinity : Math.min(snapshotExpiry, ...current.map(s => s.freshUntilMs + 1)),
  };
}
