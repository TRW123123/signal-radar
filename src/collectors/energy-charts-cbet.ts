// Grenzüberschreitende physische Stromflüsse Deutschland (Netto-Saldo in GW, Evidenzklasse A).
// Quelle: Energy-Charts (Fraunhofer ISE), https://api.energy-charts.info/ , kein Key.
// Endpunkt: https://api.energy-charts.info/cbet?country=de
// Lizenz: CC BY 4.0 (Fraunhofer ISE / Energy-Charts).
// Antwort: { unix_seconds: number[], countries: [{ name: string, data: (number|null)[] }] }.
// Positiv = Netto-Export, negativ = Netto-Import; Richtungswechsel allein belegen keine Netzstörung.
// VERIFIED: ja (11.12.2026 live gegen api.energy-charts.info/cbet?country=de geprüft)

import type { Collector, Observation } from '../core/types.ts';
import { floorHour, obs } from './_helpers.ts';

export const CBET_URL = 'https://api.energy-charts.info/cbet?country=de';
export const S_CBET_DE = 'blackout.grid.cross_border_net_de_v2';

export interface CbetResp {
  unix_seconds?: unknown;
  countries?: { name?: unknown; data?: unknown }[];
}

// The previous series included the published aggregate as another country. Its historical
// values are not comparable and remain in the legacy archive under the previous ID.
const EXPECTED_NEIGHBORS = new Set([
  'austria', 'belgium', 'czech republic', 'denmark', 'france', 'luxembourg',
  'netherlands', 'norway', 'poland', 'sweden', 'switzerland',
]);
const STEP_SECONDS = 900;
const HOUR_MS = 3600_000;
const finiteNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Prefer the unique official sum; reconstruct only from every known, unique bilateral row. */
export function parseCbetHourly(body: CbetResp, before: number): { ts: number; gw: number; source: string }[] {
  const secs = Array.isArray(body?.unix_seconds) ? body.unix_seconds : null;
  const countries = Array.isArray(body?.countries) ? body.countries : null;
  if (!secs || !countries || !countries.length) throw new Error('unerwartete Antwort: unix_seconds/countries fehlt');

  const aggregateRows: unknown[] = [];
  const neighbors = new Map<string, unknown>();
  let cleanRoster = true;
  for (const row of countries) {
    const name = typeof row?.name === 'string' ? row.name.trim().toLowerCase() : '';
    if (name === 'sum') aggregateRows.push(row.data);
    else if (!EXPECTED_NEIGHBORS.has(name) || neighbors.has(name)) cleanRoster = false;
    else neighbors.set(name, row.data);
  }
  const aggregate = aggregateRows.length === 1 && Array.isArray(aggregateRows[0]) ? aggregateRows[0] : null;
  const completeRoster = cleanRoster && neighbors.size === EXPECTED_NEIGHBORS.size;
  const seen = new Set<number>();
  const duplicated = new Set<number>();
  const quarters = new Map<number, { gw: number; fromAggregate: boolean }>();
  for (let i = 0; i < secs.length; i++) {
    const ts = secs[i];
    if (!finiteNumber(ts) || !Number.isSafeInteger(ts) || ts % STEP_SECONDS !== 0 || ts * 1000 >= before) continue;
    if (seen.has(ts)) { duplicated.add(ts); continue; }
    seen.add(ts);
    const total = aggregate?.[i];
    if (finiteNumber(total)) { quarters.set(ts, { gw: total, fromAggregate: true }); continue; }
    if (!completeRoster) continue;
    const values = [...neighbors.values()].map(row => Array.isArray(row) ? row[i] : null);
    if (!values.every(finiteNumber)) continue;
    const gw = values.reduce((x, y) => x + y, 0);
    if (Number.isFinite(gw)) quarters.set(ts, { gw, fromAggregate: false });
  }
  for (const ts of duplicated) quarters.delete(ts);

  const hours = new Map<number, { gw: number; fromAggregate: boolean }[]>();
  for (const [ts, point] of quarters) {
    const h = Math.floor(ts * 1000 / HOUR_MS) * HOUR_MS;
    if (h + HOUR_MS > before) continue;
    const points = hours.get(h) ?? [];
    points.push(point);
    hours.set(h, points);
  }
  return [...hours.entries()].filter(([, points]) => points.length === 4).sort((a, b) => a[0] - b[0])
    .map(([ts, points]) => ({
      ts, gw: Number((points.reduce((sum, p) => sum + p.gw, 0) / 4).toFixed(3)),
      source: points.every(p => p.fromAggregate) ? 'published_sum' :
        points.some(p => p.fromAggregate) ? 'mixed' : 'complete_border_sum',
    }));
}

const collector: Collector = {
  id: 'energy-charts-cbet',
  title: 'Grenzüberschreitende Stromflüsse DE (Energy-Charts)',
  sourceUrl: 'https://api.energy-charts.info/',
  intervalMinutes: 60,
  signals: [
    {
      id: S_CBET_DE,
      scenarios: ['blackout'],
      domain: 'grid',
      name: 'Strom-Grenzflüsse Deutschland (Netto)',
      plain: 'Wie viel Strom Deutschland netto über alle Nachbargrenzen exportiert (+) oder importiert (−); Handel und Wetter beeinflussen den Saldo; ein Ausschlag allein belegt keine Netzstörung.',
      evidenceClass: 'A',
      direction: 'both',
      kind: 'gauge',
      weight: 0.25,
      manipulability: 'low',
      independenceGroup: 'energy-charts',
      unit: 'GW',
      intervalMinutes: 60,
      holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      thresholds: { absFloor: 2.5 },
      license: 'CC BY 4.0 (Energy-Charts, Fraunhofer ISE)',
      sourceName: 'Energy-Charts (Fraunhofer ISE)',
      sourceUrl: 'https://api.energy-charts.info/',
    },
  ],
  async collect(ctx) {
    const before = floorHour(ctx.now).getTime();
    const body = await ctx.http.json<CbetResp>(CBET_URL, { fixture: 'energy-charts/cbet-de.json' });
    const hourly = parseCbetHourly(body, before);
    const observations: Observation[] = hourly.map((p) => obs(S_CBET_DE, p.ts, p.gw, { method: p.source, quarterHours: 4 }));
    return { observations };
  },
};

export default collector;
