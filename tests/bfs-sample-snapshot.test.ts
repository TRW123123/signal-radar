import {test} from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSignal } from '../src/core/catalog.ts';
import { buildSnapshot } from '../src/pipeline/snapshot.ts';
import type {Store} from '../src/core/store.ts';

test('BfS denominator is allowlisted, matched to the exact observation and independent of scores',async()=>{
 const ids=['nuclear.radiation.bfs_stations_above_normal','nuclear.radiation.bfs_median_dose_rate','nuclear.radiation.other'];
 const now = new Date('2026-12-18T14:19:10.934Z'), ts='2026-12-18T13:00:00.000Z';
 const catalog={scenarios:[{id:'nuclear',order:1,title:'Example',question:'?',tagline:'',domains:{radiation:{title:'Radiation',weight:1}}}],
  signals:ids.map(id=>normalizeSignal({id,scenarios:['nuclear'],domain:'radiation',name:id,evidenceClass:'A',direction:'up',kind:'gauge',weight:1,
   manipulability:'low',status:'active',intervalMinutes:60,maxAgeHours:2,baseline:{method:'fixed',fixed:{center:0,scale:1}}})),rules:[]};
 const run=(ns:unknown[],time=now,value=0)=>buildSnapshot(catalog,{
  async read(id){const i=ids.indexOf(id);return [
   {signalId:id,ts:'2026-12-18T12:00:00.000Z',value:1,meta:{stations:15}},
   {signalId:id,ts,value:i===0?value:1,meta:{stations:ns[i],privateLabel:'never export'}},
   {signalId:id,ts:'2026-12-19T13:00:00.000Z',value:1,meta:{stations:15}},
  ];}, async append(){throw Error('read only');}, async getJson(){return null;}, async setJson(){throw Error('read only');}
 } as Store,{now:time,sensitivity:'high',mode:'live',historyDays:0});
 const get=(s:Awaited<ReturnType<typeof run>>,id:string)=>s.scenarios[0].domains[0].signals.find(x=>x.id===id)!;
 const active=await run([14,13,14]);
 assert.deepEqual(get(active,ids[0]).bfsSample,{measured:14,target:15});
 assert.deepEqual(get(active,ids[1]).bfsSample,{measured:13,target:15});
 assert.equal(get(active,ids[2]).bfsSample,undefined);
 assert.ok(!JSON.stringify(active).includes('privateLabel'));
 for(const invalid of [undefined,null,9,16,14.2,'14']){
  const bad=await run([invalid,null,14]);assert.equal(get(bad,ids[0]).bfsSample,undefined);assert.equal(get(bad,ids[1]).bfsSample,undefined);
  const omit=(key:string,v:unknown)=>key==='bfsSample'?undefined:v;
  assert.equal(JSON.stringify(active,omit),JSON.stringify(bad,omit));
 }
 assert.equal(get(await run([14,14,14],now,15),ids[0]).bfsSample,undefined);
 const stale=get(await run([14,14,14],new Date('2026-12-18T17:00:00Z')),ids[0]);
 assert.equal(stale.fresh,false);assert.deepEqual(stale.bfsSample,{measured:14,target:15});
});
