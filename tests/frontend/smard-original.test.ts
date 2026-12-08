import test from 'node:test';
import assert from 'node:assert/strict';
import { SMARD_PREFIX, smardWeek, latestSmardHour, fetchOriginalSmard } from '../../frontend/js/smard-original.js';
const at=Date.parse('2026-12-08T09:46:00Z');
const h=3600_000;
const start=1796598000000;

test('SMARD week keys use Berlin midnight even when the week contains a DST change',()=>{
  assert.equal(smardWeek(at),start);
  assert.equal(new Date(smardWeek(Date.parse('2026-10-25T18:00Z'))!).toISOString(),'2026-10-18T22:00:00.000Z');
  assert.equal(new Date(smardWeek(Date.parse('2026-10-26T18:00Z'))!).toISOString(),'2026-10-25T23:00:00.000Z');
  assert.equal(new Date(smardWeek(Date.parse('2026-03-30T18:00Z'),1)!).toISOString(),'2026-03-22T23:00:00.000Z');
});
test('newest complete positive published hour wins; null, duplicate conflict and future are not values',()=>{
  const hr=Date.parse('2026-12-08T07:00Z');
  assert.deepEqual(latestSmardHour({series:[[hr,75079.62],[hr+h,42],[hr+h,43],
    [hr+2*h,42],[hr+h/2,80],[hr,75079.62],[hr-h,null],[start-h,88]]},start,at,at),{ts:hr,end:hr+h,mw:75079.62});
  assert.equal(latestSmardHour({series:[[hr,0],[hr+h,null]]},start,at,at),null);
});
test('only fixed public paths, credential-free, no referrer; week rollover gets one bounded fallback',async()=>{
  const now=start+h/2, prev=smardWeek(now,1)!;
  const calls:string[]=[];
  const reading=await fetchOriginalSmard({now,fetcher:async(url:string,opts:RequestInit)=>{
    calls.push(url); assert.equal(opts.credentials,'omit'); assert.equal(opts.referrerPolicy,'no-referrer'); assert.equal(opts.redirect,'error');
    return Response.json({series:[[start-h,50000]]});
  }});
  assert.deepEqual(calls,[SMARD_PREFIX+`410_DE_hour_${prev}.json`]);
  assert.deepEqual(reading,{ts:start-h,end:start,mw:50000});
  const large=await fetchOriginalSmard({now:at,fetcher:async()=>new Response(' '.repeat(25000),{headers:{'content-type':'application/json'}})});
  assert.equal(large,null);
});
