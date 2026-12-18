import test from 'node:test';
import assert from 'node:assert/strict';
import collector from '../../src/collectors/mempool-space.ts';
import { scoreScenario } from '../../src/engine/score.ts';
import {regionFeed} from '../../frontend/js/region-feed.mjs';
import {readFileSync} from 'node:fs';
test('large Bitcoin queue and recommended fee retain measurements without contributing to Cyber',()=>{
 const now=new Date('2026-12-18T11:28:20.958Z');
 const signals=collector.signals.map(s=>({...s,status:'active' as const}));
 const ids=signals.map(s=>s.id);
 const series=new Map(signals.map(s=>[s.id,Array.from({length:60},(_,i)=>({signalId:s.id,ts:new Date(now.getTime()-(60-i)*900000).toISOString(),value:i===59?500:5}))]));
 const scenario={id:'finance',order:1,title:'Finance',question:'?',tagline:'',domains:{crypto:{title:'Krypto',plain:'',weight:1}}};
 const result=scoreScenario({scenario,signals,series,now,sensitivity:'high',rules:[]});
 assert.equal(result.score,0); assert.equal(result.level,0); assert.equal(result.activeDomains,0);
 assert.equal(result.coverage.domainsWithData,0); assert.equal(result.anomalies.length,0);
 const rows=result.domains[0].signals;
 assert.deepEqual(rows.map(x=>[x.value,x.z,x.anomaly,x.contribution,x.fresh]),[[500,null,0,0,true],[500,null,0,0,true]]);
 assert.deepEqual(regionFeed(rows,'global',now.toISOString(),now.getTime()).rows,[]);
 const cyber=scoreScenario({scenario:{...scenario,id:'cyber'},signals,series,now,sensitivity:'high',rules:[]});
 assert.equal(cyber.coverage.fresh,0); assert.equal(cyber.coverage.active,0); assert.deepEqual(cyber.anomalies,[]);
 const defs=JSON.parse(readFileSync('catalog/signals/finance.json','utf8'));
 for(const id of ids){const def=defs.find(x=>x.id===id);assert.equal(def.weight,0);assert.equal(def.observationOnly,true);assert.deepEqual(def.scenarios,['finance']);assert.equal(def.plain,signals.find(x=>x.id===id)?.plain);}
});
