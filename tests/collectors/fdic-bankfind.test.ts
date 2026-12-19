import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { parseFailures, rollingCounts, toIsoDay } from '../../src/collectors/fdic-bankfind.ts';

// nach Doku nachgebaut (nicht gegen eine echte Antwort geprüft)
const SAMPLE = { meta: { total: 2 }, data: [
  { data: { ID:'1',RESTYPE:'FAILURE',FAILDATE:'10/17/2026' }, score: 1 },
  { data: { ID:'2',RESTYPE:'FAILURE',FAILDATE:'2026-08-01' }, score: 1 },
] };
const NOW = new Date('2026-11-17T00:16:00Z');

test('Normalfall', () => {
  const f = parseFailures(SAMPLE);
  assert.deepEqual(f.map((x) => x.day), ['2026-10-17', '2026-08-01']);
  const o = rollingCounts(f, NOW);
  assert.equal(o.length, 60);
  assert.equal(o.find((x) => x.ts.startsWith('2026-10-20'))?.value, 2); // beide in den letzten 90 Tagen
  assert.equal(o[o.length - 1].value, 1); // 16.11.: die vom 1.8. ist älter als 90 Tage
  assert.equal(o[0].value, 1); // 18.09.: Bank A liegt noch in der Zukunft
});
test('leere Antwort', () => {
  assert.deepEqual(parseFailures({ data: [],meta:{total:0} }), []);
  assert.ok(rollingCounts([], NOW).every((x) => x.value === 0));
});
test('fehlendes Feld', () => {
  assert.throws(() => parseFailures({}), /data/);
  assert.equal(toIsoDay('kaputt'), null);
});

const fx=(name:string)=>JSON.parse(readFileSync(new URL('../../fixtures/fdic/'+name,import.meta.url),'utf8'));
test('real official complete current rows still count two; real historical assistance is not a failure',()=>{
 const recent=fx('failures-recent-typed.json');
 const o=rollingCounts(parseFailures(recent,'2026-07-22','2026-12-19'),new Date('2026-12-19T01:45:00Z'));
 assert.equal(o.at(-1)?.value,2);
 const assistance=fx('assistance-row.json');assert.equal(assistance.RESTYPE,'ASSISTANCE');
 assert.deepEqual(parseFailures({meta:{total:1},data:[{data:assistance}]}),[]);
});
test('incomplete coverage, saturation, unidentified types, duplicates and invalid dates cannot create zeros',()=>{
 assert.throws(()=>parseFailures({meta:{total:1},data:[]}),/vollständig/);
 assert.throws(()=>parseFailures({meta:{total:50},data:Array.from({length:50},()=>SAMPLE.data[0])}),/Seitengrenze/);
 assert.throws(()=>parseFailures({...SAMPLE,data:[SAMPLE.data[0],SAMPLE.data[0]]}),/ungeklärt/);
 assert.throws(()=>parseFailures({meta:{total:1},data:[{data:{...SAMPLE.data[0].data,RESTYPE:'OTHER'}}]}),/ungeklärt/);
 assert.throws(()=>parseFailures(SAMPLE,'2026-09-01','2026-12-19'),/ungeklärt/);
 assert.equal(toIsoDay('02/30/2026'),null);
});
