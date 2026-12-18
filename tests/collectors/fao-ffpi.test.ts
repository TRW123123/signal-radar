import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse} from '../../src/collectors/fao-ffpi.ts';
const raw=readFileSync('fixtures/fao/ffpi-nominal-headline.csv','utf8'),now=new Date('2026-12-18T03:45Z'),mod='Fri, 04 Dec 2026 08:55:16 GMT';
test('official FAO output is only the headline; preserves actual months and lineage',()=>{
 const rows=parse(raw,now,mod);assert.deepEqual(rows.slice(-3).map(v=>[v.meta?.period,v.value]),[['2026-09',135.3],['2026-10',133.7],['2026-11',132]]);
 assert.equal(rows.at(-1)?.meta?.sourceUpdateYear,2026);assert.equal(rows.at(-1)?.meta?.dataAccessDate,'2026-12-18');assert.equal(collector.signals[0].weight,0);
 assert.ok(raw.split('\n').filter(Boolean).every(l=>l.split(',').length===2));
});
test('rejects wrong basis and missing update; skips future, duplicated and blank cells',()=>{
 assert.throws(()=>parse(raw.replace('2014-2016','2020'),now,mod),/basis/);assert.throws(()=>parse(raw,now,''),/update/);
 assert.equal(parse(raw+'2026-11,1.9\n2026-12,9.0\n',now,mod).at(-1)?.meta?.period,'2026-10');
});
