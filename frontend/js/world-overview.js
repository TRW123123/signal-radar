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

/** Distinguish the Radar collection clock from the dates of individual readings. */
export function worldCollectionLabel(snap, now, locale, lang, fallback = false) {
  const de = lang === 'de';
  const at = Date.parse(snap?.generatedAt);
  if (!Number.isFinite(now) || !Number.isFinite(at) || at > now || !['live','snapshot'].includes(snap?.mode)) return '';
  const time = worldUpdateTime(at,now,locale);
  const title = snap.mode === 'snapshot' ? (de ? 'Stand der Aufzeichnung' : 'Recording timestamp')
    : (de ? 'Radar-Abruf' : 'Radar collection');
  const {age, live} = snapshotAvailability(snap,now,fallback);
  if (snap.mode !== 'live' || live || age < 60_000) return title+': '+time;
  const [scale, unit] = age >= UTC_DAY_MS ? [UTC_DAY_MS,'day'] : age >= UTC_HOUR_MS ? [UTC_HOUR_MS,'hour'] : [60_000,'minute'];
  const elapsed = new Intl.RelativeTimeFormat(locale,{style:'short',numeric:'always'}).format(-Math.floor(age/scale),unit);
  return title+': '+time+' ('+elapsed+')';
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

// Only these coarse, civilian public aggregates may become neutral world map points.
export const WORLD_PUBLIC_CATEGORIES = {
  energy:{de:'Strom',en:'Electricity',color:'#329abb'},
  finance:{de:'Finanzen',en:'Finance',color:'#b77800'},
  health:{de:'Versorgung',en:'Health services',color:'#aa71dd'},
};
const WORLD_PUBLIC = [
  { id:'us-rates', region:'us', kind:'finance', scenario:'finance', signal:'finance.credit.us_curve_10y3m',
    unit:'Prozentpunkte', collector:'fred', source:'FRED, Federal Reserve Bank of St. Louis',
    url:'https://fred.stlouisfed.org/series/T10Y3M', sourceLabel:'FRED · Federal Reserve Bank of St. Louis', days:14,
    de:'USA · Zinsen', en:'US · Interest rates', explainDe:'Wie weit zehnjährige US-Staatsanleihen und dreimonatige Papiere auseinanderliegen. Kein Krisensignal für sich.',
    explainEn:'The gap between ten-year and three-month US Treasury yields. Not a crisis signal on its own.' },
  { id:'eu-rates', region:'eu', kind:'finance', scenario:'finance', signal:'finance.credit.ecb_yield_curve_spread',
    unit:'Prozentpunkte', collector:'ecb-finance-rates', source:'EZB Data Portal SDMX API',
    url:'https://data.ecb.europa.eu/help/api/data', sourceLabel:'ECB Data Portal', days:14,
    de:'Euroraum · Zinsen', en:'Euro area · Interest rates', explainDe:'Abstand zwischen langen und kurzen Zinsen. Der Euroraum ist nicht die gesamte EU.',
    explainEn:'The gap between long and short interest rates. The euro area is not the whole EU.' },
  { id:'de-care', region:'eu', kind:'health', scenario:'bio', signal:'bio.clinical.icu_picu',
    unit:'% belegt', collector:'rki-intensivregister-github', source:'DIVI-Intensivregister (RKI, GitHub)',
    url:'https://github.com/robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland', sourceLabel:'RKI · DIVI (CC BY 4.0)', days:7,
    de:'Deutschland · Kinderintensivbetten', en:'Germany · Paediatric intensive care', explainDe:'Anteil belegter Kinderintensivbetten in Deutschland. Der Wert sagt nicht, warum die Betten belegt sind.',
    explainEn:'Share of paediatric intensive care beds occupied in Germany. The reading does not identify the reason.' },
];
function publicObservation(snap, def, cutoff) {
  const domains=snap?.scenarios?.find(s => s.id === def.scenario)?.domains ?? [];
  const s=domains.flatMap(x => x.signals ?? []).find(x => x.id === def.signal);
  const ts=Date.parse(s?.ts);
  if (!Number.isFinite(ts) || ts > cutoff ||
      s.status !== 'active' || !Number.isFinite(s.value) || s.unit !== def.unit ||
      s.collector !== def.collector || s.sourceName !== def.source || s.sourceUrl !== def.url ||
      (def.kind === 'health' && (s.value < 0 || s.value > 100))) return null;
  return {value:s.value,ts};
}

export function worldPublicReadings(snap, region, now = Date.now()) {
  const snapshotAt=Date.parse(snap?.generatedAt);
  if (!WORLD_REGIONS.some(r => r.id === region) || !Number.isFinite(now) || !Number.isFinite(snapshotAt)) return [];
  return WORLD_PUBLIC.flatMap(d => {
    if (region !== 'world' && region !== d.region) return [];
    const observation=publicObservation(snap,d,Math.min(snapshotAt,now));
    return observation && now-observation.ts <= d.days*UTC_DAY_MS ? [{...d,...observation}] : [];
  });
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

const COUNTRY_MEASUREMENTS = {
  'blackout.grid.frequency_de_deviation':['Netzfrequenz','Grid frequency'],
  'blackout.grid.net_load_de':['Stromverbrauch','Electricity demand'],
  'blackout.grid.wind_solar_infeed_de':['Wind- und Solarstrom','Wind and solar power'],
  'blackout.grid.load_fr':['Stromverbrauch','Electricity demand'],
  'blackout.grid.load_es':['Stromverbrauch','Electricity demand'],
  'blackout.grid.load_it':['Stromverbrauch','Electricity demand'],
  [US48]:['Stromverbrauch (48 Bundesstaaten)','Electricity demand (Lower 48 states)'],
};

/** List only map inputs with configured civil scope. No value or geometry
 * leaves this helper. A missing row is not proof of no past collection. */
export function worldMapCoverage(snap, region, now = Date.now()) {
  const view = WORLD_REGIONS.find(x => x.id === region);
  const at = Date.parse(snap?.generatedAt);
  if (!view || !Number.isFinite(now) || !Number.isFinite(at)) return [];
  const cutoff = Math.min(now,at);
  const from = id => snap?.scenarios?.find(x => x.id === id)?.domains?.flatMap(d => d.signals ?? []) ?? [];
  const status = (ts,limit) => !Number.isFinite(ts) ? 'missing' : now-ts > limit ? 'aged' : 'shown';
  const countryRows = WORLD_COUNTRIES.filter(c => !view.countries || view.countries.includes(c.code)).flatMap(c => {
    const signals = from(c.code === 'US' ? 'cyber' : 'blackout');
    return (c.code === 'US' ? [US48] : COUNTRY_SIGS[c.code]).map(id => {
      const row = signals.find(s => s.id === id);
      const t = c.code === 'US' ? worldUs48Window(row)?.end : Date.parse(row?.ts);
      const ts = row?.status === 'active' && Number.isFinite(row.value) && Number.isFinite(t) && t <= cutoff &&
        worldReadingSource(row,'en') && (id !== US48 || row.value > 0) ? t : null;
      const [de,en] = COUNTRY_MEASUREMENTS[id];
      return {id,de:c.de+' · '+de,en:c.en+' · '+en,ts,status:status(ts,48*UTC_HOUR_MS)};
    });
  });
  const publicRows = WORLD_PUBLIC.filter(d => region === 'world' || region === d.region).map(d => {
    const ts = publicObservation(snap,d,cutoff)?.ts ?? null;
    return {id:d.id,de:d.de,en:d.en,ts,status:status(ts,d.days*UTC_DAY_MS)};
  });
  return countryRows.concat(publicRows);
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
  const at = Date.parse(snap?.generatedAt);
  return ids.flatMap(id => {
    const s = readings.find(x => x.id === id);
    const measured = Date.parse(s?.ts);
    if (!s || s.status !== 'active' || !worldReadingSource(s,'en') || !Number.isFinite(s.value) || !Number.isFinite(measured) || !Number.isFinite(at) || !Number.isFinite(now) || measured > Math.min(at,now) || now-measured > 48*UTC_HOUR_MS) return [];
    return [s];
  });
}
