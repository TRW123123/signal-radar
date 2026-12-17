import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import c,{parse,query,signalId} from '../../src/collectors/statcan-canada-cpi.ts';
const now=new Date('2026-12-17T23:45Z');
const raw=readFileSync(new URL('../../fixtures/statcan/canada-cpi-v41690973.json',import.meta.url),'utf8');
test('real national Canadian CPI separately identifies release and reference month',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,24);
 assert.deepEqual(rows.slice(-2).map(o=>[o.meta?.period,o.value]),[['2026-10',170.4],['2026-11',169.3]]);
 assert.equal(rows.at(-1)?.meta?.sourceReleaseDate,'2026-12-14');
 assert.equal(rows.at(-1)?.meta?.sourceReleaseOffsetProvided,false);
 assert.equal(rows.at(-1)?.meta?.reference,'2002=100');
 assert.equal(parse(raw,new Date('2026-12-14T20:00Z')).at(-1)?.meta?.period,'2026-10');
 assert.equal(c.signals[0].weight,0);
 assert.equal(new URL(query(now)).searchParams.get('endReferencePeriod'),'2026-11-30');
});
test('wrong series, suppression and double reference keys fail safely',()=>{
 const a=JSON.parse(raw);
 assert.throws(()=>parse(raw.replace('41690973','41690972'),now));
 const rows=a[0].object.vectorDataPoint;
 rows.at(-1).symbolCode=1;assert.equal(parse(JSON.stringify(a),now).length,23);
 rows.at(-1).symbolCode=0;rows.shift();rows.push({...rows.at(-1)});assert.equal(parse(JSON.stringify(a),now).length,22);
});
test('earlier captured month never overwritten by later value',async()=>{
 const x=await c.collect({now,http:{text:async()=>raw.replace('169.3','169.7')},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-11-30Z')]:[]} as never);
 assert.equal(x.observations.at(-1)?.value,170.4);
});
