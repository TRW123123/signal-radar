import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/eurostat-municipal-waste-eu.ts';
const now=new Date('2026-12-17T19:16:00Z');
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/eu27-municipal-waste-per-capita.json',import.meta.url),'utf8'));
test('real Eurostat waste generation rate; years and imputation remain explicit',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,9);
 assert.deepEqual(rows.slice(-4).map(x=>[x.meta?.period,x.value]),[['2021',534],['2022',514],['2023',510],['2024',513]]);
 assert.equal(last.ts,'2024-12-31T00:00:00.000Z');
 assert.equal(last.meta?.status,'i');
 assert.equal(last.meta?.sourceImputed,true);
 assert.equal(rows.at(-2)?.meta?.sourceImputed,false);
 assert.equal(last.meta?.sourceUpdated,'2026-10-15T11:00:00+0200');
 assert.equal(new URL(endpoint(now)).searchParams.get('wst_oper'),'GEN');
 assert.equal(collector.signals[0].weight,0);
});
test('waste rejects treatment/tonnes, suppressed and incomplete years, retains flag combinations',()=>{
 const ds=structuredClone(raw);ds.dimension.wst_oper.category.index={RCY:0};
 assert.throws(()=>parse(ds,now),/falsche Ausprägung/);
 const j=structuredClone(raw);j.value[6]=null;j.status={7:'c',8:'ip'};
 assert.deepEqual(parse(j,now).slice(-1).map(x=>[x.meta?.period,x.meta?.status,x.meta?.sourceImputed]),[['2024','ip',true]]);
 assert.equal(parse(raw,new Date('2025-12-31T23:59:59Z')).at(-1)?.meta?.period,'2023');
 assert.equal(parse(raw,new Date('2026-01-01T00:00:00Z')).at(-1)?.meta?.period,'2024');
});
test('waste does not overwrite the recorded source vintage',async()=>{
 const changed=structuredClone(raw);changed.value[8]=517;
 const ctx={now,http:{json:async()=>changed},storedTimes:async(i:string)=>i===signalId?[Date.parse('2024-12-31Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,510);
});
