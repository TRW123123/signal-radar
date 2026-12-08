import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrequency, parseRenewables } from '../../src/collectors/energy-charts.ts';

// SAMPLE nach Doku nachgebaut (nicht gegen echte Antwort geprüft).
const H0 = Date.UTC(2026, 10, 16, 21) / 1000;
const unix = Array.from({ length: 120 }, (_, i) => H0 + i * 60); // 2 Stunden, Minutenraster
const data = unix.map((_, i) => (i === 10 ? 50.05 : 50.0 + (i % 2 ? 0.01 : -0.01)));
const before = (H0 + 7200) * 1000;

test('Frequenz: max. Abweichung und Std je Stunde', () => {
  const r = parseFrequency({ unix_seconds: unix, data }, before);
  assert.equal(r.length, 2);
  assert.ok(Math.abs(r[0].maxDevMHz - 50) < 1e-6);
  assert.ok(r[0].stdMHz > 5);
  assert.ok(r[1].maxDevMHz <= 10.0001);
});
test('Frequenz: laufende Stunde und leere Antwort', () => {
  assert.equal(parseFrequency({ unix_seconds: unix, data }, (H0 + 3600) * 1000).length, 1);
  assert.deepEqual(parseFrequency({ unix_seconds: [], data: [] }, before), []);
});
test('Frequenz: fehlendes Feld wirft', () => {
  assert.throws(() => parseFrequency({ unix_seconds: unix }, before), /fehlt/);
});

const q = Array.from({ length: 8 }, (_, i) => H0 + i * 900);
const mk = (name: string, v: (number | null)[]) => ({ name, data: v });
test('Einspeisung: Summe der Mittel, unvollständige Stunde entfällt', () => {
  const body = { unix_seconds: q, production_types: [
    mk('Solar', [100, 100, 100, 100, 50, 50, 50, null]), mk('Wind onshore', Array(8).fill(1000)), mk('Wind offshore', Array(8).fill(200)),
  ] };
  const r = parseRenewables(body, (H0 + 7200) * 1000);
  assert.equal(r.length, 1);
  assert.equal(r[0].mw, 1300);
});
test('Einspeisung: leer und fehlende Reihe', () => {
  assert.deepEqual(parseRenewables({ unix_seconds: [], production_types: [mk('Solar', []), mk('Wind onshore', []), mk('Wind offshore', [])] }, before), []);
  assert.throws(() => parseRenewables({ unix_seconds: q, production_types: [mk('Solar', [])] }, before), /fehlt/);
  assert.throws(() => parseRenewables({ unix_seconds: q }, before), /production_types/);
});

// Echter Ausschnitt (public_power vom 17.11.2026, Solar/Wind in MW, 15-Minuten-Raster, ein Stundenpaket gekürzt auf 4 Werte)
const REAL_PP = { unix_seconds: [1794783600, 1794784500, 1794785400, 1794786300], production_types: [
  { name: 'Wind offshore', data: [4864.5, 5309.5, 5300.0, 5290.0] },
  { name: 'Wind onshore', data: [29896.2, 29979.1, 29900.0, 29800.0] },
  { name: 'Solar', data: [0.0, 0.0, 0.0, 0.0] },
] };
test('Einspeisung echter Ausschnitt: Summe Wind + Solar rund 35 GW', () => {
  const r = parseRenewables(REAL_PP, (1794783600 + 3600) * 1000);
  assert.equal(r.length, 1);
  assert.ok(r[0].mw > 34000 && r[0].mw < 36000);
});
test('Frequenz: 15-Minuten-Fenster in Sekundenauflösung ergibt Wert für die Stunde', () => {
  const t0 = Date.UTC(2026, 10, 16, 23, 45) / 1000;
  const u = Array.from({ length: 900 }, (_, i) => t0 + i);
  const d = u.map((_, i) => (i === 100 ? 49.97 : 50.0));
  const r = parseFrequency({ unix_seconds: u, data: d }, Date.UTC(2026, 10, 17, 0) , 15 * 60_000);
  assert.equal(r.length, 1);
  assert.equal(new Date(r[0].hour).toISOString(), '2026-11-16T23:00:00.000Z');
  assert.ok(Math.abs(r[0].maxDevMHz - 30) < 1e-6);
  // ohne Fenster-Angabe gilt eine ganze Stunde als erwartet: 900 Werte reichen dann nicht
  assert.equal(parseFrequency({ unix_seconds: u, data: d }, Date.UTC(2026, 10, 17, 0)).length, 0);
});

// --- kleinere Fenster (Antworten unter ca. 6 000 Zeichen) ---
import collector, { FREQ_WINDOW_MIN, POWER_WINDOW_H } from '../../src/collectors/energy-charts.ts';

test('collect: Frequenz 4 Minuten, Einspeisung 6 Stunden, neue Fixture-Namen', async () => {
  assert.equal(FREQ_WINDOW_MIN, 4);
  assert.equal(POWER_WINDOW_H, 6);
  const calls: [string, string][] = [];
  const ctx = { now: new Date('2026-11-17T00:16:13Z'), key: () => undefined, log: () => {},
    http: { mode: 'replay', text: async () => '', json: async (u: string, i: { fixture: string }) => { calls.push([u, i.fixture]); throw new Error('offline'); } } };
  await assert.rejects(collector.collect(ctx as never), /beide Abfragen/);
  assert.deepEqual(calls, [
    ['https://api.energy-charts.info/frequency?country=de&start=2026-11-16T23%3A56Z&end=2026-11-17T00%3A00Z', 'energy-charts/frequency-4m.json'],
    ['https://api.energy-charts.info/public_power?country=de&start=2026-11-16T18%3A00Z&end=2026-11-17T00%3A00Z', 'energy-charts/public_power-6h.json'],
  ]);
});

import { germanFrequency, parseFrequencyTails } from '../../src/collectors/energy-charts.ts';
const stop4 = Date.UTC(2026, 11, 7, 20);
const S = 3600;
const four = () => {
  const start = stop4 / 1000 - 4 * S;
  const unix_seconds = Array.from({ length: 4 * S + 240 }, (_, i) => start + i);
  return { unix_seconds, data: unix_seconds.map((t) => t % S >= S - 240 ? 49.98 + (t % 9) / 1000 : 55) };
};

test('frequency recovery takes only the former four-minute tail of each completed hour', () => {
  const body = four();
  const actual = parseFrequencyTails(body, stop4);
  assert.equal(actual.length, 4);
  for (const row of actual) {
    const s = row.hour / 1000 + S - 240;
    const slice = body.unix_seconds.map((t, i) => ({t, v:body.data[i]})).filter(x => x.t >= s && x.t < s + 240);
    const prev = parseFrequency({unix_seconds: slice.map(x=>x.t),data:slice.map(x=>x.v)}, row.hour + S * 1000, 240_000);
    assert.deepEqual([row], prev);
    assert.equal(row.n, 240);
  }
});

test('missing samples, repeated seconds, and conflicting duplicates cannot create a recovered hour', () => {
  const body = four(), stop = stop4 / 1000;
  const keep = body.unix_seconds.map((t,i) => ({t,v:body.data[i]}))
    .filter(x => !(x.t >= stop - 2*S - 50 && x.t < stop - 2*S));
  keep.push(...Array(60).fill(keep.find(x => x.t === stop - 2*S - 240)!));
  keep.push({t:stop - S - 1,v:50.5});
  keep.reverse();
  const actual = parseFrequencyTails({unix_seconds:keep.map(x=>x.t),data:keep.map(x=>x.v)},stop4);
  assert.deepEqual(actual.map(r=>r.hour),[stop4 - 4*S*1000, stop4 - S*1000]);
});
test('both collectors can share one bounded frequency request per hour', async () => {
  const urls: string[] = [];
  const http = {mode:'network',json:async (url:string) => { urls.push(url);return four(); }} as never;
  const a = germanFrequency(http, stop4), b = germanFrequency(http, stop4);
  assert.equal(a,b);
  assert.equal((await a).length,4);
  assert.equal(urls.length,1);
  const url = new URL(urls[0]);
  assert.equal(url.pathname,'/frequency');
  assert.equal(Date.parse(url.searchParams.get('end')!) - Date.parse(url.searchParams.get('start')!), (3*S+240)*1000);
});

test('frequency fills a missing completed hour across views without widening routine requests', async () => {
  const full = Array.from({length: 13}, (_, i) => stop4 - (i + 1) * S * 1000);
  const raw = full.flatMap(h => Array.from({length: 240}, (_, i) => h / 1000 + S - 240 + i)).reverse();
  const body = {unix_seconds: raw, data: raw.map(() => 50.01)};
  const calls: string[] = [];
  const http = () => ({mode:'network',json:async (url:string) => { calls.push(url); return body; }}) as never;
  const shared = http();
  const missing = full[10];
  const ask = async (id:string) => id.endsWith('frequency_stddev_de') ? full.filter(t => t !== missing) : full;
  const a = germanFrequency(shared, stop4, ask);
  assert.equal(germanFrequency(shared, stop4, ask), a);
  assert.equal((await a)[0].hour, missing);
  assert.equal((await a).length, 11);
  assert.equal(calls.length, 1);
  assert.equal((await germanFrequency(http(), stop4, async () => full)).length, 4);
  assert.equal((await germanFrequency(http(), stop4, async () => [])).length, 13);
  assert.equal((await germanFrequency(http(), stop4, async () => { throw Error('unreadable'); })).length, 4);
  const widths = calls.map(u => new URL(u).searchParams)
    .map(p => (Date.parse(p.get('end')!) - Date.parse(p.get('start')!)) / 1000);
  assert.deepEqual(widths, [10*S+240, 3*S+240, 12*S+240, 3*S+240]);
});

test('older four-minute replay uses its exact original fixture and does not consult the storage', async () => {
  let reads = 0;
  let fixture = '';
  const unix_seconds = Array.from({length: 240}, (_, i) => stop4/1000 - 240 + i);
  const http = {mode:'replay',json:async (_url:string, init:{fixture:string}) => {
    fixture = init.fixture;
    return {unix_seconds, data: unix_seconds.map(() => 50)};
  }} as never;
  assert.equal((await germanFrequency(http, stop4, async () => { reads++; return []; }))[0].n, 240);
  assert.equal(reads, 0);
  assert.equal(fixture, 'energy-charts/frequency-4m.json');
});

test('wind/solar hourly means require all three exact quarter-hour sequences; no duplicate or shifted substitute', () => {
  const offset = [[0, 900, 1800, 2700, 2700], [0, 900, 1800, 1800], [0, 960, 1800, 2700], [0, 900, 1800, 2700, 2700], [0, 900, 1800, 2700]];
  const unix_seconds = offset.flatMap((xs, i) => xs.map(t => H0 + 3600*i + t));
  const types = [
    mk('Solar', offset.flatMap(xs=>xs.map(()=>0))),
    mk('Wind onshore', offset.flatMap((xs,i)=>xs.map((_,j)=>i===0&&j===4?2010:i===3&&j===4?null:i===4?-2:2000))),
    mk('Wind offshore', offset.flatMap(xs=>xs.map(()=>100))),
  ];
  assert.deepEqual(parseRenewables({unix_seconds,production_types:types},(H0+5*3600)*1000),[
    {hour:(H0+4*3600)*1000,mw:98},
  ]);
  const same = [...types[1].data];
  same[4] = same[3]; // A repeated identical reading counts once, not as an extra quarter.
  assert.deepEqual(parseRenewables({unix_seconds,production_types:[types[0],mk('Wind onshore',same),types[2]]},(H0+5*3600)*1000),[
    {hour:H0*1000,mw:2100}, {hour:(H0+4*3600)*1000,mw:98},
  ]);
});

test('one genuine bracketed archive hole after 13 hours needs only a four-minute optional request', async () => {
  const hour = S * 1000;
  const arch = stop4 - 22 * hour;
  const seen = Array.from({length:31},(_,i)=>stop4 - (i+1)*hour).filter(t=>t!==arch && t!==arch-hour);
  const a = arch / 1000 + S - 240;
  const secs = Array.from({length:240},(_,i)=>a+i);
  const later = four();
  const cases = [true,false];
  for (const archiveAvailable of cases) {
    const calls: string[]=[];
    const http = {mode:'network',json:async (url:string) => {
      calls.push(url);
      if (calls.length===1) return later;
      if (!archiveAvailable) throw Error('HTTP 429');
      return {unix_seconds:secs,data:secs.map(()=>49.975)};
    }} as never;
    const p = germanFrequency(http, stop4, async () => seen);
    assert.equal(germanFrequency(http, stop4, async () => seen),p);
    const got = await p;
    assert.deepEqual(got.slice(archiveAvailable?1:0),parseFrequencyTails(later,stop4,4));
    assert.equal(calls.length,2);
    const q=new URL(calls[1]).searchParams;
    assert.equal(Date.parse(q.get('end')!),arch+hour);
    assert.equal(Date.parse(q.get('end')!)-Date.parse(q.get('start')!),240_000);
    if (archiveAvailable) assert.deepEqual([got[0].hour,got[0].n],[arch,240]);
  }
});

test('older values cannot hide missing most recent window or bootstrap unbracketed history', async () => {
  const hour=S*1000;
  const times = Array.from({length:27},(_,i)=>stop4-(i+1)*hour).filter(t=>t!==stop4-22*hour);
  let count=0;
  const http = {mode:'network',json:async()=>{count++;return {unix_seconds:[stop4/1000-S],data:[50]};}} as never;
  assert.deepEqual(await germanFrequency(http,stop4,async()=>times),[]);
  assert.equal(count,1);
});
