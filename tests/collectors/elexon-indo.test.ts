import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,settlementDay,signals} from '../../src/collectors/elexon-indo.ts';
const f=(d:string)=>JSON.parse(readFileSync('fixtures/elexon-indo-'+d+'.json','utf8'));
const now=new Date('2026-12-17T13:40:00Z');
test('real INDO distinguishes ITSDO and uses interval end, no scoring',()=>{
 const rows=parse(f('2026-12-17'),'2026-12-17',now);
 assert.equal(rows.length,27);
 assert.equal(rows.at(-1)?.value,33707);
 assert.equal(rows.at(-1)?.ts,'2026-12-17T13:30:00.000Z');
 assert.equal(rows.at(-1)?.meta?.intervalStart,'2026-12-17T13:00:00.000Z');
 assert.equal(signals[0].weight,0);assert.equal(signals[0].observationOnly,true);
});
test('genuine London DST days have 46 and 50 distinct UTC values',()=>{
 for(const [d,n] of [['2026-03-29',46],['2026-10-25',50]] as const){
  const rows=parse(f(d),d,now);assert.equal(rows.length,n);assert.equal(new Set(rows.map(r=>r.ts)).size,n);
 }
 assert.equal(settlementDay(new Date('2026-10-24T23:19Z')),'2026-10-24');
 assert.equal(settlementDay(new Date('2026-10-24T23:40Z')),'2026-10-25');
});
test('missing, future and conflicting values are never invented',()=>{
 const d='2026-12-17',q=f(d);
 q.data.push({...q.data[0],initialDemandOutturn:100});
 q.data[1].initialDemandOutturn=null;
 assert.equal(parse(q,d,new Date('2026-12-17T01:00Z')).length,0);
 assert.throws(()=>parse({data:null},d,now));
});
