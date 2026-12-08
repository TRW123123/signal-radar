import { snapshotAvailability } from './snapshot-availability.js';
import { measurementFreshness } from './measurement-freshness.js';
import { nationalGridCard } from './national-grid-cards.js';

const UTC_DAY_MS = 86_400_000;
const UTC_HOUR_MS = 3_600_000;
const US48 = 'cyber.physical.us_demand_balancing_authorities';
const EIA = 'U.S. Energy Information Administration (EIA)';
const EIA_MONITOR = 'https://www.eia.gov/electricity/gridmonitor/';
const isUS48 = s => s?.id === US48 && s.collector === 'eia' && s.unit === 'MW' &&
  s.sourceName === EIA && s.sourceUrl === EIA_MONITOR;

// EIA uses hour-ending UTC timestamps for this aggregate.
export function worldUs48Window(s) {
  const end = Date.parse(s?.ts);
  return isUS48(s) && Number.isFinite(end) && end % UTC_HOUR_MS === 0 ?
    { start:end - UTC_HOUR_MS, end } : null;
}

/** Keep same-day timestamps short, but never let a previous day's clock time
 * look like today's update. UTC date and displayed clock use the same zone. */
export function worldUpdateTime(at, now, locale) {
  if (!Number.isFinite(at) || !Number.isFinite(now)) return '';
  const olderDay = Math.floor(at / UTC_DAY_MS) !== Math.floor(now / UTC_DAY_MS);
  const oldYear = new Date(at).getUTCFullYear() !== new Date(now).getUTCFullYear();
  return new Intl.DateTimeFormat(locale, {
    hour:'2-digit', minute:'2-digit', timeZone:'UTC', timeZoneName:'short', hourCycle:'h23',
    ...(olderDay ? {day:'numeric', month:'short', ...(oldYear ? {year:'numeric'} : {})} : {}),
  }).format(at);
}

export const WORLD_TOPICS = ['blackout','cyber','war','finance','ai','nuclear','bio'];
export function worldOverview(snap, flags, now = Date.now(), fallback = false) {
  const age = snapshotAvailability(snap, now, fallback);
  const items = [];
  if (age.live) for (const id of WORLD_TOPICS) {
    const sc = snap.scenarios?.find(x => x.id === id);
    if (!sc || !['yes','no'].includes(flags[id])) continue;
    const readings = (sc.domains ?? []).flatMap(d => d.signals ?? []);
    const { freshAtSnapshot, expiredSince } = measurementFreshness(readings, snap.generatedAt, now);
    if (!freshAtSnapshot || expiredSince) continue;
    items.push({id, kind:flags[id] === 'yes' ? 'multiple' : sc.level === 1 ? 'note' : 'no'});
  }
  const multiple = items.filter(x => x.kind === 'multiple').length;
  const note = items.filter(x => x.kind === 'note').length;
  return {current:age.live, multiple, note, covered:items.length, items};
}

// Country view: approved civil national aggregates only. Do not copy
// the underlying map's infrastructure, security or conflict points here.
export const WORLD_COUNTRIES = [
  { code:'DE', iso:'276', de:'Deutschland', en:'Germany', lon:10.4, lat:51.1 },
  { code:'FR', iso:'250', de:'Frankreich', en:'France', lon:2.4, lat:46.5 },
  { code:'ES', iso:'724', de:'Spanien', en:'Spain', lon:-3.7, lat:40.4 },
  { code:'IT', iso:'380', de:'Italien', en:'Italy', lon:12.5, lat:42.8 },
  { code:'US', iso:'840', de:'USA', en:'United States', lon:-98, lat:39 }
];
// Only regions with individually attributed national aggregate readings.
export const WORLD_REGIONS = [
  { id:'world', de:'Welt', en:'World', center:[12,22], countries:null },
  { id:'eu', de:'EU', en:'EU', center:[11,48], countries:['DE','FR','ES','IT'] },
  { id:'us', de:'USA', en:'US', center:[-98,39], countries:['US'] },
];
export function worldRegionCountries(snap, region, now = Date.now()) {
  const view = WORLD_REGIONS.find(x => x.id === region);
  if (!view) return [];
  return WORLD_COUNTRIES.filter(c => (!view.countries || view.countries.includes(c.code)) &&
    worldCountryReadings(snap,c.code,now).length);
}

const COUNTRY_SIGS = {
  DE:['blackout.grid.frequency_de_deviation','blackout.grid.net_load_de','blackout.grid.wind_solar_infeed_de'],
  FR:['blackout.grid.load_fr'],
  ES:['blackout.grid.load_es'],
  IT:['blackout.grid.load_it'],
};
const EXTRA_FRAUNHOFER = new Set([
  'blackout.grid.wind_solar_infeed_de','blackout.grid.load_es','blackout.grid.load_it',
]);

/** Use the provenance on this observation, never catalog or collector guesses. */
export function worldReadingSource(signal, lang) {
  if (isUS48(signal)) return {label:EIA,href:EIA_MONITOR};
  const known = nationalGridCard(signal, lang)?.source;
  if (known) return known;
  if (EXTRA_FRAUNHOFER.has(signal?.id) && signal.unit === 'MW' &&
      signal.sourceName === 'Energy-Charts (Fraunhofer ISE)' &&
      signal.sourceUrl === 'https://api.energy-charts.info/') {
    return { label:'Fraunhofer ISE · Energy-Charts', href:'https://api.energy-charts.info/' };
  }
  return null;
}

export function worldCountryReadings(snap, cc, now = Date.now()) {
  if (cc === 'US') {
    // One allowlisted public grid-wide reading; never expose the source
    // scenario, related readings, locations, scores, or an implied incident.
    const all = snap?.scenarios?.find(x => x.id === 'cyber')?.domains?.flatMap(d => d.signals ?? []) ?? [];
    const s = all.find(x => x.id === US48);
    const window = worldUs48Window(s);
    const at = Date.parse(snap?.generatedAt);
    if (!window || !Number.isFinite(at) || !Number.isFinite(now) || window.end > Math.min(at,now) ||
        now-window.end > 48*UTC_HOUR_MS || s.status !== 'active' || !Number.isFinite(s.value) || s.value <= 0) return [];
    const {id,collector,unit,ts,value,sourceName,sourceUrl,license} = s;
    return [{id,collector,unit,ts,value,sourceName,sourceUrl,license}];
  }
  const ids = COUNTRY_SIGS[cc];
  if (!ids || !WORLD_COUNTRIES.some(x => x.code === cc)) return [];
  const readings = snap?.scenarios?.find(x => x.id === 'blackout')?.domains?.flatMap(d => d.signals ?? []) ?? [];
  const at = Date.parse(snap.generatedAt);
  return ids.flatMap(id => {
    const s = readings.find(x => x.id === id);
    const measured = Date.parse(s?.ts);
    if (!s || s.status !== 'active' || !Number.isFinite(s.value) || !Number.isFinite(measured) || !Number.isFinite(at) || measured > at || at-measured > 48*60*60_000) return [];
    return [s];
  });
}
