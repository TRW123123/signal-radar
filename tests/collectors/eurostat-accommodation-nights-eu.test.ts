import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/eurostat-accommodation-nights-eu.ts';
const now=new Date('2026-12-18T01:45:00Z');
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/eu27-accommodation-nights-monthly.json',import.meta.url),'utf8'));
test('real Eurostat EU27 accommodation night counts, not seasonally adjusted or scored',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,33);
 assert.deepEqual(rows.slice(-3).map(x=>[x.meta?.period,x.value]),[['2026-07',479955052],['2026-08',514677464],['2026-09',322645427]]);
 assert.equal(last.meta?.statusFlagProvided,false);
 assert.equal(last.meta?.finalityKnown,false);
 assert.equal(last.meta?.sourceUpdated,'2026-11-30T23:00:00+0100');
 assert.equal(last.meta?.seasonallyAdjusted,false);
 assert.equal(new URL(endpoint(now)).searchParams.get('unit'),'NR');
 assert.equal(collector.signals[0].weight,0);
 assert.equal(collector.signals[0].observationOnly,true);
});
test('rejects changed scope/confidential values, retains actual zero and source flags',()=>{
 const ds=structuredClone(raw);ds.dimension.c_resid.category.index={DOM:0};
 assert.throws(()=>parse(ds,now),/falsche Ausprägung/);
 const m=structuredClone(raw);m.value[30]=null;m.value[31]=0;m.status={31:'p',32:'c'};
 assert.deepEqual(parse(m,now).at(-1)?.meta?.status,'p');
 assert.equal(parse(m,now).at(-1)?.value,0);
 assert.equal(parse(raw,new Date('2026-09-25Z')).at(-1)?.meta?.period,'2026-08');
 m.value[31]=1.25;
 assert.equal(parse(m,now).at(-1)?.meta?.period,'2026-06');
});
test('retains the first capture after a source revision',async()=>{
 const changed=structuredClone(raw);changed.value[32]=400000000;
 const ctx={now,http:{json:async()=>changed},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-09-01Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,514677464);
});
