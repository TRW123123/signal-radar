// Euro short-term rate (EUR STR / €STR) from the ECB Data Portal: money-market stress in the euro area.
// Source: ECB Data Portal SDMX API, flow EST, no key. Doku: https://data.ecb.europa.eu/help/api/data
// Lizenz: ECB Reuse Policy (Quellenangabe: "Quelle: EZB").
// Gemessen: Streuung der Zinssätze (75. minus 25. Perzentil, Basispunkte) und Anteil der fünf aktivsten Banken am €STR-Handelsvolumen (VL, Prozent), je TARGET-Tag.
// Harmlose Ursachen: Mindestreserve-Perioden, EZB-Zinsentscheide, Monats-/Quartals-/Jahresende (Volumen und Streuung springen).
// Nicht gebaut: TARGET-Zahlungsstatistik (Flow TGT; Tagesreihe nicht belegt), Banknotenumlauf (wöchentlich, saisonal).
// Abruf: eine Serie je Request (Sammelabfrage mit '+' lief in den Timeout), je lastNObservations=90, format=csvdata, detail=dataonly (ca. 5 kB).
// VERIFIED: ja (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel)

import type { CollectContext, Collector, Observation } from '../core/types.ts';
import { num, obs, parseCsv } from './_helpers.ts';

// ECB SDMX: VL = share of volume of the five largest active banks (%); TT = total volume (EUR million).
// Keep the original public signal ID for continuity; stored VL observations are already percentages.
const SERIES = ['VL', 'R25', 'R75'] as const;

/** series code (last key segment, e.g. VL) -> date (YYYY-MM-DD) -> value */
export function parseEstCsv(text: string): Map<string, Map<string, number>> {
  const rows = parseCsv(text);
  const out = new Map<string, Map<string, number>>();
  if (rows.length === 0) return out;
  const head = rows[0];
  const iKey = head.indexOf('KEY');
  const iTime = head.indexOf('TIME_PERIOD');
  const iVal = head.indexOf('OBS_VALUE');
  if (iKey < 0 || iTime < 0 || iVal < 0) throw new Error('unerwartete Antwort: Spalten KEY/TIME_PERIOD/OBS_VALUE fehlen');
  for (const r of rows.slice(1)) {
    const code = (r[iKey] ?? '').split('.').pop() ?? '';
    const t = r[iTime] ?? '';
    const v = num(r[iVal]);
    if (!code || !/^\d{4}-\d{2}-\d{2}$/.test(t) || v === null) continue;
    if (!out.has(code)) out.set(code, new Map());
    out.get(code)!.set(t, v);
  }
  return out;
}

/** Spread requires both percentiles on the same day. VL is independent. */
export function buildObservations(series: Map<string, Map<string, number>>): Observation[] {
  const r25 = series.get('R25');
  const r75 = series.get('R75');
  const vl = series.get('VL');
  const out: Observation[] = [];
  for (const [day, hi] of r75 ?? []) {
    const lo = r25?.get(day);
    if (lo !== undefined) out.push(obs('cyber.finance.estr_percentile_spread', `${day}T00:00:00Z`, Math.round((hi - lo) * 10000) / 100));
  }
  for (const [day, v] of vl ?? []) out.push(obs('cyber.finance.estr_volume', `${day}T00:00:00Z`, v));
  return out;
}

/** Separate requests keep a failed series from blocking the other measures. */
export async function collectEstr(ctx: CollectContext): Promise<{ observations: Observation[]; unavailable: string[] }> {
  const merged = new Map<string, Map<string, number>>();
  const unavailable: string[] = [];
  for (const code of SERIES) {
    try {
      const url = `https://data-api.ecb.europa.eu/service/data/EST/B.EU000A2X2A25.${code}?lastNObservations=90&detail=dataonly&format=csvdata`;
      const text = await ctx.http.text(url, { fixture: `ecb/est-${code.toLowerCase()}.csv` });
      const series = parseEstCsv(text).get(code);
      if (!series?.size) throw new Error('keine Werte für die angefragte Reihe');
      merged.set(code, series);
    } catch (e) {
      unavailable.push(code);
      ctx.log(`€STR ${code} übersprungen: ${(e as Error).message}`);
    }
  }
  const observations = buildObservations(merged);
  if (merged.has('R25') && merged.has('R75') &&
      !observations.some((o) => o.signalId === 'cyber.finance.estr_percentile_spread')) {
    unavailable.push('R25/R75 ohne gemeinsame Tage');
  }
  return { observations, unavailable };
}

const common = {
  scenarios: ['cyber'], domain: 'finance', evidenceClass: 'A' as const, manipulability: 'low' as const,
  independenceGroup: 'ecb-data', collector: 'ecb-data', intervalMinutes: 1440, license: 'ECB Reuse Policy (Quelle: EZB)',
};

const collector: Collector = {
  id: 'ecb-data',
  title: 'EZB Data Portal (€STR)',
  sourceUrl: 'https://data.ecb.europa.eu/help/api/overview',
  intervalMinutes: 720,
  signals: [
    {
      ...common, id: 'cyber.finance.estr_percentile_spread', name: '€STR: Streuung der Zinssätze',
      plain: 'Wie weit die Zinssätze im Euro-Interbankenhandel auseinanderlaufen; wächst bei Geldmarktstress.',
      direction: 'up', kind: 'gauge', unit: 'Basispunkte', holdHours: 72,
      baseline: { method: 'rolling', windowDays: 60, minPoints: 20 },
      thresholds: { absFloor: 0.5 },
    },
    {
      ...common, id: 'cyber.finance.estr_volume', name: '€STR: Handelsanteil der fünf aktivsten Banken',
      plain: 'Welcher Anteil am gesamten Euro-Tagesgeldhandel auf die fünf aktivsten Banken entfällt.',
      direction: 'both', kind: 'gauge', unit: '%', holdHours: 72, weight: 0.35,
      baseline: { method: 'rolling', windowDays: 60, minPoints: 20 },
    },
  ].map((s) => ({ weight: 0.5, ...s })),
  async collect(ctx) {
    const { observations, unavailable } = await collectEstr(ctx);
    if (!observations.length) throw new Error(`Keine €STR-Messung: ${unavailable.join(', ')}`);
    return {
      observations,
      ...(unavailable.length ? { partial: { reason: `€STR unvollständig: ${unavailable.join(', ')}`, retryAfterMinutes: 120 } } : {}),
    };
  },
};

export default collector;
