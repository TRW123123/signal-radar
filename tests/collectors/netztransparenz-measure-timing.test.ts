import test from 'node:test';
import assert from 'node:assert/strict';
import collector, {SIG_EXTRA} from '../../src/collectors/netztransparenz.ts';
import {normalizeSignal} from '../../src/core/catalog.ts';
import {evaluate,SENSITIVITY} from '../../src/engine/anomaly.ts';
const d=normalizeSignal(collector.signals.find(x=>x.id===SIG_EXTRA)!);
const hour=3_600_000, from=Date.parse('2026-12-14T07:00:00Z');
const rows=Array.from({length:32},(_,i)=>({signalId:SIG_EXTRA,ts:new Date(from+i*hour).toISOString(),value:[26,27,28].includes(i)?1000:0}));
const now=(i:number)=>from+i*hour+30*60_000;
test('a later valid zero ends the current measure without deleting the prior episode',()=>{
 const baseline=evaluate({...d,holdHours:12,thresholds:{}},rows,now(31),SENSITIVITY.high);
 assert.equal(baseline.value,0); assert.ok((baseline.z??0)>1e11);
 const fixed=evaluate(d,rows,now(31),SENSITIVITY.high);
 assert.equal(fixed.value,0); assert.equal(fixed.z,0); assert.equal(fixed.flagged,false); assert.equal(fixed.anomaly,0);
 const peak=evaluate(d,rows,now(28),SENSITIVITY.high);
 assert.equal(peak.value,1000); assert.equal(peak.z,10); assert.equal(peak.flagged,true); assert.equal(peak.anomaly,1);
});
test('a newer absent reading does not masquerade as zero; the observed real peak simply becomes stale',()=>{
 const x=evaluate(d,rows.slice(0,29),now(34),SENSITIVITY.high);
 assert.equal(x.value,1000); assert.equal(x.fresh,false); assert.equal(x.flagged,false); assert.equal(x.anomaly,0);
});
