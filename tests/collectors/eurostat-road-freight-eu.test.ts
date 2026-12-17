import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/eurostat-road-freight-eu.ts';
const now=new Date('2026-12-17T18:46:00Z');
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/eu27-road-freight-quarterly.json',import.meta.url),'utf8'));
test('real Eurostat quarterly total, published coverage and timestamp distinction',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,21);
 assert.deepEqual(rows.slice(-5).map(x=>[x.meta?.period,x.value]),[['2025-Q1',477336],['2025-Q2',475485],['2025-Q3',459289],['2025-Q4',473918],['2026-Q1',467690]]);
 assert.equal(last.ts,'2026-03-31T00:00:00.000Z');
 assert.equal(last.meta?.excludesMalta,true);
 assert.equal(last.meta?.seasonallyAdjusted,false);
 assert.equal(last.meta?.sourceUpdated,'2026-10-29T23:00:00+0100');
 assert.equal(last.meta?.firstEligibleRadarCapture,now.toISOString());
 assert.equal(new URL(endpoint(now)).searchParams.get('tra_oper'),'TOTAL');
 assert.equal(collector.signals[0].weight,0);
});
test('road freight rejects other units and statuses, preserves provisional flags and five-month lag',()=>{
 const ds=structuredClone(raw);ds.dimension.unit.category.index={THS_T:0};
 assert.throws(()=>parse(ds,now),/falsche Ausprägung/);
 const j=structuredClone(raw);j.value[18]=null;j.status={19:'c',20:'p'};
 assert.deepEqual(parse(j,now).slice(-1).map(x=>[x.meta?.period,x.meta?.status]),[['2026-Q1','p']]);
 assert.equal(parse(raw,new Date('2026-08-31T23:59:59Z')).at(-1)?.meta?.period,'2025-Q4');
 assert.equal(parse(raw,new Date('2026-09-01T00:00:00Z')).at(-1)?.meta?.period,'2026-Q1');
 const malformed=structuredClone(raw);malformed.dimension.time.category.index['2026-Q2']=20;
 assert.throws(()=>parse(malformed,now),/Zeitdimension/);
});
test('road freight keeps the first capture of a revised quarter',async()=>{
 const changed=structuredClone(raw);changed.value[20]=467700;
 const ctx={now,http:{json:async()=>changed},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-03-31Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,473918);
});
