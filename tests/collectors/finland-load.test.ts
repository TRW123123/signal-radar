import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import collector, { parseTypeHourly, S_LOAD_FI } from '../../src/collectors/blackout-grid-bridge.ts';
const f = JSON.parse(readFileSync(new URL('../fixtures/energy-charts-fi-load-20261215.json', import.meta.url), 'utf8'));
const before=Date.parse('2026-12-15T11:00:00Z');
const hour=before-3600_000;
test('Finnish load uses complete measured quarters only, not the next hour or a null sample', () => {
  assert.deepEqual(parseTypeHourly(f,'Load',before), [{hour,mw:13499.75}]);
  const missing=structuredClone(f); missing.production_types[0].data[2]=null;
  assert.deepEqual(parseTypeHourly(missing,'Load',before),[]);
});
async function collect({fr=true,esError=false,fiError=false, mode='network'}:{fr?:boolean;esError?:boolean;fiError?:boolean;mode?:string}={}) {
  const calls:string[]=[];
  const rte=f.unix_seconds.slice(0,4).map((t:number)=>({date_heure:new Date(t*1000).toISOString().replace('.000Z','Z'),consommation:71000,nucleaire:42000,nature:'Données temps réel'}));
  const result=await collector.collect({now:new Date(before+600_000), key:()=>undefined, log:()=>{},
    http:{mode, hasFixture:(name:string)=>name==='rte/eco2mix-national.json',json:async (url:string) => {
       const u=new URL(url);
       if(u.hostname==='odre.opendatasoft.com')return {results:fr?rte:[]};
       if(u.pathname==='/public_power'){
         const cc=u.searchParams.get('country')!;
         calls.push(cc);
         if((cc==='es'&&esError)||(cc==='fi'&&fiError))throw Error('HTTP 429 example');
         if(cc==='fi') {
           assert.equal(u.searchParams.get('start'),'2026-12-14T23:00Z');
           assert.equal(u.searchParams.get('end'),'2026-12-15T11:00Z');
         }
         return f;
       }
       throw Error('other endpoint intentionally omitted');
    }} as never});
  return {calls, rows:result.observations.filter(x=>x.signalId===S_LOAD_FI), all:result.observations};
}
test('real Finnish hour fits the four-request budget; its metadata cannot add crisis score', async()=>{
 const a=await collect();
 assert.deepEqual(a.calls,['de','es','it','fi']);
 assert.equal(a.rows.length,1); assert.equal(a.rows[0].value,13500);
 assert.equal(a.rows[0].ts,'2026-12-15T10:00:00.000Z');
 const m=collector.signals.find(x=>x.id===S_LOAD_FI)!;
 assert.equal(m.geo?.cc,'FI');assert.equal(m.weight,0); assert.match(m.sourceName!,/Fraunhofer/);
});
test('existing French fallback, limited primary feed and replay take priority', async()=>{
 const a=await collect({fr:false});
 assert.deepEqual(a.calls,['de','fr','es','it']);assert.equal(a.rows.length,0);
 const b=await collect({esError:true});
 assert.deepEqual(b.calls,['de','es','it']);assert.equal(b.rows.length,0);
 const c=await collect({mode:'replay'});
 assert.ok(!c.calls.includes('fi')); assert.equal(c.rows.length,0);
 const d=await collect({fiError:true});
 assert.equal(d.rows.length,0); assert.ok(d.all.some(x=>x.signalId==='blackout.grid.load_fr'));
});
test('a steep Finnish load drop still displays a value but never becomes an anomaly', async () => {
 const { evaluate }=await import('../../src/engine/anomaly.ts');
 const { normalizeSignal }=await import('../../src/core/catalog.ts');
 const { observationWindow }=await import('../../frontend/js/measurement-window.js');
 const m=normalizeSignal(collector.signals.find(x=>x.id===S_LOAD_FI)!);
 const series=Array.from({length:700},(_,i)=>({signalId:S_LOAD_FI,ts:new Date(hour-(699-i)*3600_000).toISOString(),value:i<699?13500+(i%7):8000}));
 const x=evaluate(m,series,before,{z0:2,z1:6});
 assert.equal(x.value,8000);assert.equal(x.fresh,true); assert.equal(x.flagged,false);assert.equal(x.anomaly,0);assert.equal(x.baseline,null);
 assert.equal(evaluate(m,series,before+3*3600_000,{z0:2,z1:6}).fresh,false);
 assert.deepEqual(observationWindow(S_LOAD_FI,hour),{start:hour,end:before});
});
