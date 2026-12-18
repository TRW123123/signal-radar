import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,query,signal} from '../../src/collectors/statcan-canada-unemployment-rate.ts';
const raw=readFileSync('fixtures/statcan/canada-unemployment-v2062815.json','utf8'),now=new Date('2026-12-18T11:28Z');
test('real national SA Labour Force Survey unemployment, source and notices',()=>{
 const rows=parse(raw,now);assert.equal(rows.length,24);
 assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value]),[['2026-10',6.7],['2026-11',6.4]]);
 assert.equal(rows.at(-1)?.meta?.sourceReleaseDate,'2026-12-04');
 assert.equal(rows.at(-1)?.meta?.sourceReleaseOffsetProvided,false);
 assert.equal(rows.at(-1)?.meta?.seasonallyAdjusted,true);
 assert.match(String(rows.at(-1)?.meta?.notice),/does not constitute an endorsement/);
 assert.equal(signal.weight,0);assert.equal(signal.observationOnly,true);
 const defs=JSON.parse(readFileSync('catalog/signals/finance.json','utf8'));
 assert.equal(defs.find(x=>x.id===signal.id).plain,signal.plain);
 const u=new URL(query(now));assert.equal(u.searchParams.get('vectorIds'),'2062815');assert.equal(u.searchParams.get('endReferencePeriod'),'2026-11-30');
});
test('wrong vector and malformed or unreleased observations do not masquerade as zero',()=>{
 assert.throws(()=>parse(raw.replace('2062815','2062816'),now),/wrong series/);
 assert.equal(parse(raw,new Date('2026-12-04T20:00Z')).at(-1)?.meta?.period,'2026-04');
 const j=JSON.parse(raw); j[0].object.vectorDataPoint.at(-1).value=null;
 assert.equal(parse(JSON.stringify(j),now).at(-1)?.meta?.period,'2026-10');
});
