import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import c,{parse,signalId,endpoint} from '../../src/collectors/eurostat-construction-volume.ts';
const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/sts-copr-m-de-fr.json',import.meta.url),'utf8'));
const now=new Date('2026-12-17T23:15Z');
test('real DE and FR construction output monthly, index per country',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,68);
 assert.deepEqual(['DE','FR'].map(g=>rows.filter(r=>r.signalId===signalId(g)).slice(-2).map(o=>[o.meta?.period,o.value])),[[['2026-09',92],['2026-10',90.9]],[['2026-09',88],['2026-10',87.3]]]);
 assert.equal(rows.at(-1)?.meta?.statusFlagProvided,false);
 assert.equal(rows.at(-1)?.meta?.sourceUpdated,'2026-12-17T11:00:00+0100');
 assert.deepEqual(new URL(endpoint(now)).searchParams.getAll('geo'),['DE','FR']);
 assert.equal(c.signals.every(s=>s.weight===0&&s.observationOnly===true),true);
});
test('reject other sectors, never substitute missing or confidential points',()=>{
 const diff=structuredClone(raw);diff.dimension.nace_r2.category.index={'B-D':0};assert.throws(()=>parse(diff,now));
 const gaps=structuredClone(raw); delete gaps.value[33];gaps.status={67:'c',66:'p'};
 const rows=parse(gaps,now);assert.equal(rows.length,66);
 assert.equal(rows.filter(o=>o.signalId===signalId('FR')).at(-1)?.meta?.status,'p');
});
test('first capture is not silently revised',async()=>{
 const change=structuredClone(raw);change.value[33]=91.4;
 const result=await c.collect({now,http:{json:async()=>change},storedTimes:async(i:string)=>i===signalId('DE')?[Date.parse('2026-10-01Z')]:[]} as never);
 assert.equal(result.observations.filter(o=>o.signalId===signalId('DE')).at(-1)?.meta?.period,'2026-09');
});
