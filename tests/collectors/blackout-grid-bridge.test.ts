import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import energyCharts from '../../src/collectors/energy-charts.ts';
import collector, { parseDayAheadDaily, parseTypeHourly, chunkFixture, loadSignalId, LOAD_COUNTRIES, S_FREQ, S_FEEDIN, S_LOAD, S_KP, S_PRICE, S_NUCLEAR_FR } from '../../src/collectors/blackout-grid-bridge.ts';

const FIX = join(import.meta.dirname, '..', '..', 'fixtures');
const DAY = 86400;

// Preisantwort nach Doku nachgebaut (Energy-Charts /price: { unix_seconds, price, unit }), 15-Minuten-Raster, zwei volle UTC-Tage
function sample(days: number, step = 900, dropAt = -1) {
  const t0 = Date.UTC(2026, 10, 15) / 1000;
  const unix: number[] = []; const price: (number | null)[] = [];
  for (let i = 0; i < days * DAY / step; i++) { unix.push(t0 + i * step); price.push(i === dropAt ? null : 100 + (i % 96 < 48 ? 10 : -10)); }
  return { unix_seconds: unix, price, unit: 'EUR/MWh' };
}

test('Preis: Tagesmittel je vollständigem UTC-Tag', () => {
  const r = parseDayAheadDaily(sample(2), Date.UTC(2026, 10, 17));
  assert.deepEqual(r, [{ day: '2026-11-15', eurMwh: 100 }, { day: '2026-11-16', eurMwh: 100 }]);
});
test('Preis: laufender Tag, Lücken, leere und fehlerhafte Antwort', () => {
  assert.equal(parseDayAheadDaily(sample(2), Date.UTC(2026, 10, 16, 12)).length, 1);
  assert.equal(parseDayAheadDaily(sample(2, 900, 10), Date.UTC(2026, 10, 17)).length, 1);
  assert.deepEqual(parseDayAheadDaily({ unix_seconds: [], price: [] }, Date.now()), []);
  assert.throws(() => parseDayAheadDaily({ unix_seconds: [1] }, 0), /price/);
});
test('Signale: blackout, Gewichte, Geo', () => {
  assert.equal(collector.signals.length, 7 + LOAD_COUNTRIES.length);
  for (const s of collector.signals) { assert.deepEqual(s.scenarios, ['blackout']); assert.match(s.id, /^blackout\./); assert.ok(s.plain.endsWith('.')); }
  assert.equal(collector.signals.find((s) => s.id === S_FREQ)?.geo, undefined);
  assert.equal(collector.signals.find((s) => s.id === loadSignalId('ES'))?.geo?.cc, 'ES');
  assert.equal(collector.signals.find((s) => s.id === S_NUCLEAR_FR)?.domain, 'plants');
  assert.equal(collector.signals.find((s) => s.id === S_LOAD)?.maxAgeHours, 36);
});

// /public_power nach dem Muster der echten DE-Antwort nachgebaut (production_types[{name,data}], 15-Minuten-Raster); FR/ES/IT ungeprüft.
function power(hours: number, withNuclear = true, nullTail = 0) {
  const t0 = Date.UTC(2026, 10, 16, 18) / 1000;
  const unix: number[] = []; const load: (number | null)[] = []; const nuc: number[] = [];
  for (let i = 0; i < hours * 4; i++) { unix.push(t0 + i * 900); load.push(i >= hours * 4 - nullTail ? null : 50000 + i); nuc.push(40000); }
  const types = [{ name: 'Load', data: load }, ...(withNuclear ? [{ name: 'Nuclear', data: nuc }] : [])];
  return { unix_seconds: unix, production_types: types };
}

test('public_power: Stundenmittel je Art, unveröffentlichte Viertelstunden (null) lassen die Stunde aus', () => {
  const before = Date.UTC(2026, 10, 17);
  const r = parseTypeHourly(power(6), 'Load', before);
  assert.equal(r.length, 6);
  assert.equal(r[0].hour, Date.UTC(2026, 10, 16, 18));
  assert.equal(r[0].mw, 50001.5);
  assert.equal(parseTypeHourly(power(6, true, 2), 'Load', before).length, 5);
  assert.equal(parseTypeHourly(power(6), 'Nuclear', before)[0].mw, 40000);
  assert.throws(() => parseTypeHourly(power(6, false), 'Nuclear', before), /Nuclear/);
  assert.throws(() => parseTypeHourly({ unix_seconds: [] } as never, 'Load', before), /production_types/);
  assert.deepEqual(parseTypeHourly({ unix_seconds: [], production_types: [{ name: 'Load', data: [] }] }, 'Load', before), []);
});

test('public_power: only complete hourly samples, duplicate and invalid measurements never create a value', () => {
  const before = Date.UTC(2026, 10, 17);
  const original = power(6);
  const expected = parseTypeHourly(original, 'Load', before);
  const missing = power(6);
  missing.unix_seconds[6] = missing.unix_seconds[5]; // same reading duplicated; 19:30 is missing
  for (const t of missing.production_types) t.data[6] = t.data[5];
  assert.deepEqual(parseTypeHourly(missing, 'Load', before), expected.filter((_, i) => i !== 1));

  const duplicate = power(6);
  duplicate.unix_seconds.splice(11, 0, duplicate.unix_seconds[10]);
  for (const t of duplicate.production_types) t.data.splice(11, 0, t.data[10]);
  assert.deepEqual(parseTypeHourly(duplicate, 'Load', before), expected);
  duplicate.production_types[0].data[11] = 100;
  assert.deepEqual(parseTypeHourly(duplicate, 'Load', before), expected.filter((_, i) => i !== 2));
  assert.deepEqual(parseTypeHourly(duplicate, 'Nuclear', before), parseTypeHourly(original, 'Nuclear', before));

  const sparse = power(6);
  sparse.unix_seconds = sparse.unix_seconds.filter((_, i) => i % 2 === 0);
  for (const t of sparse.production_types) t.data = t.data.filter((_, i) => i % 2 === 0);
  assert.deepEqual(parseTypeHourly(sparse, 'Load', before), []);

  const invalid = power(6);
  invalid.production_types[0].data[13] = -1;
  assert.deepEqual(parseTypeHourly(invalid, 'Load', before), expected.filter((_, i) => i !== 3));
  assert.equal(parseTypeHourly({...original, production_types: [{name:'Load', data: original.unix_seconds.map(() => 0)}]}, 'Load', before).at(-1)?.mw, 0);
});

test('Sofort-Historie: Abschnitte für Einspeisung, Last je Land, Preis; Abschnitt 0 behält den alten Fixture-Namen', async () => {
  assert.equal(chunkFixture('energy-charts/price-de-lu-2d', 'json', 0), 'energy-charts/price-de-lu-2d.json');
  assert.equal(chunkFixture('energy-charts/price-de-lu-2d', 'json', 3), 'energy-charts/price-de-lu-2d-3.json');
  const now = new Date('2026-11-17T00:16:13Z');
  const urls: string[] = [];
  const http = {
    mode: 'replay',
    json: async (url: string) => {
      urls.push(url);
      if (url.includes('/public_power')) {
        const end = Date.parse(decodeURIComponent(url.match(/end=([^&]+)/)![1]).replace('Z', ':00Z'));
        const b = power(6);
        b.unix_seconds = b.unix_seconds.map((_, i) => end / 1000 - 6 * 3600 + i * 900);
        return { ...b, production_types: [...b.production_types, ...['Solar', 'Wind onshore', 'Wind offshore'].map((name) => ({ name, data: b.unix_seconds.map(() => 100) }))] };
      }
      throw new Error('offline');
    },
    text: async () => '',
  } as never;
  const r = await collector.collect({ now, http, key: () => undefined, log: () => {} });
  const count = (id: string) => r.observations.filter((o) => o.signalId === id).length;
  assert.equal(count(S_FEEDIN), 24);
  for (const c of LOAD_COUNTRIES) assert.equal(count(loadSignalId(c.cc)), 12, c.cc);
  assert.equal(count(S_NUCLEAR_FR), 12);
  assert.equal(urls.filter((u) => u.includes('/price')).length, 5);
  assert.ok(urls.length <= 21, `zu viele Requests: ${urls.length}`);
});
test('Replay gegen echte Aufzeichnungen: Frequenz, Einspeisung, Netzlast, Kp unter blackout-IDs', { skip: !existsSync(join(FIX, 'energy-charts', 'frequency-4m.json')) }, async () => {
  // Frequenz-Aufzeichnung endet 2026-11-17T09:59:52Z, also läuft der Collector "um 10:16"
  const now = new Date('2026-11-17T10:16:00Z');
  const http = {
    mode: 'replay',
    json: async (url: string, i?: { fixture?: string }) => {
      const p = join(FIX, i!.fixture!);
      if (!existsSync(p)) throw new Error('keine Aufzeichnung');
      return JSON.parse(readFileSync(p, 'utf8'));
    },
    text: async () => '',
  } as never;
  const r = await collector.collect({ now, http, key: () => undefined, log: () => {} });
  const ids = new Set(r.observations.map((o) => o.signalId));
  for (const id of [S_KP, S_FREQ, S_FEEDIN]) assert.ok(ids.has(id), id);
  assert.ok(!ids.has('cyber.physical.frequency_deviation_de'));
  assert.ok(!r.observations.some((o) => Number.isNaN(o.value)));
});

test('Provider-Burst: 4 statt 11 Power- und 1 statt 5 Preisaufrufe, volle Messfenster beider Linsen', async () => {
  const now = new Date('2026-12-07T14:16:00Z');
  const cyber = 'cyber.physical.solar_wind_feedin_sudden_drop';
  const powerIds = [S_FEEDIN, S_NUCLEAR_FR, ...LOAD_COUNTRIES.map(c => loadSignalId(c.cc))];
  const minuteUrl = (u: URL, arg: string) => Date.parse(u.searchParams.get(arg)!);
  async function run(replay: boolean, enforceLimits: boolean) {
    const n = { power: 0, price: 0, limited: 0 };
    const seen: string[] = [];
    const http = { mode: replay ? 'replay' : 'network', json: async (url: string) => {
      const u = new URL(url);
      const start = minuteUrl(u, 'start');
      const end = minuteUrl(u, 'end');
      if (u.pathname === '/public_power') {
        n.power++; seen.push(u.searchParams.get('country') ?? '');
        if (enforceLimits && n.power > 4) { n.limited++; throw new Error('HTTP 429 public_power'); }
        const hours = (end - start) / 3600_000;
        const b = power(hours);
        b.unix_seconds = b.unix_seconds.map((_, i) => start / 1000 + i * 900);
        return { ...b, production_types: [...b.production_types.map(t => ({
          ...t, data: b.unix_seconds.map(ts => (t.name === 'Nuclear' ? 35000 : 40000) + ts % 10000),
        })), ...['Solar', 'Wind onshore', 'Wind offshore'].map(name => ({
          name, data: b.unix_seconds.map(ts => 100 + ts % 100),
        }))] };
      }
      if (u.pathname === '/price') {
        n.price++;
        if (enforceLimits && n.price > 2) { n.limited++; throw new Error('HTTP 429 price'); }
        const b = sample((end - start) / 86400_000);
        b.unix_seconds = b.unix_seconds.map((_, i) => start / 1000 + i * 900);
        return b;
      }
      throw new Error('unrelated source intentionally offline');
    }} as never;
    const ctx = {now, http, key: () => undefined, log: () => {}};
    const result = await Promise.all([collector.collect(ctx), energyCharts.collect(ctx)]);
    const rows = result.flatMap(r => r.observations).sort((a,b) => a.signalId.localeCompare(b.signalId) || a.ts.localeCompare(b.ts));
    return {n, seen, rows, series: (id: string) => rows.filter(r => r.signalId === id)};
  }
  const old = await run(true, true);
  assert.deepEqual(old.n, {power: 11, price: 5, limited: 10});
  assert.equal(old.series(loadSignalId('FR')).length + old.series(loadSignalId('ES')).length + old.series(loadSignalId('IT')).length, 0);
  assert.equal(old.series(S_PRICE).length, 4);
  const next = await run(false, true);
  assert.deepEqual(next.n, {power: 4, price: 1, limited: 0});
  assert.deepEqual(next.seen.sort(), ['de', 'es', 'fr', 'it']);
  assert.equal(next.series(S_FEEDIN).length, 24);
  for (const id of powerIds.filter(id=> id!==S_FEEDIN)) assert.equal(next.series(id).length, 12, id);
  assert.equal(next.series(S_PRICE).length, 10);
  assert.equal(next.series(cyber).length, 6);
  assert.deepEqual(next.rows, (await run(true, false)).rows, 'unbegrenzt genau gleiche Beobachtungen je Zeitstempel und Signal');
});

test('Frankreich: fehlende oder kaputte Netzlast verwirft keine gültigen Kernkraftwerte', async () => {
  for (const mode of ['network', 'replay']) {
    for (const malformed of [false, true]) {
      const { rows, logs, calls } = await frenchPartial(mode, body => ({
        ...body, production_types: malformed
          ? body.production_types.map(x => x.name === 'Load' ? { ...x, data: 'not an array' } : x)
          : body.production_types.filter(x => x.name === 'Nuclear'),
      }));
      assert.equal(calls, mode === 'network' ? 1 : 2);
      assert.deepEqual(rows.map(({ signalId, value }) => ({ signalId, value })),
        Array.from({ length: 12 }, () => ({ signalId: S_NUCLEAR_FR, value: 40000 })));
      assert.equal(new Set(rows.map(r => r.ts)).size, 12);
      assert.ok(logs.some(m => /Netzlast FR.*Messreihe nicht auswertbar.*Load/.test(m)));
    }
  }
});

test('Frankreich: kaputte oder leere Kernkraftreihe lässt gültige Netzlast und meldet den Grund', async () => {
  for (const [data, diagnostic] of [['not an array', /Kernkraft FR: Messreihe nicht auswertbar/], [[], /Kernkraft FR: keine auswertbaren Stundenwerte/]] as const) {
    const { rows, logs, calls } = await frenchPartial('network', body => ({
      ...body, production_types: body.production_types.map(x => x.name === 'Nuclear' ? { ...x, data } : x),
    }));
    assert.equal(calls, 1);
    assert.equal(rows.length, 12);
    assert.ok(rows.every(r => r.signalId === loadSignalId('FR')));
    assert.ok(logs.some(m => diagnostic.test(m)));
  }
});

async function frenchPartial(mode: string, transform: (body: ReturnType<typeof power>) => unknown) {
  const now = new Date('2026-12-07T14:16:00Z');
  const logs: string[] = [];
  let calls = 0;
  const http = { mode, json: async (url: string) => {
    const u = new URL(url);
    if (u.hostname === 'services.swpc.noaa.gov') return [{time_tag: '2026-12-07T12:00:00Z', Kp: 3}];
    if (u.pathname !== '/public_power' || u.searchParams.get('country') !== 'fr') throw new Error('HTTP 503 (fixture)');
    calls++;
    const start = Date.parse(u.searchParams.get('start')!);
    const stop = Date.parse(u.searchParams.get('end')!);
    const body = power((stop - start) / 3600_000);
    body.unix_seconds = body.unix_seconds.map((_, i) => start / 1000 + i * 900);
    return transform(body);
  }} as never;
  const { observations: rows } = await collector.collect({ now, http, key: () => undefined, log: m => logs.push(m) });
  assert.equal(rows.find(r => r.signalId === S_KP)?.value, 3);
  return { rows: rows.filter(r => r.signalId !== S_KP), logs, calls };
}

test('RTE: national measurements advance both French series, preserve zero, and retain fallback only for missing hours', async () => {
  const { parseRteNational, rteNationalUrl } = await import('../../src/collectors/blackout-grid-bridge.ts');
  const { RTE_PROVIDER, RTE_SOURCE, rteSourceFor } = await import('../../src/core/power-provenance.ts');
  const { attributionsForSignals } = await import('../../src/core/attribution.ts');
  const before = Date.parse('2026-12-08T02:00:00Z');
  const valid = Array.from({length: 8}, (_, i) => ({
    date_heure: new Date(before - 2*3600_000 + i*900_000).toISOString().replace('.000Z', '+00:00'),
    nature: 'Données temps réel', consommation: 70000 + 4*i, nucleaire: 0,
  }));
  const partial = {results: valid.map((x, i) => i === 6 ? {...x, nucleaire:null} : x)};
  const parsed = parseRteNational(partial, before);
  assert.deepEqual(parsed.map(r=>r.value), [70006,70022,0]);
  assert.ok(parsed.every(r=>r.meta?.provider===RTE_PROVIDER));
  const parsedFull = parseRteNational({results: [...valid].reverse()}, before);
  assert.equal(parsedFull.length, 4);
  const old = [{...parsed[0], meta: undefined}];
  assert.equal(rteSourceFor(loadSignalId('FR'), parsed[0].ts, old), undefined);
  assert.equal(rteSourceFor(loadSignalId('DE'), parsed[0].ts, parsed), undefined);
  assert.equal(rteSourceFor(loadSignalId('FR'), parsed[0].ts, parsed), RTE_SOURCE);
  assert.equal(attributionsForSignals([{collector: 'blackout-grid-bridge', sourceName: RTE_SOURCE.sourceName}])[0].id, RTE_PROVIDER);
  assert.equal(new URL(rteNationalUrl(before)).searchParams.get('limit'), '96');
  assert.match(new URL(rteNationalUrl(before)).searchParams.get('where')!, /date_heure < '2026-12-08T02:00:00.000Z'/);

  const fake = await (async (rte) => {
    let calls = 0, mirror = 0;
    const http = {mode:'network', json:async (url:string) => {
      const u = new URL(url);
      if (u.hostname === 'odre.opendatasoft.com') { calls++; return rte; }
      if (u.pathname === '/public_power' && u.searchParams.get('country') === 'fr') {
        mirror++;
        return {unix_seconds: valid.map(x=>Date.parse(x.date_heure)/1000),
          production_types:[{name:'Load', data:valid.map(()=>70100)},{name:'Nuclear',data:valid.map(()=>45000)}]};
      }
      throw new Error('test: other feeds offline');
    }} as never;
    const result = await collector.collect({now:new Date(before+10*60_000),http,key:()=>undefined,log:()=>{}});
    return {calls,mirror, rows:result.observations.filter(o=>[loadSignalId('FR'),S_NUCLEAR_FR].includes(o.signalId))};
  })(partial);
  assert.equal(fake.calls, 1);
  assert.equal(fake.mirror, 1);
  assert.deepEqual(fake.rows.map(r=>r.value), [70006,70022,0,45000]);
  assert.equal(fake.rows[3].meta, undefined);
  assert.throws(()=>parseRteNational({results:null}, before), /results/);
  const invalid = valid.map((x, i)=>i===1 ? {...x,nature:'Prévision'} : x);
  assert.equal(parseRteNational({results:invalid}, before).length, 2);
});

test('Price completeness rejects absent, duplicate, off-grid and hourly-decimated contemporary quarters', () => {
  const end = Date.UTC(2026, 10, 16);
  const missing = sample(1);
  missing.unix_seconds.splice(11, 4); missing.price.splice(11, 4);
  assert.deepEqual(parseDayAheadDaily(missing,end), []);
  const duplicate = sample(1); duplicate.unix_seconds[4] = duplicate.unix_seconds[3];
  assert.deepEqual(parseDayAheadDaily(duplicate,end), []);
  const offGrid = sample(1); offGrid.unix_seconds[4] += 60;
  assert.deepEqual(parseDayAheadDaily(offGrid,end), []);
  assert.deepEqual(parseDayAheadDaily(sample(1,3600),end), []);
  const reversed = sample(1); reversed.unix_seconds.reverse(); reversed.price.reverse();
  assert.deepEqual(parseDayAheadDaily(reversed,end), [{day:'2026-11-15',eurMwh:100}]);
});

test('Actual provider transition preserves complete hourly, mixed and quarter-hour UTC grids', () => {
  const actual = JSON.parse(readFileSync(join(FIX,'energy-charts','price-de-lu-2025-09-transition-witness.json'),'utf8'));
  const r = parseDayAheadDaily(actual,Date.UTC(2025,9,2));
  assert.deepEqual(r.map(x=>x.day),['2025-09-29','2025-09-30','2025-10-01']);
  const day = Date.UTC(2025,8,30)/1000;
  const prices = new Map<number, number>(actual.unix_seconds.map((t:number,i:number)=>[t,actual.price[i]]));
  const expanded=Array.from({length:96},(_,i)=>prices.get(day+(i<88?Math.floor(i/4)*3600:i*900))!);
  assert.ok(expanded.every(Number.isFinite));
  assert.ok(Math.abs(r[1].eurMwh-expanded.reduce((x,y)=>x+y,0)/96)<1e-10);
  const missed = structuredClone(actual);
  const at = missed.unix_seconds.indexOf(day+22*3600+900);
  missed.unix_seconds.splice(at,1); missed.price.splice(at,1);
  assert.deepEqual(parseDayAheadDaily(missed,Date.UTC(2025,9,2)).map(x=>x.day),['2025-09-29','2025-10-01']);
});

test('Price completeness preserves actual licensed 18 Dec 2026 quote and ignores inclusive next-day endpoint', () => {
  const actual = JSON.parse(readFileSync(join(FIX,'energy-charts','price-de-lu-2026-12-18-witness.json'),'utf8'));
  const r = parseDayAheadDaily(actual,Date.UTC(2026,11,19));
  assert.equal(r.length,1);
  assert.equal(r[0].day,'2026-12-18');
  assert.equal(actual.price.length,97);
  assert.ok(Math.abs(r[0].eurMwh - 159.7003) < 0.00006);
});
