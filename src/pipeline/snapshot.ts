import { MIN_STATIONS, PER_BLOCK, START_INDEXES } from '../collectors/bfs-odl.ts';
// Turns stored series into the snapshot the frontend reads. Pure function of (catalog, store, now).

import type { Catalog } from '../core/catalog.ts';
import type { ContextItem, Observation, ScenarioView, SignalDef, SignalView, Snapshot , MapLayer } from '../core/types.ts';
import { attributionsForSignals } from '../core/attribution.ts';
import type { Store } from '../core/store.ts';
import { scoreScenario } from '../engine/score.ts';

/** Turns a cumulative counter into "increase per hour". Counter resets (negative steps) are dropped. */
export function applyTransform(def: SignalDef, series: Observation[]): Observation[] {
  if (def.transform !== 'rate') return series;
  const sorted = [...series].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
  const out: Observation[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const hours = (Date.parse(sorted[i].ts) - Date.parse(sorted[i - 1].ts)) / 3600_000;
    const delta = sorted[i].value - sorted[i - 1].value;
    // gaps longer than a day would average an incident away; skip them
    if (hours > 0 && hours <= 24 && delta >= 0) out.push({ signalId: def.id, ts: sorted[i].ts, value: delta / hours });
  }
  return out;
}

export interface SnapshotOptions {
  now: Date;
  sensitivity: 'normal' | 'high';
  mode: Snapshot['mode'];
  note?: string;
  /** days of score history to recompute for the timeline (0 = only now) */
  historyDays?: number;
  /** step of the recomputed history in hours */
  historyStepHours?: number;
}

export async function buildSnapshot(catalog: Catalog, store: Store, opts: SnapshotOptions): Promise<Snapshot> {
  const series = new Map<string, Observation[]>();
  for (const s of catalog.signals) {
    if (s.status === 'active') series.set(s.id, applyTransform(s, await store.read(s.id)));
  }
  const context = (await store.getJson<ContextItem[]>('context')) ?? [];
  const now = opts.now.getTime();
  const scenarios: ScenarioView[] = [];
  for (const scenario of catalog.scenarios) {
    const base = { sensitivity: opts.sensitivity, scenario, signals: catalog.signals, series, rules: catalog.rules };
    const view = scoreScenario({ ...base, now, context });
    // Recompute the score at past points in time from the same raw data: the timeline is reproducible, not stored opinion.
    const history: ScenarioView['history'] = [];
    const point = (t: number, h: Omit<ScenarioView, 'history'>) => ({
      t: new Date(t).toISOString(), score: h.score, level: h.level, attention: h.attention, activeDomains: h.activeDomains,
      d: Object.fromEntries(h.domains.map((x) => [x.id, x.score])),
      coveredDomains: h.domains.filter((d) => d.signals.some((s) => s.fresh && s.baseline)).map((d) => d.id),
      u: Object.fromEntries(h.domains.map((x) => [x.id, x.unrest])),
    });
    const days = opts.historyDays ?? 14;
    const step = (opts.historyStepHours ?? 3) * 3600_000;
    for (let t = now - days * 86400_000; t < now; t += step) {
      const h = scoreScenario({ ...base, now: t });
      // Keep the time slot even if coverage is zero: a hole is not a quiet result.
      history.push(point(t, h));
    }
    history.push(point(now, view));
    scenarios.push({ ...view, history });
  }
  // Required source notices for every signal that shows data in this snapshot (planned signals without data need none).
  const shown: SignalView[] = scenarios.flatMap((sc) => [...sc.domains.flatMap((d) => d.signals), ...sc.anomalies, ...sc.attentionSignals]);
  // Attach only controlled status for this specific unscored source, matched by observation key.
  const flaggedEurostat = new Set(["finance.real_economy.milk_deliveries_de", "finance.real_economy.milk_deliveries_fr", "finance.real_economy.milk_deliveries_ie"].concat(['finance.real_economy.eu27_house_price_index','finance.real_economy.eu27_job_vacancy_rate','finance.real_economy.ea21_household_gross_saving_rate','finance.real_economy.eu27_bankruptcy_declarations','finance.real_economy.eu27_municipal_waste_generated','finance.real_economy.eu27_domestic_producer_prices','finance.real_economy.eu27_business_services_volume','finance.real_economy.eu27_accommodation_nights','finance.real_economy.construction_volume_de','finance.real_economy.construction_volume_fr']));
  for (const v of shown) {
    if (v.id === 'nuclear.radiation.bfs_stations_above_normal') v.unit = 'Stationen';
    if (v.ts && v.value !== null && (v.id === 'nuclear.radiation.bfs_median_dose_rate' || v.id === 'nuclear.radiation.bfs_stations_above_normal')) {
      const o = series.get(v.id)?.findLast(o => o.ts === v.ts);
      const n = o?.meta?.stations;
      const target = PER_BLOCK * START_INDEXES.length;
      if (typeof n === 'number' && Number.isInteger(n) && n >= MIN_STATIONS && n <= target &&
          (!v.id.endsWith('above_normal') || (Number.isInteger(v.value) && v.value >= 0 && v.value <= n))) {
        v.bfsSample = { measured:n, target };
      }
    }
    if ((v.id === 'blackout.weather.arctic_daily_ice_extent_nsidc' || v.id === 'war.markets.food_prices') && v.ts) {
      const metadata = series.get(v.id)?.findLast(o => o.ts === v.ts)?.meta;
      const d = metadata?.dataAccessDate;
      const y = metadata?.sourceUpdateYear;
      if (v.id === 'war.markets.food_prices' && typeof y === 'number' && Number.isInteger(y) && y >= 2000 && y <= opts.now.getUTCFullYear()) v.sourceUpdateYear = y;
      if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) v.dataAccessDate = d;
    }
    if ((!flaggedEurostat.has(v.id) && v.id !== 'finance.money_market.ea_m3_annual_growth_ecb' && v.id !== 'finance.credit.ea_house_purchase_loan_rate_ecb' && v.id !== 'finance.markets.jp_neer_bis') || v.ts === null) continue;
    const flag = series.get(v.id)?.findLast(o => o.ts === v.ts)?.meta?.status;
    if (typeof flag === 'string' && ((v.id === 'finance.money_market.ea_m3_annual_growth_ecb' || v.id === 'finance.credit.ea_house_purchase_loan_rate_ecb' || v.id === 'finance.markets.jp_neer_bis') ? ['A','E','P'].includes(flag) : /^[a-z](?:\s*[a-z]){0,7}$/.test(flag))) v.observationFlag = flag;
  }
  // map layers older than three days are dropped: a stale layer would show yesterday's world as today's
  const storedLayers = Object.values((await store.getJson<Record<string, MapLayer>>('layers')) ?? {});
  const layers = storedLayers.filter((l) => opts.now.getTime() - Date.parse(l.ts) < 3 * 86400_000);
  const attributions = attributionsForSignals(shown.filter((v) => v.ts !== null));
  return {
    schema: 1, generatedAt: opts.now.toISOString(), mode: opts.mode, sensitivity: opts.sensitivity, note: opts.note, scenarios,
    ...(attributions.length ? { attributions } : {}),
    ...(layers.length ? { layers } : {}),
  };
}
