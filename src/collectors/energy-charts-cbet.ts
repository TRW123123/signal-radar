// Grenzüberschreitende physische Stromflüsse Deutschland (Netto-Saldo in GW, Evidenzklasse A).
// Quelle: Energy-Charts (Fraunhofer ISE), https://api.energy-charts.info/ , kein Key.
// Endpunkt: https://api.energy-charts.info/cbet?country=de
// Lizenz: CC BY 4.0 (Fraunhofer ISE / Energy-Charts).
// Antwort: { unix_seconds: number[], countries: [{ name: string, data: (number|null)[] }] }.
// Positiv = Netto-Export, negativ = Netto-Import; abrupte Ausschläge zeigen europäischen Netzstress.
// VERIFIED: ja (11.12.2026 live gegen api.energy-charts.info/cbet?country=de geprüft)

import type { Collector, Observation } from '../core/types.ts';
import { floorHour, num, obs } from './_helpers.ts';

export const CBET_URL = 'https://api.energy-charts.info/cbet?country=de';
export const S_CBET_DE = 'blackout.grid.cross_border_net_de';

export interface CbetResp {
  unix_seconds?: unknown;
  countries?: { name?: unknown; data?: unknown }[];
}

/** Summiert alle Länderflüsse je Viertelstunde und mittelt auf vollständige Stunden vor `before` (ms). */
export function parseCbetHourly(body: CbetResp, before: number): { ts: number; gw: number }[] {
  const secs = Array.isArray(body?.unix_seconds) ? body.unix_seconds : null;
  const countries = Array.isArray(body?.countries) ? body.countries : null;
  if (!secs || !countries || !countries.length) throw new Error('unerwartete Antwort: unix_seconds/countries fehlt');

  const buckets = new Map<number, number[]>();
  for (let i = 0; i < secs.length; i++) {
    const s = num(secs[i]);
    if (s === null) continue;
    const ms = s * 1000;
    if (ms >= before) continue;
    let sum = 0;
    let valid = 0;
    for (const c of countries) {
      if (!Array.isArray(c?.data)) continue;
      const v = num(c.data[i]);
      if (v !== null) { sum += v; valid++; }
    }
    if (valid < 2) continue;
    const hourMs = Math.floor(ms / 3600_000) * 3600_000;
    const arr = buckets.get(hourMs) ?? [];
    arr.push(sum);
    buckets.set(hourMs, arr);
  }

  return [...buckets.entries()]
    .filter(([, vals]) => vals.length >= 2)
    .sort((a, b) => a[0] - b[0])
    .map(([ts, vals]) => ({
      ts,
      gw: Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3)),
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
      plain: 'Wie viel Strom Deutschland netto über alle Nachbargrenzen exportiert (+) oder importiert (−); extreme Ausschläge deuten auf europäischen Netzstress hin.',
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
    const observations: Observation[] = hourly.map((p) => obs(S_CBET_DE, p.ts, p.gw));
    return { observations };
  },
};

export default collector;
