// Blackout signals from Energy-Charts (Fraunhofer ISE), SMARD (Bundesnetzagentur) and NOAA SWPC.
// Live/record: one power window per country (DE 24 h shared with Cyber, FR/ES/IT 12 h) and one price window (10 UTC days).
// Energy-Charts defaults: 2 requests/min per IP/endpoint, with bursts of 4 for public_power and 2 for price.
// FI is context only and uses the fourth public_power slot only when direct RTE serves France.
// Old six-hour/two-day fixture chunks stay replayable without another upstream request.
// France uses RTE’s national real-time aggregates, with Energy-Charts as fallback. SMARD DE load may lag ~20 hours.
import type { Collector, GeoRef, Observation } from '../core/types.ts';
import { DAY_MS, expect, floorDay, floorHour, num, obs } from './_helpers.ts';
import { DE_FREQUENCY_GRID, POWER_DE_FIXTURE, POWER_DE_WINDOW_H, POWER_WINDOW_H, completeQuarterHours, germanFrequency, germanPublicPower, parseRenewables, publicPowerUrl, toSeries, useEnergyChartsWindow, type PowerResp } from './energy-charts.ts';
import { parseSeries, weekStarts } from './smard.ts';
import { parseKp } from './noaa-swpc.ts';
import { FR_LOAD, FR_NUCLEAR, RTE_PROVIDER } from '../core/power-provenance.ts';

const BASE = 'https://api.energy-charts.info';
const HOUR = 3600_000;
const DE: GeoRef = { lat: 51.2, lon: 10.4, label: 'Deutschland', kind: 'country', cc: 'DE' };

export const S_FREQ = DE_FREQUENCY_GRID;
export const S_FEEDIN = 'blackout.grid.wind_solar_infeed_de';
export const S_LOAD = 'blackout.grid.net_load_de';
export const S_KP = 'blackout.weather.geomagnetic_storm';
export const S_PRICE = 'blackout.prices.day_ahead_de';
export const S_NUCLEAR_FR = FR_NUCLEAR;
export const S_LOAD_FI = 'blackout.grid.load_fi';
const POWER_FI_HOURS = 12;
const POWER_FI_FIXTURE = 'energy-charts/public_power-fi-12h.json';
/** Abschnitte für Sofort-Historie: Einspeisung DE (je POWER_WINDOW_H Stunden), Preis (je 2 Tage), Netzlast je Land (je POWER_WINDOW_H Stunden). */
export const FEEDIN_CHUNKS = POWER_DE_WINDOW_H / POWER_WINDOW_H;
export const PRICE_CHUNKS = 5;
export const LOAD_CHUNKS = 2;
export const LOAD_COUNTRIES: { cc: string; label: string; lat: number; lon: number }[] = [
  { cc: 'FR', label: 'Frankreich', lat: 46.6, lon: 2.4 },
  { cc: 'ES', label: 'Spanien', lat: 40.2, lon: -3.7 },
  { cc: 'IT', label: 'Italien', lat: 42.8, lon: 12.6 },
];
export const loadSignalId = (cc: string) => `blackout.grid.load_${cc.toLowerCase()}`;
/** Fixture-Name eines Abschnitts; Abschnitt 0 behält den bisherigen Namen. */
export function chunkFixture(base: string, ext: string, i: number): string { return i === 0 ? `${base}.${ext}` : `${base}-${i}.${ext}`; }

/** /public_power -> Stundenmittel (MW) einer Erzeugungsart bzw. der Last ("Load") je vollständiger Stunde vor `before`. */
export function parseTypeHourly(body: { unix_seconds?: unknown; production_types?: { name?: string; data?: unknown }[] }, name: string, before: number): { hour: number; mw: number }[] {
  const types = expect(Array.isArray(body?.production_types) ? body.production_types : null, 'production_types');
  const t = types.find((x) => x?.name === name);
  if (!t) throw new Error(`unerwartete Antwort: Reihe ${name} fehlt`);
  return completeQuarterHours(toSeries(body.unix_seconds, t.data, name), before);
}

const RTE_API = 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/eco2mix-national-tr/records';
const RTE_FIXTURE = 'rte/eco2mix-national.json';
const RTE_LOOKBACK_H = 24;

export function rteNationalUrl(before: number) {
  const start = new Date(before - RTE_LOOKBACK_H * HOUR).toISOString();
  const end = new Date(before).toISOString();
  const q = new URLSearchParams({
    select: 'date_heure,consommation,nucleaire,nature',
    where: `date_heure >= '${start}' and date_heure < '${end}'`,
    order_by: 'date_heure desc',
    limit: String(RTE_LOOKBACK_H * 4),
  });
  return `${RTE_API}?${q}`;
}

export function parseRteNational(body: { results?: unknown }, before: number): Observation[] {
  const rows = expect(Array.isArray(body?.results) ? body.results : null, 'RTE results');
  const times: number[] = [];
  const load: (number | null)[] = [], nuclear: (number | null)[] = [];
  for (const row of rows) {
    if (row?.nature !== 'Données temps réel' || typeof row.date_heure !== 'string'
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(row.date_heure)) continue;
    const t = Date.parse(row.date_heure);
    if (!Number.isFinite(t) || t < before - RTE_LOOKBACK_H * HOUR || t >= before) continue;
    times.push(t / 1000);
    load.push(typeof row.consommation === 'number' ? row.consommation : null);
    nuclear.push(typeof row.nucleaire === 'number' ? row.nucleaire : null);
  }
  const input = {
    unix_seconds: times,
    production_types: [{ name: 'Load', data: load }, { name: 'Nuclear', data: nuclear }],
  };
  return ([['Load', FR_LOAD], ['Nuclear', S_NUCLEAR_FR]] as const).flatMap(([name, id]) =>
    parseTypeHourly(input, name, before).map(row => obs(id, row.hour, Math.round(row.mw), { provider: RTE_PROVIDER })));
}

interface PriceResp { unix_seconds?: unknown; price?: unknown }

/** /price -> Tagesmittel (EUR/MWh) je vollständigem UTC-Tag vor `before`. Unvollständige Tage und Tage mit Lücken fehlen. */
export function parseDayAheadDaily(body: PriceResp, before: number): { day: string; eurMwh: number }[] {
  const unix = expect(Array.isArray(body.unix_seconds) ? body.unix_seconds : null, 'unix_seconds');
  const price = expect(Array.isArray(body.price) ? body.price : null, 'price');
  if (unix.length !== price.length) return [];
  const quarter = 900_000;
  // The actual DE–LU feed switched grids at 22:00 UTC on 30 September 2025
  // (start of the 1 October local delivery day). See the dated licensed fixture.
  const transition = Date.UTC(2025, 8, 30, 22);
  const stepAt = (at: number) => at < transition ? HOUR : quarter;
  const groups = new Map<number, Map<number, number | null>>();
  for (let i = 0; i < unix.length; i++) {
    const t = num(unix[i]);
    if (t === null || !Number.isSafeInteger(t) || Math.abs(t) > 8640000000000) return [];
    const ms = t * 1000;
    const day = Math.floor(ms / DAY_MS) * DAY_MS;
    if (day + DAY_MS > before) continue;
    const rows = groups.get(day) ?? groups.set(day, new Map()).get(day)!;
    rows.set(ms, rows.has(ms) ? null : num(price[i]));
  }
  const out: { day: string; eurMwh: number }[] = [];
  for (const [day, vals] of [...groups].sort((a, b) => a[0] - b[0])) {
    let weighted = 0;
    let count = 0;
    let complete = true;
    for (let at = day; at < day + DAY_MS;) {
      const value = vals.get(at);
      if (value == null) { complete = false; break; }
      const step = stepAt(at);
      weighted += value * (step / quarter);
      count++;
      at += step;
    }
    if (!complete || vals.size !== count) continue;
    const mean = weighted / (DAY_MS / quarter);
    if (mean < -600 || mean > 4000) continue; // Plausibilität: andere Einheit
    out.push({ day: new Date(day).toISOString().slice(0, 10), eurMwh: mean });
  }
  return out;
}

const hourly = { method: 'hour-of-week' as const, windowDays: 28, minPoints: 48 };
const common = { scenarios: ['blackout'], evidenceClass: 'A' as const, manipulability: 'low' as const, kind: 'gauge' as const, geo: DE };
const CCBY = 'CC BY 4.0 (Energy-Charts, Fraunhofer ISE)';

const collector: Collector = {
  id: 'blackout-grid-bridge',
  title: 'Stromnetz Deutschland (Frequenz, Einspeisung, Last, Preis) und Kp-Index, Blackout-Sicht',
  sourceUrl: 'https://api.energy-charts.info/',
  intervalMinutes: 60,
  signals: [
    {
      ...common, id: S_FREQ, geo: undefined, domain: 'grid', name: "Netzfrequenz Kontinentaleuropa: größte Abweichung",
      plain: "Kontinentaleuropäisches Verbundnetz, Messreihe aus Deutschland. Größte Abweichung von 50 Hz in den letzten vier Minuten jeder Stunde; keine Messung über die ganze Stunde und kein Nachweis eines lokalen Stromausfalls.",
      direction: 'up', weight: 0.9, unit: 'mHz', intervalMinutes: 60, holdHours: 6, baseline: hourly, thresholds: { absFloor: 5 },
      independenceGroup: 'energy-charts', license: CCBY, sourceName: 'Energy-Charts (Fraunhofer ISE)', sourceUrl: 'https://api.energy-charts.info/',
      banalCauses: ['Handelsviertelstunden-Sprünge', 'Kraftwerks- oder Leitungsausfall', 'Stundenwechsel-Rampen der Erzeugung'],
    },
    {
      ...common, id: S_FEEDIN, domain: 'grid', name: 'Wind- und Solareinspeisung Deutschland',
      plain: 'Wie viel Strom Wind und Sonne gerade ins deutsche Netz liefern; ein Einbruch bei hoher Last ist das Muster einer Dunkelflaute.',
      direction: 'down', weight: 0.5, unit: 'MW', intervalMinutes: 60, holdHours: 6, baseline: hourly, thresholds: { relFloor: 0.1 },
      independenceGroup: 'energy-charts', license: CCBY, sourceName: 'Energy-Charts (Fraunhofer ISE)', sourceUrl: 'https://api.energy-charts.info/',
      banalCauses: ['Nacht', 'Hochdruckwetter ohne Knappheit', 'Sturmabschaltung'],
    },
    {
      ...common, id: S_LOAD, domain: 'grid', name: 'Netzlast Deutschland (SMARD)',
      plain: 'Wie viel Strom in Deutschland gerade verbraucht wird; ein abrupter Einbruch ohne Feiertag oder Wetter kann einen Ausfall anzeigen.',
      direction: 'down', weight: 0.5, unit: 'MW', intervalMinutes: 60, holdHours: 6, maxAgeHours: 36, baseline: hourly, thresholds: { relFloor: 0.05 },
      independenceGroup: 'smard', license: 'CC BY 4.0 (Bundesnetzagentur | SMARD.de)', sourceName: 'SMARD (Bundesnetzagentur)', sourceUrl: 'https://www.smard.de/',
      banalCauses: ['Feiertage und Brückentage', 'Wetter', 'Zeitumstellung'],
    },
    {
      ...common, id: S_KP, domain: 'weather', name: 'Sonnensturm: geomagnetische Aktivität (Kp-Index)',
      plain: 'Wie stark Sonnenstürme das Erdmagnetfeld gerade stören; starke Stürme können in seltenen Fällen Hochspannungsnetze belasten.',
      direction: 'up', weight: 0.4, unit: 'Kp', intervalMinutes: 180, holdHours: 12, baseline: { method: 'rolling', windowDays: 28, minPoints: 14 },
      geo: undefined, independenceGroup: 'noaa-swpc', license: 'US-Regierungsdaten, gemeinfrei', sourceName: 'NOAA Space Weather Prediction Center',
      sourceUrl: 'https://services.swpc.noaa.gov/products/',
      banalCauses: ['Normale Sonnenaktivität im Elfjahreszyklus', 'Polarlichter ohne Netzfolgen'],
    },
    {
      ...common, id: S_PRICE, domain: 'prices', name: 'Strompreis Day-Ahead Deutschland (Tagesmittel)',
      plain: 'Was Strom für den nächsten Tag an der Börse im Mittel kostet; Preisspitzen zeigen Knappheit.',
      direction: 'up', weight: 0.6, unit: 'EUR/MWh', intervalMinutes: 1440, holdHours: 48, baseline: { method: 'rolling', windowDays: 28, minPoints: 14 },
      thresholds: { relFloor: 0.1 }, independenceGroup: 'energy-charts',
      license: 'CC BY 4.0 (Bundesnetzagentur | SMARD.de via Energy-Charts, Fraunhofer ISE)',
      sourceName: 'Energy-Charts (Fraunhofer ISE)', sourceUrl: 'https://api.energy-charts.info/',
      banalCauses: ['Gaspreis', 'CO2-Preis', 'Windflaute im Winter', 'Feiertage'],
    },
    {
      ...common, id: S_LOAD_FI, domain: 'grid', name: 'Stromverbrauch Finnland (Netzlast)',
      plain: 'Durchschnittlicher Stromverbrauch Finnlands in einer vollständigen Stunde. Der Wert allein zeigt keinen Stromausfall.',
      direction: 'down', weight: 0, observationOnly: true, unit: 'MW', intervalMinutes: 60, maxAgeHours: 3, baseline: hourly,
      geo: { lat: 64.7, lon: 26.0, label: 'Finnland', kind: 'country', cc: 'FI' },
      independenceGroup: 'energy-charts', license: CCBY, sourceName: 'Energy-Charts (Fraunhofer ISE)',
      sourceUrl: 'https://api.energy-charts.info/', banalCauses: ['Wetter', 'Feiertage', 'Nachmeldungen'],
    },
    ...LOAD_COUNTRIES.map((c) => ({
      ...common, id: loadSignalId(c.cc), domain: 'grid', name: `Stromverbrauch ${c.label} (Netzlast)`,
      plain: `Wie viel Strom in ${c.label} gerade verbraucht wird. Bei einem großen Stromausfall bricht der Wert plötzlich ein.`,
      direction: 'down' as const, weight: 0.5, unit: 'MW', intervalMinutes: 60, holdHours: 6, baseline: hourly, thresholds: { relFloor: 0.05 },
      geo: { lat: c.lat, lon: c.lon, label: c.label, kind: 'country' as const, cc: c.cc },
      independenceGroup: 'energy-charts', license: CCBY, sourceName: 'Energy-Charts (Fraunhofer ISE)', sourceUrl: 'https://api.energy-charts.info/',
      banalCauses: ['Feiertage und Brückentage', 'Wetter', 'Zeitumstellung', 'Nachmeldungen der Netzbetreiber'],
    })),
    {
      ...common, id: S_NUCLEAR_FR, domain: 'plants', name: 'Kernkrafterzeugung Frankreich gemessen',
      plain: 'Wie viel Strom die französischen Kernkraftwerke gerade liefern. Fallen viele Blöcke unerwartet aus, fehlt Strom in ganz Europa.',
      direction: 'down', weight: 0.7, unit: 'MW', intervalMinutes: 60, holdHours: 6, baseline: hourly, thresholds: { relFloor: 0.05 },
      geo: { lat: 46.6, lon: 2.4, label: 'Frankreich', kind: 'country', cc: 'FR' },
      independenceGroup: 'energy-charts', license: CCBY, sourceName: 'Energy-Charts (Fraunhofer ISE)', sourceUrl: 'https://api.energy-charts.info/',
      banalCauses: ['Lastfolgebetrieb', 'Geplante Revisionen', 'Kühlwasser-Grenzen im Sommer', 'Streiks'],
    },
  ],
  async collect(ctx) {
    const observations: Observation[] = [];
    const before = floorHour(ctx.now).getTime();
    const enc = (d: Date) => encodeURIComponent(d.toISOString().slice(0, 16) + 'Z');
    let failures = 0;
    let hasFullRte = false;
    let requiredPowerFailed = false;
    const attempts = 5 + LOAD_COUNTRIES.length;
    const tryPart = async (what: string, fn: () => Promise<void>) => {
      try { await fn(); } catch (e) { failures++; ctx.log(`${what} übersprungen: ${(e as Error).message}`); }
    };

    await tryPart('Frequenz', async () => {
      for (const r of await germanFrequency(ctx.http, before, ctx.storedTimes)) observations.push(obs(S_FREQ, r.hour, r.maxDevMHz, { samples: r.n }));
    });
    await tryPart('Einspeisung', async () => {
      if (useEnergyChartsWindow(ctx.http, POWER_DE_FIXTURE)) {
        const body = await germanPublicPower(ctx.http, before).catch(e => { requiredPowerFailed = true; throw e; });
        for (const r of parseRenewables(body, before)) observations.push(obs(S_FEEDIN, r.hour, r.mw));
        return;
      }
      // Abschnitt 0 = jüngste 6 Stunden, ältere Abschnitte für die Sofort-Historie; Fehler je Abschnitt nur protokollieren.
      let ok = 0;
      for (let i = 0; i < FEEDIN_CHUNKS; i++) {
        const end = before - i * POWER_WINDOW_H * HOUR;
        const url = publicPowerUrl('de', end, POWER_WINDOW_H);
        try {
          const body = await ctx.http.json<Parameters<typeof parseRenewables>[0]>(url, { fixture: chunkFixture(`energy-charts/public_power-${POWER_WINDOW_H}h`, 'json', i) });
          for (const r of parseRenewables(body, end)) observations.push(obs(S_FEEDIN, r.hour, r.mw));
          ok++;
        } catch (e) { ctx.log(`Einspeisung Abschnitt ${i} übersprungen: ${(e as Error).message}`); }
      }
      if (!ok) throw new Error('kein Abschnitt lesbar');
    });
    for (const c of LOAD_COUNTRIES) {
      await tryPart(`Stromdaten ${c.cc}`, async () => {
        const supplied = new Set<string>();
        if (c.cc === 'FR' && (ctx.http.mode !== 'replay' || ctx.http.hasFixture?.(RTE_FIXTURE))) {
          try {
            const rows = parseRteNational(await ctx.http.json<Parameters<typeof parseRteNational>[0]>(
              rteNationalUrl(before), { fixture: RTE_FIXTURE }), before);
            observations.push(...rows);
            for (const row of rows) supplied.add(`${row.signalId}:${Date.parse(row.ts)}`);
            const newest = before - HOUR;
            if ([FR_LOAD, S_NUCLEAR_FR].every(id => supplied.has(`${id}:${newest}`))) {
              hasFullRte = true;
              return;
            }
            ctx.log('RTE: jüngste Stunde unvollständig; Energy-Charts ergänzt fehlende Reihen/Stunden');
          } catch (e) { ctx.log(`RTE nicht auswertbar: ${(e as Error).message}; Energy-Charts als Rückfall`); }
        }
        const addCountryRows = (body: PowerResp, end: number, section = '') => {
          const series = [
            { type: 'Load', id: loadSignalId(c.cc), label: `Netzlast ${c.cc}` },
            ...(c.cc === 'FR' ? [{ type: 'Nuclear', id: S_NUCLEAR_FR, label: 'Kernkraft FR' }] : []),
          ];
          let readable = 0;
          for (const { type, id, label } of series) {
            try {
              const rows = parseTypeHourly(body, type, end);
              readable++;
              if (!rows.length) ctx.log(`${label}${section}: keine auswertbaren Stundenwerte`);
              for (const r of rows) if (!supplied.has(`${id}:${r.hour}`)) observations.push(obs(id, r.hour, Math.round(r.mw)));
            } catch (e) {
              ctx.log(`${label}${section}: Messreihe nicht auswertbar: ${(e as Error).message}`);
            }
          }
          if (!readable) throw new Error('keine Messreihe lesbar');
        };
        const country = c.cc.toLowerCase();
        const hours = LOAD_CHUNKS * POWER_WINDOW_H;
        const fixture = `energy-charts/public_power-${country}-${hours}h.json`;
        if (useEnergyChartsWindow(ctx.http, fixture)) {
          const url = publicPowerUrl(country, before, hours);
          try { addCountryRows(await ctx.http.json<PowerResp>(url, { fixture }), before); }
          catch (e) {
            requiredPowerFailed = true;
            if (!supplied.size) throw e;
            ctx.log(`Energy-Charts FR nicht auswertbar: ${(e as Error).message}; gültige RTE-Werte bleiben erhalten`);
          }
          return;
        }
        let ok = 0;
        for (let i = 0; i < LOAD_CHUNKS; i++) {
          const end = before - i * POWER_WINDOW_H * HOUR;
          const url = publicPowerUrl(country, end, POWER_WINDOW_H);
          try {
            const body = await ctx.http.json<PowerResp>(url, { fixture: chunkFixture(`energy-charts/public_power-${country}-${POWER_WINDOW_H}h`, 'json', i) });
            addCountryRows(body, end, ` Abschnitt ${i}`);
            ok++;
          } catch (e) { ctx.log(`Stromdaten ${c.cc} Abschnitt ${i} übersprungen: ${(e as Error).message}`); }
        }
        if (!ok) throw new Error('kein Abschnitt lesbar');
      });
    }
    // DE (shared), ES and IT use three requests. A French fallback uses the fourth,
    // so FI must yield to it, and to any upstream failure or rate limit.
    // In replay, never request an older fixture or invent a missing hour.
    if (hasFullRte && !requiredPowerFailed && useEnergyChartsWindow(ctx.http, POWER_FI_FIXTURE)) {
      try {
        const url = publicPowerUrl('fi', before, POWER_FI_HOURS);
        const body = await ctx.http.json<PowerResp>(url, { fixture: POWER_FI_FIXTURE });
        for (const r of parseTypeHourly(body, 'Load', before)) {
          observations.push(obs(S_LOAD_FI, r.hour, Math.round(r.mw)));
        }
      } catch (e) {
        ctx.log(`Optionale Stromdaten FI übersprungen: ${(e as Error).message}`);
      }
    }
    await tryPart('Netzlast', async () => {
      let ok = 0;
      for (const w of weekStarts(before, 4)) {
        try {
          const body = await ctx.http.json<{ series?: unknown }>(`https://www.smard.de/app/chart_data/410/DE/410_DE_hour_${w}.json`, { fixture: `smard/410_DE_hour_${w}.json` });
          for (const p of parseSeries(body, before)) observations.push(obs(S_LOAD, p.ts, p.mw));
          ok++;
        } catch (e) { ctx.log(`SMARD Woche ${w} übersprungen: ${(e as Error).message}`); }
      }
      if (!ok) throw new Error('keine Wochendatei lesbar');
    });
    await tryPart('Kp-Index', async () => {
      const body = await ctx.http.json<unknown>('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', { fixture: 'noaa-swpc/planetary-k-index.json' });
      for (const p of parseKp(body)) observations.push(obs(S_KP, p.ts, p.kp));
    });
    await tryPart('Strompreis', async () => {
      const accepted = new Map<string, number>();
      const publish = () => {
        for (const [day, value] of accepted) observations.push(obs(S_PRICE, `${day}T00:00:00Z`, value));
        if (ctx.http.mode !== 'replay') {
          const latest = [...accepted.keys()].sort().at(-1);
          ctx.log(`DE-LU Day-Ahead: ${accepted.size} vollständige UTC-Tage${latest ? `, letzter ${latest} (${accepted.get(latest)!.toFixed(4)} EUR/MWh)` : ''}`);
        }
      };
      const days = PRICE_CHUNKS * 2;
      const fixture = `energy-charts/price-de-lu-${days}d.json`;
      if (useEnergyChartsWindow(ctx.http, fixture)) {
        const end = floorDay(ctx.now).getTime();
        const url = `${BASE}/price?bzn=DE-LU&start=${enc(new Date(end - days * DAY_MS))}&end=${enc(new Date(end))}`;
        const body = await ctx.http.json<PriceResp>(url, { fixture });
        for (const r of parseDayAheadDaily(body, end)) accepted.set(r.day, r.eurMwh);
        publish();
        return;
      }
      let ok = 0;
      for (let i = 0; i < PRICE_CHUNKS; i++) {
        const end = floorDay(ctx.now).getTime() - i * 2 * DAY_MS;
        const url = `${BASE}/price?bzn=DE-LU&start=${enc(new Date(end - 2 * DAY_MS))}&end=${enc(new Date(end))}`;
        try {
          const body = await ctx.http.json<PriceResp>(url, { fixture: chunkFixture('energy-charts/price-de-lu-2d', 'json', i) });
          for (const r of parseDayAheadDaily(body, end)) accepted.set(r.day, r.eurMwh);
          ok++;
        } catch (e) { ctx.log(`Strompreis Abschnitt ${i} übersprungen: ${(e as Error).message}`); }
      }
      if (!ok) throw new Error('kein Abschnitt lesbar');
      publish();
    });
    if (failures === attempts) throw new Error('Blackout-Brücke: alle Abfragen fehlgeschlagen');
    if (!observations.length) throw new Error('Blackout-Brücke: keine auswertbaren Messwerte');
    // Keep valid space-weather observations, but they do not prove that any
    // electrical source worked. Wait before retrying to limit upstream pressure.
    if (observations.every(o => o.signalId === S_KP)) {
      return { observations, partial: { reason: 'Nur Weltraumwetter, keine Stromnetzdaten', retryAfterMinutes: 30 } };
    }
    return { observations };
  },
};

export default collector;
