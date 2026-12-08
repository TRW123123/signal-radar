import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RTE_NATIONAL_ENDPOINT, RTE_NATIONAL_QUERY, parseRteOriginal, fetchRteOriginal, rtePreviousWeekSlot, fetchRtePreviousWeek } from '../../frontend/js/rte-original.js';
const hour=3600_000, now=Date.parse('2026-12-08T16:17:22Z');
const obs={date_heure:'2026-12-08T16:00:00+00:00',consommation:76109};
const body={total_count:42,results:[obs]};
test('RTE operator point has explicit UTC time, positive actual national demand, and no inferred hour interval',()=>{
 assert.deepEqual(parseRteOriginal(body,now),{ts:Date.parse(obs.date_heure),mw:76109,old:false});
 assert.ok(parseRteOriginal(body,now+2*hour)?.old);
 assert.equal(parseRteOriginal(body,now+49*hour),null);
 assert.deepEqual(parseRteOriginal({results:[{...obs,date_heure:'2026-12-08T17:00:00+01:00'}]},now),parseRteOriginal(body,now));
 for(const row of [{...obs,consommation:null},{...obs,consommation:0},{...obs,consommation:'76109'},
  {...obs,date_heure:'2026-12-08T16:00:00'},{...obs,date_heure:'2026-12-08T16:03:00Z'},{...obs,date_heure:'2026-12-08T16:30:00Z'},
  {date_heure:obs.date_heure,prevision_j:76109}]){
  assert.equal(parseRteOriginal({results:[row]},now),null);
 }
 assert.equal(parseRteOriginal({results:[obs,obs]},now),null);
});
test('one bounded keyless national call and safe errors, no availability inferred from failure',async()=>{
 const url=new URL(RTE_NATIONAL_QUERY);
 assert.equal(url.origin+url.pathname,RTE_NATIONAL_ENDPOINT);
 assert.equal(url.searchParams.get('select'),'date_heure,consommation');
 assert.equal(url.searchParams.get('limit'),'1');
 assert.equal(url.searchParams.get('where'),'consommation is not null');
 let n=0;
 const r=await fetchRteOriginal({now,fetcher:async(u:string,o:RequestInit)=>{
  n++; assert.equal(u,RTE_NATIONAL_QUERY);
  assert.equal(o.credentials,'omit');assert.equal(o.referrerPolicy,'no-referrer');assert.equal(o.redirect,'error');
  return Response.json(body);
 }});
 assert.equal(n,1);assert.equal(r?.mw,76109);
 for (const res of [new Response('bad',{status:429}),new Response(' '.repeat(4100),{headers:{'content-type':'application/json'}}),
 new Response(JSON.stringify(body),{headers:{'content-type':'text/html'}})]) assert.equal(await fetchRteOriginal({now,fetcher:async()=>res}),null);
});

test('week comparison requires the exact same Paris clock time, skips offset transitions or folds',()=>{
 const t=(s:string)=>Date.parse(s);
 assert.equal(rtePreviousWeekSlot(t('2026-12-08T16:00:00Z')),t('2026-12-01T16:00:00Z'));
 assert.equal(rtePreviousWeekSlot(t('2026-10-27T09:00:00Z')),null);
 assert.equal(rtePreviousWeekSlot(t('2026-03-31T08:00:00Z')),null);
 assert.equal(rtePreviousWeekSlot(t('2026-10-25T00:30:00Z')),null);
 assert.equal(rtePreviousWeekSlot(t('2026-10-25T01:30:00Z')),null);
 assert.equal(rtePreviousWeekSlot(t('2026-11-01T01:30:00Z')),null);
 assert.equal(rtePreviousWeekSlot(NaN),null);
});
test('one additional national query, then a point-to-point percentage; stale or invalid baseline gives no comparison',async()=>{
 const reading=parseRteOriginal(body,now)!;
 const prev={date_heure:'2026-12-01T16:00:00+00:00',consommation:70000};
 let calls=0;
 const r=await fetchRtePreviousWeek(reading,{now,fetcher:async(u:string,o:RequestInit)=>{
  calls++; const url=new URL(u);
  assert.equal(url.origin+url.pathname,RTE_NATIONAL_ENDPOINT);
  assert.equal(url.searchParams.get('where'),"consommation is not null and date_heure = date'2026-12-01T16:00:00Z'");
  assert.equal(url.searchParams.get('select'),'date_heure,consommation');
  assert.equal(url.searchParams.get('limit'),'2');
  assert.equal(o.credentials,'omit'); assert.equal(o.referrerPolicy,'no-referrer');
  return Response.json({total_count:1,results:[prev]});
 }});
 assert.equal(calls,1); assert.equal(r?.previous.mw,70000); assert.ok(Math.abs((r?.delta??0)-8.7271)<0.001);
 const noCall=async()=>{ calls++;throw Error('must not fetch') };
 assert.equal(await fetchRtePreviousWeek(reading,{now:now+2*hour,fetcher:noCall}),null);
 assert.equal(await fetchRtePreviousWeek({...reading,old:true},{now,fetcher:noCall}),null);
 assert.equal(calls,1);
 for(const payload of [{total_count:0,results:[]},{total_count:2,results:[prev]},
  {total_count:1,results:[prev,prev]}, {total_count:1,results:[{...prev,date_heure:'2026-12-01T16:15:00Z'}]},
  {total_count:1,results:[{...prev,consommation:0}]}]){
   assert.equal(await fetchRtePreviousWeek(reading,{now,fetcher:async()=>Response.json(payload)}),null);
 }
});
