// Stablecoin-Peg: Abweichung von USDT, USDC und DAI vom Dollar (Vertrauensverlust im Krypto-Zahlungsverkehr).
// Source: DefiLlama Preis-API (coins.llama.fi), kein Key. Doku: https://defillama.com/docs/api
// Lizenz: frei nutzbar, Quellenangabe DefiLlama.
// Gemessen: größte Einzelabweichung der drei Coins von 1,00 USD in Prozent (aktueller Preis plus Tages-Historie).
// Harmlose Ursachen: kurzzeitige Börsen-Illiquidität, Datenfehler eines Preisfeeds, Emittenten-Meldungen ohne Systembezug.
// Nicht gebaut: Gesamtumlauf (stablecoincharts/all ist mehrere hundert KB), DeFi-TVL (historicalChainTvl komplette Historie, groß),
// Börsenbestände (kein API-Pfad belegt).
// Historie = Preis je Coin zu Tagesbeginn (00:00 UTC); Tage, an denen ein Coin fehlt (hier 4 von 60), werden ausgelassen.
// VERIFIED: ja (17.11.2026, echte Antworten; 56 Tageswerte 0,03-0,08 %, aktueller Wert 0,081 % (USDT 0,99919), plausibel)

import type { Collector, Observation } from '../core/types.ts';
import { daysAgo, expect, floorDay, num, obs } from './_helpers.ts';

export const COINS = ['coingecko:tether', 'coingecko:usd-coin', 'coingecko:dai'];
const SIGNAL = 'cyber.finance.stablecoin_peg_deviation';

interface PriceResp { coins?: Record<string, { price?: unknown; timestamp?: unknown }> }
interface ChartResp { coins?: Record<string, { prices?: { timestamp?: unknown; price?: unknown }[] }> }

/** Current worst deviation: require a real Unix-second timestamp for every input price. */
export function parseCurrent(body: PriceResp, now: Date): { value: number; ts: number; worst: string } | null {
  const coins = expect(body.coins, 'coins');
  const end = now.getTime();
  if (!Number.isFinite(end)) return null;
  let value = -1, worst = '', ts = Infinity;
  for (const id of COINS) {
    const p = num(coins[id]?.price);
    const t = coins[id]?.timestamp;
    if (p === null || p <= 0 || typeof t !== 'number' || !Number.isSafeInteger(t) || t <= 0 || t > end / 1000) return null;
    const dev = Math.abs(p - 1) * 100;
    if (dev > value) { value = dev; worst = id; }
    ts = Math.min(ts, t);
  }
  return { value: Math.round(value * 10000) / 10000, ts, worst };
}

/** The existing 15-minute grid uses the oldest actual price timestamp, never collection time. */
export function currentPegObservation(signalId: string, body: PriceResp, now: Date): Observation | null {
  const current = parseCurrent(body, now);
  if (!current) return null;
  const ts = Math.floor(current.ts / 900) * 900_000;
  return obs(signalId, ts, current.value, { worst: current.worst });
}

/** Daily worst deviation (percent) per UTC day, only days where all coins have a price. */
export function parseChart(body: ChartResp, ids = COINS): Map<string, number> {
  const coins = expect(body.coins, 'coins');
  const perDay = new Map<string, Map<string, number>>();
  for (const id of ids) {
    for (const pt of coins[id]?.prices ?? []) {
      const t = num(pt.timestamp), p = num(pt.price);
      if (t === null || p === null || p <= 0) continue;
      const day = new Date(t * 1000).toISOString().slice(0, 10);
      if (!perDay.has(day)) perDay.set(day, new Map());
      perDay.get(day)!.set(id, Math.abs(p - 1) * 100);
    }
  }
  const out = new Map<string, number>();
  for (const [day, m] of perDay) {
    if (ids.every((i) => m.has(i))) out.set(day, Math.round(Math.max(...m.values()) * 10000) / 10000);
  }
  return out;
}

const collector: Collector = {
  id: 'defillama',
  title: 'DefiLlama (Stablecoin-Peg)',
  sourceUrl: 'https://defillama.com/docs/api',
  intervalMinutes: 15,
  signals: [{
    id: SIGNAL, scenarios: ['cyber'], domain: 'finance', collector: 'defillama',
    name: 'Stablecoin-Abweichung vom Dollar-Peg',
    plain: 'Wie weit die größten Stablecoins (USDT, USDC, DAI) vom Kurs von einem Dollar abweichen; wächst, wenn Vertrauen oder Zugang zu Krypto-Zahlungswegen gestört sind.',
    evidenceClass: 'A', direction: 'up', kind: 'gauge', weight: 0.5, manipulability: 'medium', independenceGroup: 'defillama',
    unit: '%', intervalMinutes: 15, holdHours: 24, license: 'frei, Quellenangabe DefiLlama',
    baseline: { method: 'rolling', windowDays: 30, minPoints: 30 }, thresholds: { absFloor: 0.05 },
  }],
  async collect(ctx) {
    const observations: Observation[] = [];
    const ids = COINS.join(',');
    const start = Math.floor(floorDay(daysAgo(ctx.now, 60)).getTime() / 1000);
    try {
      const chart = await ctx.http.json<ChartResp>(`https://coins.llama.fi/chart/${ids}?start=${start}&span=60&period=1d`, { fixture: 'defillama/peg-chart.json' });
      const today = ctx.now.toISOString().slice(0, 10);
      for (const [day, v] of parseChart(chart)) if (day < today) observations.push(obs(SIGNAL, `${day}T00:00:00Z`, v));
    } catch (e) {
      ctx.log(`Peg-Historie übersprungen: ${(e as Error).message}`);
    }
    const current = currentPegObservation(SIGNAL, await ctx.http.json<PriceResp>(`https://coins.llama.fi/prices/current/${ids}`, { fixture: 'defillama/peg-current.json' }), ctx.now);
    if (current) {
      observations.push(current);
      ctx.log(`Peg aktuell: drei datierte Preise, Zeitraster ${current.ts}`);
    } else {
      ctx.log('Peg aktuell ausgelassen: Preis oder Zeitstempel im Dreierkorb ungültig');
    }
    return { observations };
  },
};

export default collector;
