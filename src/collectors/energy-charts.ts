// Netzfrequenz und Wind/PV-Einspeisung Deutschland (Evidenzklasse A: unabhängige Messung).
// Quelle: Energy-Charts API, Fraunhofer ISE, https://api.energy-charts.info/ (Swagger-Doku dort), kein Key.
// Lizenz: CC BY 4.0, Namensnennung "Energy-Charts, Fraunhofer ISE". Nur Leseabfragen mit kleinem Zeitfenster.
// Netzfrequenz: Maximum und Standardabweichung aus den letzten vier Minuten jeder abgeschlossenen UTC-Stunde.
// Live wird nur bei gespeicherten Lücken das gemeinsame Abruffenster vergrößert; Replay bleibt unverändert.
// Harmlose Ursachen: Kraftwerks-/Leitungsausfälle, Handelsviertelstunden-Sprünge (Frequenz); Wolkenfronten, Sturmabschaltung,
// Abregelung, Tageszeit (Einspeisung).
// Live /frequency liefert unix_seconds/data in Sekunden; /public_power bleibt hiervon unverändert.

import type { Collector, CollectContext, HttpClient, Observation } from '../core/types.ts';
import { expect, floorHour, num, obs } from './_helpers.ts';

const BASE = 'https://api.energy-charts.info';
// Sekundenauflösung: ca. 18,9 Zeichen je Sekunde (3 Stunden waren 204 kB); 4 Minuten ≈ 240 Werte ≈ 4 500 Zeichen.
export const FREQ_WINDOW_MIN = 4;
export const FREQ_RECOVERY_HOURS = 4;
export const FREQ_MAX_RECOVERY_HOURS = 13;
export const FREQ_ARCHIVE_HOURS = 30; // One exact four-minute archive request, never a 30-hour payload.
export const DE_FREQUENCY_DEVIATION = 'cyber.physical.frequency_deviation_de';
export const DE_FREQUENCY_VARIATION = 'cyber.physical.frequency_stddev_de';
export const DE_FREQUENCY_GRID = 'blackout.grid.frequency_de_deviation';
/** Fenster für /public_power in Stunden (die Läufe sind stündlich; Überlappung fängt ausgefallene Läufe auf). */
export const POWER_WINDOW_H = 6;
export const POWER_DE_WINDOW_H = 24;
export const POWER_DE_FIXTURE = `energy-charts/public_power-de-${POWER_DE_WINDOW_H}h.json`;
export const useEnergyChartsWindow = (http: HttpClient, name: string) => http.mode !== 'replay' || !!http.hasFixture?.(name);
const HOUR = 3600_000;
const enc = (d: Date) => encodeURIComponent(d.toISOString().slice(0, 16) + 'Z');

export function publicPowerUrl(country: string, before: number, hours: number): string {
  return `${BASE}/public_power?country=${country}&start=${enc(new Date(before - hours * HOUR))}&end=${enc(new Date(before))}`;
}

export interface Series { ts: number[]; values: (number | null)[] }

interface FreqResp { unix_seconds?: unknown; data?: unknown }
export interface PowerResp { unix_seconds?: unknown; production_types?: { name?: string; data?: unknown }[] }

export function toSeries(unix: unknown, data: unknown, what: string): Series {
  if (!Array.isArray(unix) || !Array.isArray(data)) throw new Error(`unerwartete Antwort: ${what} fehlt`);
  const n = Math.min(unix.length, data.length);
  const ts: number[] = [];
  const values: (number | null)[] = [];
  for (let i = 0; i < n; i++) {
    const t = num(unix[i]);
    if (t === null) continue;
    ts.push(t * 1000);
    values.push(num(data[i]));
  }
  return { ts, values };
}

// Both lenses consume the same DE response. One shared HTTP client per run; only one request per completed hour.
// A rejection is shared as well (don't immediately spend a second request on rate-limit/error); new runs try again.
const dePower = new WeakMap<HttpClient, { before: number; inFlight: Promise<PowerResp> }>();
export function germanPublicPower(http: HttpClient, before: number): Promise<PowerResp> {
  const prior = dePower.get(http);
  if (prior?.before === before) return prior.inFlight;
  const inFlight = http.json<PowerResp>(publicPowerUrl('de', before, POWER_DE_WINDOW_H), {
    fixture: POWER_DE_FIXTURE,
  });
  dePower.set(http, { before, inFlight });
  return inFlight;
}

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

/** Group by UTC hour; returns only hours before `before` with enough valid samples. */
export function byHour(s: Series, before: number, windowMs = HOUR): Map<number, number[]> {
  const gaps: number[] = [];
  for (let i = 1; i < s.ts.length; i++) gaps.push(s.ts[i] - s.ts[i - 1]);
  const step = median(gaps);
  if (!(step > 0)) return new Map();
  const expected = Math.max(1, Math.round(Math.min(windowMs, HOUR) / step));
  const groups = new Map<number, (number | null)[]>();
  for (let i = 0; i < s.ts.length; i++) {
    const h = Math.floor(s.ts[i] / HOUR) * HOUR;
    if (h >= before) continue;
    (groups.get(h) ?? groups.set(h, []).get(h)!).push(s.values[i]);
  }
  const out = new Map<number, number[]>();
  for (const [h, vals] of groups) {
    const ok = vals.filter((v): v is number => v !== null);
    if (ok.length >= Math.ceil(expected * 0.8) && ok.length === vals.length) out.set(h, ok);
  }
  return out;
}

/**
 * Frequency series (Hz) -> per UTC hour: max |f-50| and standard deviation, both in mHz. The series may cover only a window
 * (default: a whole hour; the collector fetches the last FREQ_WINDOW_MIN minutes of the last complete hour), which then labels that hour.
 */
export function parseFrequency(body: FreqResp, before: number, windowMs = HOUR): { hour: number; maxDevMHz: number; stdMHz: number; n: number }[] {
  const s = toSeries(body.unix_seconds, body.data, 'unix_seconds/data');
  const out: { hour: number; maxDevMHz: number; stdMHz: number; n: number }[] = [];
  for (const [hour, vals] of byHour(s, before, windowMs)) {
    // plausibility: values in Hz around 50; anything else means a changed unit
    if (vals.some((v) => v < 40 || v > 60)) continue;
    const dev = vals.map((v) => (v - 50) * 1000);
    const mean = dev.reduce((a, b) => a + b, 0) / dev.length;
    const std = Math.sqrt(dev.reduce((a, b) => a + (b - mean) ** 2, 0) / dev.length);
    out.push({ hour, maxDevMHz: Math.max(...dev.map(Math.abs)), stdMHz: std, n: vals.length });
  }
  return out.sort((a, b) => a.hour - b.hour);
}

/** Read up to the requested number of historical tails of 240 seconds. Require the same 80%
 * coverage as the old one-hour parser, counting each second once. Conflicting
 * duplicate values, invalid units and explicit missing readings invalidate
 * only the affected hour; other hours and the current incomplete hour are separate.
 */
export function parseFrequencyTails(body: FreqResp, before: number, hours = FREQ_RECOVERY_HOURS): ReturnType<typeof parseFrequency> {
  const series = toSeries(body.unix_seconds, body.data, 'unix_seconds/data');
  const first = before - hours * HOUR;
  const window = FREQ_WINDOW_MIN * 60_000;
  const tails = new Map<number, Map<number, number | null>>();
  for (let i = 0; i < series.ts.length; i++) {
    const t = series.ts[i];
    if (!Number.isSafeInteger(t) || t % 1000 !== 0 || t < first || t >= before) continue;
    const h = Math.floor(t / HOUR) * HOUR;
    if (t < h + HOUR - window) continue;
    const bucket = tails.get(h) ?? new Map<number, number | null>();
    tails.set(h, bucket);
    const v = series.values[i];
    bucket.set(t, bucket.has(t) && bucket.get(t) !== v ? null : v);
  }
  const out: ReturnType<typeof parseFrequency> = [];
  for (const [hour, tail] of [...tails].sort(([a], [b]) => a - b)) {
    if (tail.size < Math.ceil(window / 1000 * 0.8)) continue;
    const sorted = [...tail].sort(([a], [b]) => a - b);
    const data = sorted.map(([, v]) => v);
    if (data.some((v) => v == null || v < 40 || v > 60)) continue;
    const dev = data.map((v) => (v! - 50) * 1000);
    const mean = dev.reduce((a, b) => a + b, 0) / dev.length;
    const std = Math.sqrt(dev.reduce((a, b) => a + (b - mean) ** 2, 0) / dev.length);
    out.push({ hour, maxDevMHz: Math.max(...dev.map(Math.abs)), stdMHz: std, n: dev.length });
  }
  return out;
}

/** Preserve the normal request. A separate archive slot addresses a real,
 * bracketed hole outside the regular range without downloading all those seconds. */
async function frequencyRecoveryPlan(before: number, storedTimes?: CollectContext['storedTimes']): Promise<{hours: number; archive?: number}> {
  const ordinary = { hours: FREQ_RECOVERY_HOURS };
  if (!storedTimes) return ordinary;
  const since = before - (FREQ_ARCHIVE_HOURS + 1) * HOUR;
  try {
    const seen = await Promise.all([DE_FREQUENCY_DEVIATION, DE_FREQUENCY_VARIATION, DE_FREQUENCY_GRID]
      .map(async id => new Set((await storedTimes(id, since))
        .filter(t => Number.isSafeInteger(t) && t % HOUR === 0 && t >= since && t < before))));
    let hours = FREQ_RECOVERY_HOURS;
    for (let h = FREQ_MAX_RECOVERY_HOURS; h > FREQ_RECOVERY_HOURS; h--) {
      if (seen.some(s => !s.has(before - h * HOUR))) { hours = h; break; }
    }
    const bounds = seen.map(times => {
      const t = [...times];
      return [Math.min(...t), Math.max(...t)] as const;
    });
    for (let h = FREQ_MAX_RECOVERY_HOURS + 1; h <= FREQ_ARCHIVE_HOURS; h++) {
      const t = before - h * HOUR;
      if (seen.some((s, i) => !s.has(t) && bounds[i][0] < t && t < bounds[i][1])) return { hours, archive: t };
    }
    return { hours };
  } catch { /* A storage read must not stop the regular source request. */ }
  return ordinary;
}

const deFrequency = new WeakMap<HttpClient, { before: number; inFlight: Promise<ReturnType<typeof parseFrequency>> }>();
export function germanFrequency(http: HttpClient, before: number, storedTimes?: CollectContext['storedTimes']): Promise<ReturnType<typeof parseFrequency>> {
  const prior = deFrequency.get(http);
  if (prior?.before === before) return prior.inFlight;
  const replay = http.mode === 'replay';
  const inFlight = (async () => {
    const { hours, archive } = replay ? { hours: 1, archive: undefined } : await frequencyRecoveryPlan(before, storedTimes);
    const read = (start: number, end: number, fixture: string) => http.json<FreqResp>(
      `${BASE}/frequency?country=de&start=${enc(new Date(start))}&end=${enc(new Date(end))}`, { fixture });
    const tailOffset = FREQ_WINDOW_MIN * 60_000;
    const start = before - tailOffset - (hours - 1) * HOUR;
    const fixture = replay ? `energy-charts/frequency-${FREQ_WINDOW_MIN}m.json` : `energy-charts/frequency-${hours}tails.json`;
    const body = await read(start, before, fixture);
    if (replay) return parseFrequency(body, before, tailOffset);
    const recent = parseFrequencyTails(body, before, hours);
    if (archive === undefined || !recent.some(r => r.hour === before - HOUR)) return recent;
    try {
      const end = archive + HOUR;
      const saved = await read(end - tailOffset, end, 'energy-charts/frequency-archived-tail.json');
      return [...parseFrequencyTails(saved, end, 1), ...recent];
    } catch { return recent; } // A failed backfill cannot hide recent observations.
  })();
  deFrequency.set(http, { before, inFlight });
  return inFlight;
}


/** A full hourly mean requires one unambiguous reading at each quarter-hour. */
export function completeQuarterHours(series: Series, before: number, minMw = 0): { hour: number; mw: number }[] {
  // Never infer a coarser cadence from missing rows. Source timestamps mark
  // interval starts; a full hour requires :00, :15, :30 and :45.
  const step = 15 * 60_000;
  const samples = new Map<number, number | null>();
  for (let i = 0; i < series.ts.length; i++) {
    const ts = series.ts[i];
    if (!Number.isSafeInteger(ts) || ts % step !== 0) continue;
    const value = series.values[i];
    const valid = value !== null && value >= minMw && value <= 500_000 ? value : null;
    samples.set(ts, samples.has(ts) && samples.get(ts) !== valid ? null : valid);
  }
  const hours = [...new Set([...samples.keys()].map(ts => Math.floor(ts / HOUR) * HOUR))].sort((a, b) => a - b);
  const out: { hour: number; mw: number }[] = [];
  for (const hour of hours) {
    if (hour + HOUR > before) continue;
    let sum = 0;
    let n = 0;
    for (let ts = hour; ts < hour + HOUR; ts += step) {
      const value = samples.get(ts);
      if (value == null) break;
      sum += value;
      n++;
    }
    if (n === HOUR / step) out.push({ hour, mw: sum / n });
  }
  return out;
}

const RENEWABLES = ['Solar', 'Wind onshore', 'Wind offshore'];

/** /public_power -> per complete hour: mean MW of Solar + Wind onshore + Wind offshore. Hours with a missing part are dropped. */
export function parseRenewables(body: PowerResp, before: number): { hour: number; mw: number }[] {
  const types = expect(body.production_types, 'production_types');
  const perType: Map<number, number>[] = [];
  for (const name of RENEWABLES) {
    const t = types.find((x) => x.name === name);
    if (!t) throw new Error(`unerwartete Antwort: Reihe ${name} fehlt`);
    // Net generation from this provider can be signed; do not zero or reject
    // real small negatives. The common physical magnitude check still applies.
    perType.push(new Map(completeQuarterHours(toSeries(body.unix_seconds, t.data, name), before, -500_000)
      .map(row => [row.hour, row.mw])));
  }
  const out: { hour: number; mw: number }[] = [];
  for (const hour of perType[0].keys()) {
    if (!perType.every((m) => m.has(hour))) continue;
    const mw = perType.reduce((sum, m) => sum + m.get(hour)!, 0);
    out.push({ hour, mw });
  }
  return out.sort((a, b) => a.hour - b.hour);
}

const common = {
  scenarios: ['cyber'], domain: 'physical', evidenceClass: 'A' as const, manipulability: 'low' as const,
  independenceGroup: 'energy-charts', intervalMinutes: 60, license: 'CC BY 4.0 (Energy-Charts, Fraunhofer ISE)',
};

const collector: Collector = {
  id: 'energy-charts',
  title: 'Energy-Charts (Fraunhofer ISE)',
  sourceUrl: 'https://api.energy-charts.info/',
  intervalMinutes: 60,
  signals: [
    {
      ...common, id: DE_FREQUENCY_DEVIATION, name: "Netzfrequenz Kontinentaleuropa: größte Abweichung",
      plain: "Kontinentaleuropäisches Verbundnetz, Messreihe aus Deutschland. Größte Abweichung von 50 Hz in den letzten vier Minuten jeder Stunde; keine Messung über die ganze Stunde und kein Nachweis eines lokalen Stromausfalls.",
      direction: 'up', kind: 'gauge', weight: 0.5, unit: 'mHz', holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      thresholds: { absFloor: 5 },
    },
    {
      ...common, id: DE_FREQUENCY_VARIATION, name: "Netzfrequenz Kontinentaleuropa: Streuung",
      plain: "Kontinentaleuropäisches Verbundnetz, Messreihe aus Deutschland. Standardabweichung in den letzten vier Minuten jeder Stunde; keine Messung über die ganze Stunde und kein Nachweis eines lokalen Stromausfalls.",
      direction: 'up', kind: 'gauge', weight: 0.3, unit: 'mHz', holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      thresholds: { absFloor: 3 },
    },
    {
      ...common, id: 'cyber.physical.solar_wind_feedin_sudden_drop', name: 'Einspeisung Wind und Photovoltaik Deutschland',
      plain: 'Wie viel Strom Wind und Sonne gerade ins deutsche Netz liefern; ein plötzlicher Einbruch ohne Wetterursache wäre auffällig.',
      direction: 'down', kind: 'gauge', weight: 0.25, unit: 'MW', holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      thresholds: { relFloor: 0.1 },
    },
  ],
  async collect(ctx) {
    const observations: Observation[] = [];
    const before = floorHour(ctx.now).getTime();
    let failures = 0;
    try {
      const rows = await germanFrequency(ctx.http, before, ctx.storedTimes);
      for (const r of rows) {
        observations.push(obs(DE_FREQUENCY_DEVIATION, r.hour, r.maxDevMHz, { samples: r.n }));
        observations.push(obs(DE_FREQUENCY_VARIATION, r.hour, r.stdMHz, { samples: r.n }));
      }
    } catch (e) {
      failures++;
      ctx.log(`Frequenz übersprungen: ${(e as Error).message}`);
    }
    try {
      const body = !useEnergyChartsWindow(ctx.http, POWER_DE_FIXTURE)
        ? await ctx.http.json<PowerResp>(publicPowerUrl('de', before, POWER_WINDOW_H), { fixture: `energy-charts/public_power-${POWER_WINDOW_H}h.json` })
        : await germanPublicPower(ctx.http, before);
      // The cyber view retains its previous 6-hour window, the blackout view uses the full day.
      for (const r of parseRenewables(body, before)) {
        if (r.hour >= before - POWER_WINDOW_H * HOUR) observations.push(obs('cyber.physical.solar_wind_feedin_sudden_drop', r.hour, r.mw));
      }
    } catch (e) {
      failures++;
      ctx.log(`Einspeisung übersprungen: ${(e as Error).message}`);
    }
    if (failures === 2) throw new Error('Energy-Charts: beide Abfragen fehlgeschlagen');
    return { observations };
  },
};

export default collector;
