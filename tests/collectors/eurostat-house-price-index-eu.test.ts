import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse} from '../../src/collectors/eurostat-house-price-index-eu.ts';
const j=JSON.parse(readFileSync('fixtures/eurostat/eu27-house-price-index.json','utf8')), now=new Date('2026-12-18T04:15Z');
test('real EU27 quarterly house price release stays observation-only and exact',()=>{
 const rows=parse(j,now);assert.equal(rows.length,10);assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value]),[['2026-Q1',166.51],['2026-Q2',168.56]]);assert.equal(collector.signals[0].weight,0);
});
test('wrong region rejected, missing is not zero, source flags and quarter closure preserved',()=>{
 const a=structuredClone(j);a.dimension.geo.category.index={EA20:0};assert.throws(()=>parse(a,now),/falsche Ausprägung/);
 const m=structuredClone(j);m.value[9]=null;m.status={8:'p'};assert.equal(parse(m,now).at(-1)?.meta?.status,'p');assert.equal(parse(j,new Date('2026-06-11Z')).at(-1)?.meta?.period,'2026-Q1');
});
