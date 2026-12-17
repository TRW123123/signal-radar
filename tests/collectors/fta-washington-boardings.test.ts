import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse,signal } from '../../src/collectors/fta-washington-boardings.ts';
const raw=JSON.parse(readFileSync(new URL('../../fixtures/fta/wa-full-reporter-monthly-upt.json',import.meta.url),'utf8'));
const now=new Date('2026-12-17T09:18:00Z');
test('real FTA aggregate; 22 observations, latest October and reporting rows',()=>{
 const rows=parse(raw,now);assert.equal(rows.length,22);
 assert.deepEqual(rows.slice(-2).map(o=>[o.ts.slice(0,7),o.value,o.meta?.reportingRows]),[['2026-09',20902946,61],['2026-10',22057782,61]]);
 assert.equal(rows.at(-1)?.meta?.adjustedOrEstimatedAllowed,true);assert(signal.observationOnly&&signal.weight===0);
});
test('recent, sparse, missing, duplicate and wrong date rows are not observations',()=>{
 const base=raw[0];
 assert.deepEqual(parse([{...base,date:'2026-11-01T00:00:00.000'},{...base,records:'60'},{...base,trips:null},{...base,date:'2026-09-11T00:00:00.000'}],now),[]);
 assert.deepEqual(parse([base,base],now),[]);assert.throws(()=>parse({error:true},now));
});
