import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signal,endpoint} from '../../src/collectors/eurostat-household-saving-rate-ea21.ts';
const j=JSON.parse(readFileSync('fixtures/eurostat/ea21-household-saving-rate.json','utf8')), now=new Date('2026-12-18T10:24Z');
test('real EA21 aggregate stays observation-only and exact: ten quarters, no Q3',()=>{
 const rows=parse(j,now);assert.equal(rows.length,10);
 assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value]),[['2026-Q1',14.43],['2026-Q2',14.2]]);
 assert.equal(collector.signals[0].weight,0);assert.equal(signal.observationOnly,true);
 const defs=JSON.parse(readFileSync('catalog/signals/finance.json','utf8'));
 assert.equal(defs.find(x=>x.id===signal.id).plain,signal.plain);
 const u=new URL(endpoint(now));
 for(const [k,v] of Object.entries({geo:'EA21',freq:'Q',sector:'S14_S15',s_adj:'SCA',na_item:'SRG_S14_S15',unit:'PC',sinceTimePeriod:'2024-Q1'}))assert.equal(u.searchParams.get(k),v);
});
test('wrong region rejected, missing is not zero, real zero and reported negatives allowed; flags and quarter closure preserved',()=>{
 const a=structuredClone(j);a.dimension.geo.category.index={EA20:0};assert.throws(()=>parse(a,now),/falsche Ausprägung/);
 const m=structuredClone(j);m.value[9]=null;m.value[8]=-0.5;m.value[7]=0;m.status={8:'p'};
 const rows=parse(m,now);assert.deepEqual(rows.slice(-2).map(x=>[x.value,x.meta?.status]),[[0,undefined],[-0.5,'p']]);
 assert.equal(parse(m,new Date('2026-02-11Z')).at(-1)?.meta?.period,'2025-Q4');
});
