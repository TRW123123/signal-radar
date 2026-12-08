import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RTE_NATIONAL_ENDPOINT, RTE_NATIONAL_QUERY, parseRteOriginal, fetchRteOriginal } from '../../frontend/js/rte-original.js';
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
