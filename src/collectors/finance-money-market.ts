// Geldmarkt- und Stablecoin-Stress für das Szenario Finanzkrise (Klasse A). Dünne Hülle um vorhandene Collectors:
//   nutzt die Abrufe oder Parser von nyfed-markets, ecb-data und defillama und meldet die Werte unter finance.*-IDs.
// Quellen: NY Fed Markets API (SOFR, Lizenz: NY Fed Terms of Use), EZB Data Portal (€STR, Quelle: EZB), DefiLlama (Stablecoin-Preise, Quellenangabe DefiLlama). Kein Key.
// Gemessen: SOFR-Streuung (99. Perzentil minus Satz, Basispunkte) und SOFR-Volumen; €STR-Streuung (75. minus 25. Perzentil) und €STR-Handelsanteil der fünf aktivsten Banken (VL, Prozent);
//   größte Abweichung von USDT, USDC und DAI vom Dollar (Prozent).
// Harmlose Ursachen: Monats-/Quartalsende, Steuertermine, Treasury-Abwicklung (SOFR); Mindestreserve-Perioden und EZB-Zinsentscheide (€STR);
//   dünne Börsenpreise einzelner Coins (Stablecoins).
// Nicht übernommen: Standing Repo Facility (Fixture nyfed/srf-search.json fehlt noch).
// VERIFIED: ja (17.11.2026, Replay mit echten Antworten: SOFR-Streuung 7 bp, SOFR-Volumen 3092 Mrd. USD am 13.11., Stablecoin 0,081 %)

import type { Collector, Observation } from '../core/types.ts';
import { daysAgo, floorDay } from './_helpers.ts';
import { obs } from './_helpers.ts';
import { parseSofr } from './nyfed-markets.ts';
import { collectEstr } from './ecb-data.ts';
import { COINS, parseChart, currentPegObservation } from './defillama.ts';

const ID = {
  sofrTail: 'finance.money_market.sofr_tail',
  sofrVolume: 'finance.money_market.sofr_volume',
  estrSpread: 'finance.money_market.estr_spread',
  estrVolume: 'finance.money_market.estr_volume',
  depeg: 'finance.crypto.stablecoin_depeg',
};
const RENAME: Record<string, string> = {
  'cyber.finance.sofr_tail': ID.sofrTail,
  'cyber.finance.sofr_volume': ID.sofrVolume,
  'cyber.finance.estr_percentile_spread': ID.estrSpread,
  'cyber.finance.estr_volume': ID.estrVolume,
};

/** Benennt Beobachtungen der Quell-Collectors auf finance.*-IDs um; unbekannte IDs entfallen. */
export function rename(list: Observation[]): Observation[] {
  const out: Observation[] = [];
  for (const o of list) {
    const id = RENAME[o.signalId];
    if (id) out.push({ ...o, signalId: id });
  }
  return out;
}

const common = {
  scenarios: ['finance'], evidenceClass: 'A' as const, manipulability: 'low' as const, kind: 'gauge' as const, holdHours: 72,
};
const nyfed = { ...common, domain: 'money_market', independenceGroup: 'nyfed-markets', collector: 'finance-money-market', intervalMinutes: 1440,
  sourceName: 'NY Fed Markets API', sourceUrl: 'https://markets.newyorkfed.org/static/docs/markets-api.html', license: 'NY Fed Terms of Use (frei mit Quelle)' };
const ecb = { ...common, domain: 'money_market', independenceGroup: 'ecb-data', collector: 'finance-money-market', intervalMinutes: 1440,
  sourceName: 'EZB Data Portal SDMX API', sourceUrl: 'https://data.ecb.europa.eu/help/api/data', license: 'EZB-Datenpolitik, Quellenangabe' };

const collector: Collector = {
  id: 'finance-money-market',
  title: 'Geldmarkt-Stress (SOFR, €STR) und Stablecoin-Peg für Finanzkrise',
  sourceUrl: 'https://markets.newyorkfed.org/static/docs/markets-api.html',
  intervalMinutes: 720,
  signals: [
    {
      ...nyfed, id: ID.sofrTail, name: "SOFR: Spreizung 99. Perzentil minus Median", direction: 'up', weight: 0.85, unit: 'Basispunkte',
      plain: "Differenz zwischen volumengewichtetem 99. Perzentil und Median der Zinssätze für Übernacht-Repos mit US-Staatsanleihen als Sicherheit. Kein Durchschnitt und kein Höchstzins; für sich genommen keine Frühwarnung.",
      baseline: { method: 'rolling', windowDays: 90, minPoints: 30 }, thresholds: { absFloor: 1 },
      banalCauses: ['Monatsende/Quartalsende', 'Steuertermine', 'Treasury-Auktionen und -Abwicklung'],
    },
    {
      ...nyfed, id: ID.sofrVolume, name: 'SOFR: Handelsvolumen', direction: 'both', weight: 0.3, unit: 'Mrd. USD',
      plain: 'Wie viel Geld im US-Repo-Markt über Nacht umgeschlagen wird; starke Abweichungen deuten auf Störungen.',
      baseline: { method: 'rolling', windowDays: 90, minPoints: 30 }, banalCauses: ['Monatsende/Quartalsende', 'Treasury-Abwicklung'],
    },
    {
      ...ecb, id: ID.estrSpread, name: '€STR: Streuung der Zinssätze', direction: 'up', weight: 0.8, unit: 'Basispunkte',
      plain: 'Wie weit die Euro-Tagesgeldsätze auseinanderlaufen.',
      baseline: { method: 'rolling', windowDays: 90, minPoints: 30 }, thresholds: { absFloor: 0.5 },
      banalCauses: ['Reserveperioden-Ende', 'Quartalsende', 'EZB-Zinsentscheide'],
    },
    {
      ...ecb, id: ID.estrVolume, name: '€STR: Handelsanteil der fünf aktivsten Banken', direction: 'both', weight: 0.35, unit: '%',
      plain: 'Welcher Anteil am gesamten Euro-Tagesgeldhandel auf die fünf aktivsten Banken entfällt.',
      baseline: { method: 'rolling', windowDays: 90, minPoints: 30 }, banalCauses: ['Reserveperioden-Ende', 'Jahresende'],
    },
    {
      ...common, id: ID.depeg, domain: 'crypto', independenceGroup: 'defillama', collector: 'finance-money-market',
      name: 'Stablecoin-Abweichungen', direction: 'up', weight: 0.6, unit: '%', intervalMinutes: 15, holdHours: 24,
      plain: 'Wie weit die größten Stablecoins (USDT, USDC, DAI) vom 1-Dollar-Preis abweichen; Entkopplung ist ein Panikzeichen.',
      baseline: { method: 'rolling', windowDays: 30, minPoints: 30 }, thresholds: { absFloor: 0.05 },
      sourceName: 'DefiLlama API', sourceUrl: 'https://defillama.com/docs/api', license: 'frei, Quellenangabe DefiLlama',
      banalCauses: ['Kurzzeitige Börsen-Illiquidität', 'Fehler eines Preisfeeds'],
    },
  ],
  async collect(ctx) {
    const observations: Observation[] = [];
    const unavailable: string[] = [];
    // SOFR (Fixture wie nyfed-markets)
    try {
      const sofr = await ctx.http.json<Parameters<typeof parseSofr>[0]>('https://markets.newyorkfed.org/api/rates/secured/sofr/last/60.json', { fixture: 'nyfed/sofr-last60.json' });
      const values = rename(parseSofr(sofr));
      if (!values.length) throw new Error('keine SOFR-Werte');
      observations.push(...values);
    } catch (e) {
      unavailable.push('SOFR');
      ctx.log(`SOFR übersprungen: ${(e as Error).message}`);
    }
    const estr = await collectEstr(ctx);
    observations.push(...rename(estr.observations));
    unavailable.push(...estr.unavailable.map((series) => `€STR ${series}`));
    // Stablecoin-Peg (Fixtures wie defillama)
    const ids = COINS.join(',');
    try {
      const start = Math.floor(floorDay(daysAgo(ctx.now, 60)).getTime() / 1000);
      const chart = await ctx.http.json<Parameters<typeof parseChart>[0]>(`https://coins.llama.fi/chart/${ids}?start=${start}&span=60&period=1d`, { fixture: 'defillama/peg-chart.json' });
      const today = ctx.now.toISOString().slice(0, 10);
      for (const [day, v] of parseChart(chart)) if (day < today) observations.push(obs(ID.depeg, `${day}T00:00:00Z`, v));
    } catch (e) {
      ctx.log(`Peg-Historie übersprungen: ${(e as Error).message}`);
    }
    try {
      const current = currentPegObservation(ID.depeg, await ctx.http.json<Parameters<typeof currentPegObservation>[1]>(
        `https://coins.llama.fi/prices/current/${ids}`, { fixture: 'defillama/peg-current.json' }), ctx.now);
      if (current) {
        observations.push(current);
        ctx.log(`Peg aktuell: drei datierte Preise, Zeitraster ${current.ts}`);
      } else {
        ctx.log('Peg aktuell ausgelassen: Preis oder Zeitstempel im Dreierkorb ungültig');
      }
    } catch (e) {
      ctx.log(`Peg aktuell übersprungen: ${(e as Error).message}`);
    }
    if (!observations.length) throw new Error(`Keine Geldmarkt- oder Stablecoin-Messung: ${unavailable.join(', ')}`);
    return {
      observations,
      ...(unavailable.length ? { partial: { reason: `Geldmarkt unvollständig: ${unavailable.join(', ')}`, retryAfterMinutes: 120 } } : {}),
    };
  },
};

export default collector;
