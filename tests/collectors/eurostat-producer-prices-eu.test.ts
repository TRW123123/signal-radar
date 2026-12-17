import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/eurostat-producer-prices-eu.ts';
const now=new Date('2026-12-17T18:16:00Z');
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/eu27-domestic-producer-prices-monthly.json',import.meta.url),'utf8'));
test('real Eurostat EU27 industrial domestic producer prices; month-only and source version are distinct',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,34);
 assert.deepEqual(rows.slice(-3).map(x=>[x.meta?.period,x.value]),[['2026-08',135.9],['2026-09',139.6],['2026-10',142.2]]);
 assert.equal(last.meta?.statusFlagProvided,true);
 assert.equal(last.meta?.status,"i");
 assert.equal(raw.dimension.time.category.index["2026-11"],34);
 assert.equal(raw.value[34],undefined);
 assert.equal(last.meta?.finalityKnown,false);
 assert.equal(last.meta?.sourceUpdated,'2026-12-17T11:00:00+0100');
 assert.equal(last.meta?.firstEligibleRadarCapture,now.toISOString());
 assert.equal(new URL(endpoint(now)).searchParams.get('geo'),'EU27_2020');
 assert.equal(collector.signals[0].weight,0);
});
test('producer prices reject changed semantics, missing/unclosed cells and confidential status; keeps p',()=>{
 const ds=structuredClone(raw);ds.dimension.unit.category.index={I15:0};
 assert.throws(()=>parse(ds,now),/falsche Ausprägung/);
 const m=structuredClone(raw);m.value[31]=null;m.status={32:'c',33:'p'};
 const months=parse(m,now);
 assert.deepEqual(months.filter(x=>['2026-08','2026-09','2026-10'].includes(String(x.meta?.period))).map(x=>[x.meta?.period,x.meta?.status]),[['2026-10','p']]);
 assert.equal(parse(raw,new Date('2026-10-25Z')).at(-1)?.meta?.period,'2026-09');
 const reorder=structuredClone(raw);reorder.id.reverse();reorder.size.reverse();
 assert.deepEqual(parse(reorder,now),parse(raw,now));
});
test('producer prices never overwrites an already stored month on source revision',async()=>{
 const changed=structuredClone(raw);changed.value[33]=105.7;
 const ctx={now,http:{json:async()=>changed},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-10-01Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,139.6);
});
