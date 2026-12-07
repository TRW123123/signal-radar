import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSignal } from '../../src/core/catalog.ts';
import { scoreScenario } from '../../src/engine/score.ts';
import { historyTimeline } from '../../frontend/js/signal-history.js';

const start=Date.parse('2026-12-07T08:00:00Z'), now=start+2000;
const id='example.data.test', scenario={id:'example',order:1,title:'Example',question:'?',tagline:'',domains:{data:{title:'Data',weight:1}}};
const times=[start,start+250,start+1800];
const signal={spark:[1,4,3],sparkStart:new Date(start).toISOString(),sparkEnd:new Date(times.at(-1)!).toISOString(),sparkDeltasMs:[250,1550]};

test('history follows exact uneven timing; older or broken snapshots never invent timestamps',()=>{
 const t=historyTimeline(signal,3)!;
 assert.deepEqual(t.times,times);
 assert.deepEqual(t.positions,[0,250/1800,1]);
 assert.equal(historyTimeline({...signal,sparkDeltasMs:undefined},3),null);
 assert.equal(historyTimeline({...signal,sparkDeltasMs:[250,1000]},3),null);
 assert.equal(historyTimeline({...signal,sparkDeltasMs:[250,0]},3),null);
 assert.equal(historyTimeline({...signal,sparkDeltasMs:['250',1550]},3),null);
 assert.equal(historyTimeline({...signal,spark:[1,NaN,3]},2),null);
 assert.equal(historyTimeline({...signal,sparkStart:'bad'},3),null);
});

test('scoring serializes only real observed timestamps, excluding future points; timing aligned with values',()=>{
 const def=normalizeSignal({id,name:'Sample',scenarios:['example'],domain:'data',status:'active'});
 const rows=[...times,now+1].map((t,i)=>({signalId:id,ts:new Date(t).toISOString(),value:[1,4,3,2000][i]})).reverse();
 const s=scoreScenario({now,sensitivity:'high',scenario,signals:[def],series:new Map([[id,rows]]),rules:[]}).domains[0].signals[0];
 assert.deepEqual(s.spark,signal.spark);
 assert.deepEqual(s.sparkDeltasMs,signal.sparkDeltasMs);
 assert.deepEqual(historyTimeline(s,s.spark.length)?.times,times);
});
