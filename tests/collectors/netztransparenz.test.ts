import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import collector, {
  dataUrl, deNum, emergencyQuarters, hourly, parseRedispatch, parseToken, quarters, redispatchDaily, tokenRequest, utcTime,
  SIG_AEP, SIG_EXTRA, SIG_NRV, SIG_REDISPATCH,
} from '../../src/collectors/netztransparenz.ts';
import type { CollectContext, HttpClient, HttpInit } from '../../src/core/types.ts';

// Echte Antworten vom 13.12.2026 (Fenster 12.12.2026 00:00 bis 04:00 UTC, Redispatch 11.12.2026)
const fx = (n: string) => readFileSync(new URL(`../../fixtures/netztransparenz/${n}`, import.meta.url), 'utf8');
const NOW = new Date('2026-12-12T04:10:00Z');

test('deNum und utcTime: Dezimalkomma, Tausenderpunkt, leere Felder', () => {
  assert.equal(deNum('914,850'), 914.85);
  assert.equal(deNum('-0,752'), -0.752);
  assert.equal(deNum('1.234,5'), 1234.5);
  assert.equal(deNum(''), null);
  assert.equal(deNum(undefined), null);
  assert.equal(deNum('x'), null);
  assert.equal(utcTime('12.12.2026', '00:15'), Date.parse('2026-12-12T00:15:00Z'));
  assert.ok(Number.isNaN(utcTime('2026-12-12', '00:15')));
});

test('NRV-Saldo: echte Antwort, vier volle Stunden', () => {
  const q = quarters(fx('nrvsaldo.csv'), ['Deutschland']);
  assert.equal(q.length, 16);
  assert.equal(q[0].value, 914.85);
  const o = hourly(SIG_NRV, q, NOW, 'mean');
  assert.equal(o.length, 4);
  assert.equal(o[0].signalId, SIG_NRV);
  assert.equal(o[0].ts, '2026-12-12T00:00:00.000Z');
});

test('Notmaßnahmen: echte Antworten lesbar, Werte nicht negativ', () => {
  const cols = ['Deutschland (Positiv)', 'Deutschland (Negativ)'];
  for (const f of ['zusatzmassnahmen.csv', 'nothilfe.csv']) {
    const q = quarters(fx(f), cols, true);
    assert.equal(q.length, 16, f);
    assert.ok(q.every((x) => x.value >= 0), f);
  }
  assert.equal(quarters(fx('abschaltbare-lasten.csv'), ['Deutschland (Positiv)'], true).length, 16);
});

test('AEP-Schätzer: echte Antwort, EUR/MWh mit zwei Nachkommastellen', () => {
  const o = hourly(SIG_AEP, quarters(fx('aep-schaetzer.csv'), ['AEP-Schätzer']), NOW, 'mean', 100);
  assert.equal(o.length, 4);
  assert.ok(o.every((x) => x.value > -10000 && x.value < 20000));
});

test('hourly: laufende Stunde und unvollständige Stunden fallen weg, leere Viertelstunden zählen nicht', () => {
  const head = 'Datum;Zeitzone;von;bis;Datenkategorie;Datentyp;Einheit;Deutschland\n';
  const rows = [
    '12.12.2026;UTC;02:00;02:15;NRV-Saldo;Betrieblich;MW;100,0',
    '12.12.2026;UTC;02:15;02:30;NRV-Saldo;Betrieblich;MW;200,0',
    '12.12.2026;UTC;02:30;02:45;NRV-Saldo;Betrieblich;MW;300,0',
    '12.12.2026;UTC;02:45;03:00;NRV-Saldo;Betrieblich;MW;-200,0',
    '12.12.2026;UTC;03:00;03:15;NRV-Saldo;Betrieblich;MW;50,0',
    '12.12.2026;UTC;03:15;03:30;NRV-Saldo;Betrieblich;MW;',
    '12.12.2026;UTC;04:00;04:15;NRV-Saldo;Betrieblich;MW;10,0',
  ].join('\n');
  const q = quarters(head + rows, ['Deutschland']);
  assert.equal(q.length, 6);
  assert.deepEqual(hourly(SIG_NRV, q, NOW, 'mean').map((x) => [x.ts, x.value]), [['2026-12-12T02:00:00.000Z', 100]]);
  assert.deepEqual(hourly(SIG_NRV, q, NOW, 'max').map((x) => x.value), [300]);
});

test('fehlende Spalte und leere Antwort werfen', () => {
  assert.throws(() => quarters('Datum;Zeitzone;von\n', ['Deutschland']), /Deutschland/);
  assert.throws(() => quarters('', ['Deutschland']), /leere Antwort/);
});

test('Redispatch: echte Antwort, Tagessumme ohne Probefahrten', () => {
  const ms = parseRedispatch(fx('redispatch.csv'));
  assert.ok(ms.length > 50);
  const o = redispatchDaily(ms, new Date('2026-12-12T05:00:00Z'), 1);
  assert.equal(o.length, 1);
  assert.equal(o[0].signalId, SIG_REDISPATCH);
  assert.equal(o[0].ts, '2026-12-11T00:00:00.000Z');
  const expected = ms.filter((m) => m.start >= Date.parse('2026-12-11T00:00:00Z') && m.start < Date.parse('2026-12-12T00:00:00Z') && !/probefahrt/i.test(m.reason));
  assert.equal(o[0].value, Math.round(expected.reduce((s, m) => s + m.energyMWh, 0)));
  assert.equal(o[0].meta?.measures, expected.length);
  assert.ok(o[0].value > 0);
});

test('Token: Anfrage als Formular, Fehler ohne Geheimnis', () => {
  const t = tokenRequest('id-1', 's3cr3t');
  assert.equal(t.url, 'https://identity.netztransparenz.de/users/connect/token');
  assert.match(t.body, /grant_type=client_credentials/);
  assert.equal(parseToken('{"access_token":"abc"}'), 'abc');
  assert.throws(() => parseToken('{"error":"invalid_client"}'), (e: Error) => /invalid_client/.test(e.message) && !e.message.includes('s3cr3t'));
  assert.throws(() => parseToken('<html>'), /kein JSON/);
});

test('dataUrl: UTC ohne Zone, Sekundengenau', () => {
  assert.equal(dataUrl('redispatch', Date.parse('2026-12-11T00:00:00Z'), Date.parse('2026-12-12T00:00:00Z')),
    'https://ds.netztransparenz.de/api/v1/data/redispatch/2026-12-11T00:00:00/2026-12-12T00:00:00');
});

test('collect: alle vier Signale aus den aufgezeichneten Antworten, Token nur im Header', async () => {
  const seen: { url: string; init?: HttpInit }[] = [];
  const read = (init?: HttpInit) => fx((init?.fixture ?? '').replace('netztransparenz/', ''));
  const http: HttpClient = {
    async json() { throw new Error('nicht benutzt'); },
    async text(url, init) { seen.push({ url, init }); return read(init); },
    async request(url, init) { seen.push({ url, init }); return { status: 200, headers: {}, setCookie: [], cookie: '', body: read(init) }; },
  } as HttpClient;
  const logs: string[] = [];
  const ctx = {
    now: new Date('2026-12-12T04:10:00Z'), http, log: (m: string) => logs.push(m),
    key: (n: string) => ({ SR_NETZTRANSPARENZ_CLIENT_ID: 'id-1', SR_NETZTRANSPARENZ_CLIENT_SECRET: 's3cr3t' } as Record<string, string>)[n],
  } as unknown as CollectContext;
  const { observations } = await collector.collect(ctx);
  const ids = new Set(observations.map((o) => o.signalId));
  for (const s of [SIG_NRV, SIG_EXTRA, SIG_AEP, SIG_REDISPATCH]) assert.ok(ids.has(s), s);
  assert.deepEqual(logs, ['Notmaßnahmen: 16 gemeinsame gültige UTC-Viertelstunden, 4 volle Stunden']);
  assert.ok(seen.every((s) => !s.url.includes('s3cr3t') && !s.url.includes('fixture-token')));
  assert.equal(seen[0].init?.secret, true);
  assert.equal(seen[1].init?.headers?.authorization, 'Bearer fixture-token');
  assert.deepEqual(collector.needsKey, ['SR_NETZTRANSPARENZ_CLIENT_ID', 'SR_NETZTRANSPARENZ_CLIENT_SECRET']);
});

test('three products and four exact quarters: duplicate rows cannot fake a complete hour',()=>{
 const head='Datum;Zeitzone;von;bis;Einheit;Deutschland (Positiv);Deutschland (Negativ)\n';
 const rows=[0,15,30,45].map((m,i)=>`12.12.2026;UTC;00:${String(m).padStart(2,'0')};${['00:15','00:30','00:45','01:00'][i]};MW;0;0`);
 const csv=(rs:string[])=>head+rs.join('\n');
 const hourlyNow=(a:string,b:string,c:string)=>hourly(SIG_EXTRA,emergencyQuarters(a,b,c),NOW,'max');
 const zero=csv(rows), half=csv(rows.slice(0,3)), dup=csv([...rows,...rows]), positive=csv(rows.map((r,i)=>i===1?r.replace(/;0;0$/,';9;-2'):r));
 // Old k===3 accepted every [one source twice + another once] quarter as complete.
 const oldPool=[...quarters(dup,['Deutschland (Positiv)']),...quarters(zero,['Deutschland (Positiv)'])];
 assert.ok(rows.every((_,i)=>oldPool.filter(q=>q.start===Date.parse('2026-12-12T00:00Z')+900000*i).length===3));
 assert.deepEqual(hourlyNow(dup,zero,csv([])),[]);
 assert.deepEqual(hourlyNow(dup,zero,zero).map(o=>o.value),[0]);
 assert.deepEqual(hourlyNow(positive,zero,zero).map(o=>o.value),[11]);
 assert.deepEqual(hourlyNow(csv([...rows,rows[0].replace(/;0;0$/,';1;0')]),zero,zero),[]);
 assert.deepEqual(hourlyNow(half,zero,zero),[]);
 assert.deepEqual(hourlyNow(csv(rows.map(r=>r.replace('00:15;00:30','00:16;00:30'))),zero,zero),[]);
 assert.deepEqual(hourlyNow(csv(rows.map(r=>r.replace(';UTC;',';CET;'))),zero,zero),[]);
 const raw = emergencyQuarters(fx('zusatzmassnahmen.csv'),fx('nothilfe.csv'),fx('abschaltbare-lasten.csv'));
 assert.equal(raw.length,16);
 assert.deepEqual(hourly(SIG_EXTRA,raw,NOW,'max').map(o=>o.value),[0,0,0,0]);
});
