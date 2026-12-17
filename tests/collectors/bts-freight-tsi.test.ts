import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,endpoint,signalId} from '../../src/collectors/bts-freight-tsi.ts';
const now=new Date('2026-12-17T17:46:00Z');
const rows=JSON.parse(readFileSync(new URL('../../fixtures/bts/freight-tsi-monthly.json',import.meta.url),'utf8'));
test('real BTS table: 38 monthly values, seasonally adjusted estimated input contract',()=>{
 const data=parse(rows,now);
 assert.equal(data.length,38);
 assert.deepEqual(data.slice(-3).map(x=>[x.meta?.period,x.value]),[['2026-08',135.4],['2026-09',138.1],['2026-10',136.4]]);
 assert.equal(data.at(-1)?.meta?.firstRadarCapture,now.toISOString());
 assert.equal(data.at(-1)?.meta?.reference,'monthly average 2000=100');
 assert.equal(new URL(endpoint).searchParams.get('$select'),'obs_date,tsi_freight');
 assert.ok(collector.signals[0].observationOnly&&collector.signals[0].weight===0);
 assert.deepEqual(parse(rows.toReversed(),now),data);
});
test('BTS rejects short-of-lag, wrong field/layout, missing/numeric coercion or duplicate dates',()=>{
 const orig=rows[0];
 for(const r of [{...orig,tsi_freight:null,tsi_passenger:'99.1'},{...orig,tsi_freight:'NaN'},{...orig,tsi_freight:'1.01e2'},{...orig,obs_date:'2026-11-01T00:00:00.000'},{...orig,obs_date:'2026-10-02T00:00:00.000'}])assert.deepEqual(parse([r],now),[]);
 assert.deepEqual(parse([orig,{...orig,tsi_freight:'139.9'}],now),[]);
 assert.throws(()=>parse(Array(39).fill(null),now),/Antwort/);
 assert.equal(parse([orig],new Date('2026-12-01T00:00:00Z')).length,1);
 assert.equal(parse([orig],new Date('2026-11-30T23:59:59Z')).length,0);
});
test('BTS ignores revisions for an already stored month',async()=>{
 const ctx={now,http:{json:async()=>[{...rows[0],tsi_freight:'137.1'},rows[1]]},storedTimes:async(id:string)=>id===signalId?[Date.parse(rows[0].obs_date+'Z')]:[]};
 assert.deepEqual((await collector.collect(ctx as never)).observations.map(o=>o.value),[138.1]);
});
