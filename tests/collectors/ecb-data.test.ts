import test from 'node:test';
import assert from 'node:assert/strict';
import finance from '../../src/collectors/finance-money-market.ts';
import collector, { parseEstCsv, buildObservations } from '../../src/collectors/ecb-data.ts';

// nach Doku nachgebaut (detail=dataonly)
const SAMPLE = `KEY,FREQ,REF_AREA,STAT_TYPE,TIME_PERIOD,OBS_VALUE
EST.B.EU000A2X2A25.VL,B,EU000A2X2A25,VL,2026-11-12,54.1
EST.B.EU000A2X2A25.VL,B,EU000A2X2A25,VL,2026-11-13,55.3
EST.B.EU000A2X2A25.R25,B,EU000A2X2A25,R25,2026-11-12,1.900
EST.B.EU000A2X2A25.R25,B,EU000A2X2A25,R25,2026-11-13,1.901
EST.B.EU000A2X2A25.R75,B,EU000A2X2A25,R75,2026-11-12,1.920
EST.B.EU000A2X2A25.R75,B,EU000A2X2A25,R75,2026-11-13,1.931
`;

test('Normalfall', () => {
  const o = buildObservations(parseEstCsv(SAMPLE));
  const sp = o.filter((x) => x.signalId.endsWith('spread'));
  assert.equal(sp.length, 2);
  assert.equal(sp[0].value, 2);
  assert.equal(sp[1].value, 3);
  assert.equal(o.filter((x) => x.signalId.endsWith('volume')).length, 2);
  assert.equal(sp[0].ts, '2026-11-12T00:00:00.000Z');
});
test('leere Antwort', () => {
  assert.equal(parseEstCsv('').size, 0);
  assert.deepEqual(buildObservations(parseEstCsv('')), []);
});
test('fehlendes Feld', () => {
  assert.throws(() => parseEstCsv('KEY,OBS_VALUE\nx,1\n'), /Spalten/);
  const partial = SAMPLE.split('\n').filter((l) => !l.includes('.R75,')).join('\n');
  assert.deepEqual(buildObservations(parseEstCsv(partial)).map(o => o.value), [54.1, 55.3]);
});
test('the ECB VL series is the five most active banks’ percentage share, not total turnover', () => {
  const csv = `KEY,TIME_PERIOD,OBS_VALUE
EST.B.EU000A2X2A25.VL,2026-12-04,43
EST.B.EU000A2X2A25.TT,2026-12-04,60000
EST.B.EU000A2X2A25.R25,2026-12-04,1.90
EST.B.EU000A2X2A25.R75,2026-12-04,1.94`;
  assert.equal(buildObservations(parseEstCsv(csv)).find(o => o.signalId.endsWith('.estr_volume'))?.value, 43);
  for (const c of [collector, finance]) {
    const s = c.signals.find(o => o.id.endsWith('.estr_volume'));
    assert.equal(s?.unit, '%');
    assert.match(s?.plain ?? '', /fünf aktivsten Banken/);
    assert.equal(s?.direction, 'both');
  }
});
test('Collector deklariert Signale', () => assert.equal(collector.signals.length, 2));

test('collect: eine Serie je Request, lastNObservations=90', async () => {
  const urls: string[] = [];
  const ctx = {
    now: new Date('2026-11-17T00:00:00Z'), key: () => undefined, log: () => {},
    http: { json: async () => ({}), text: async (u: string) => { urls.push(u); const c = u.match(/\.(VL|R25|R75)\?/)![1]; return SAMPLE.split('\n').filter((l) => l.startsWith('KEY') || l.includes(`.${c},`)).join('\n'); } },
  };
  const r = await collector.collect(ctx as never);
  assert.equal(urls.length, 3);
  assert.ok(urls.every((u) => u.includes('lastNObservations=90') && !u.includes('+')));
  assert.equal(r.observations.length, 4);
});
