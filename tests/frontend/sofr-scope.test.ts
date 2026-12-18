import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sofrTailReading} from '../../frontend/js/sofr-scope.mjs';
import {parseSofr} from '../../src/collectors/nyfed-markets.ts';
const json=(p:string)=>JSON.parse(readFileSync(new URL('../..'+p,import.meta.url),'utf8'));
test('SOFR tail uses weighted p99 minus median and leaves values/scoring untouched',()=>{
 const orig=parseSofr({refRates:[{effectiveDate:'2026-12-16',type:'SOFR',percentRate:4.18,percentPercentile99:4.25}]});
 assert.equal(orig.find(o=>o.signalId==='cyber.finance.sofr_tail')?.value,7);
 const snapshot=json('/frontend/data/snapshot.json');const rows=snapshot.scenarios.flatMap(s=>s.domains.flatMap(d=>d.signals)).filter(s=>s.id.endsWith('.sofr_tail'));
 assert.equal(rows.length,2);
 for(const row of rows){
  const before=Object.fromEntries(Object.entries(row).filter(([k])=>!['name','plain','sourceName','sourceUrl'].includes(k)));
  for(const lang of ['de','en']){
   const {name,plain,sourceName,sourceUrl,...after}=sofrTailReading(row,lang);
   assert.deepEqual(after,before);
   assert.match(name,/99.*median/i);assert.match(plain,/Treasury|Staatsanleihen/);
  }
 }
 const control={id:'finance.money_market.sofr_volume',name:'Volume'};assert.equal(sofrTailReading(control),control);
});
