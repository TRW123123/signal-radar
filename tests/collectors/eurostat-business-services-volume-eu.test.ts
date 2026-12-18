import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/eurostat-business-services-volume-eu.ts';
const now=new Date('2026-12-18T00:45:00Z');
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/eu27-business-services-volume-monthly.json',import.meta.url),'utf8'));
test('real Eurostat EU27 business services production reports September and imputation, never missing October',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,33);
 assert.deepEqual(rows.slice(-3).map(x=>[x.meta?.period,x.value]),[['2026-07',119.4],['2026-08',119.7],['2026-09',119.9]]);
 assert.equal(last.meta?.status,'i');
 assert.equal(last.meta?.finalityKnown,false);
 assert.equal(last.meta?.sourceUpdated,'2026-12-17T11:00:00+0100');
 assert.equal(last.meta?.firstEligibleRadarCapture,now.toISOString());
 assert.equal(new URL(endpoint(now)).searchParams.get('indic_bt'),'PRD');
 assert.equal(collector.signals[0].weight,0);
 assert.equal(collector.signals[0].observationOnly,true);
});
test('business services fails closed on a different aggregate; preserves flags and ignores a future month',()=>{
 const ds=structuredClone(raw);ds.dimension.nace_r2.category.index={J:0};
 assert.throws(()=>parse(ds,now),/falsche Ausprägung/);
 const m=structuredClone(raw);m.value[31]=null;m.value[33]=128;m.status={32:'c',33:'p'};
 assert.equal(parse(m,new Date('2026-11-25Z')).at(-1)?.meta?.status,'p');
 assert.equal(parse(m,new Date('2026-09-25Z')).at(-1)?.meta?.period,'2026-07');
 const reorder=structuredClone(raw);reorder.id.reverse();reorder.size.reverse();
 assert.deepEqual(parse(reorder,now),parse(raw,now));
});
test('source revisions never replace an already stored month',async()=>{
 const changed=structuredClone(raw);changed.value[32]=125.7;
 const ctx={now,http:{json:async()=>changed},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-09-01Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,119.7);
});
