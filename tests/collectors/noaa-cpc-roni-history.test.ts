import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceRows,parse,fixture,excludeStored,signals} from '../../src/collectors/noaa-cpc-roni-history.ts';
const input=readFileSync('fixtures/'+fixture,'utf8');
test('real official CPC ERSSTv6 and crossing season-year semantics',()=>{
 const rows=sourceRows(input);assert.equal(rows.length,922);assert.equal(rows.filter(r=>r.value===0).length,4);
 assert.equal(rows.at(-1)?.value,2.15);
 const stamp=(n:number)=>new Date(n).toISOString().slice(0,10);
 for(const [season,year,start,end] of [['NDJ',2025,'2025-11-01','2026-01-31'],['DJF',2026,'2025-12-01','2026-02-28']] as const){
  const r=rows.find(x=>x.season===season&&x.year===year)!;assert.equal(stamp(r.start),start);assert.equal(stamp(r.end),end);
 }
});
test('lagged history omits recent estimates and retains an immutable first eligible capture',()=>{
 const open=new Date('2026-12-17T15:45:00Z'),rows=parse(input,open);
 assert.equal(rows.length,60);assert.equal(rows.at(-1)?.value,-0.04);assert.equal(rows.at(-1)?.meta?.season,'MAM');
 assert.equal(rows.at(-1)?.ts,'2026-05-31T00:00:00.000Z');
 assert.ok(rows.every(x=>x.meta?.knownPublicationTime===false));
 assert.ok(!rows.some(x=>x.value===2.15&&x.meta?.seasonYear===2026));
 assert.deepEqual(excludeStored([{...rows.at(-1)!,value:0.20}],[Date.parse(rows.at(-1)!.ts)]),[]);
 assert.equal(signals[0].weight,0);assert.equal(signals[0].observationOnly,true);
});
test('ignore sentinels, conflicting duplicates, no inferred future periods',()=>{
 const sample='SEAS YR ANOM\nNDJ 2025 0.00\nDJF 2026 -9999\nJFM 2026 -0.5\nJFM 2026 0.3';
 assert.deepEqual(sourceRows(sample).map(r=>r.value),[0]);
 assert.deepEqual(parse(sample,new Date('2026-03-01T12:00Z')),[]);
});
