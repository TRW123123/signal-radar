import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readDashboardReserve, validDashboardUpdate } from '../../frontend/js/dashboard-refresh.mjs';

const now=Date.parse('2026-12-18T12:26:00Z');
const stamp='2026-12-18T12:20:25.663Z';
const snap={schema:1,mode:'live',generatedAt:stamp,scenarios:['cyber','war','blackout','ai','finance','nuclear','bio'].map(id=>({id,title:id,domains:[{id:'one',title:'One',signals:[]}]}))};
const body=JSON.stringify(snap);
const marker={schema:1,mode:'live',generatedAt:stamp,snapshotBytes:Buffer.byteLength(body),snapshotSha256:createHash('sha256').update(body).digest('hex')};
function harness(mark=marker, payload=body) {
 const calls:string[]=[];
 return { calls,fetcher:async (url:string)=>{calls.push(url);return new Response(url.includes('freshness')?JSON.stringify(mark):payload);} };
}
test('candidate schema checks all seven topics, capture time, duplicates, live mode and arrays',()=>{
 assert.equal(validDashboardUpdate(snap,now),true);
 assert.equal(validDashboardUpdate({...snap,scenarios:snap.scenarios.slice(0,6)},now),false);
 assert.equal(validDashboardUpdate({...snap,scenarios:[...snap.scenarios,snap.scenarios[0]]},now),false);
 assert.equal(validDashboardUpdate({...snap,mode:'demo'},now),false);
 assert.equal(validDashboardUpdate({...snap,generatedAt:'2026-12-18T12:26:00.001Z'},now),false);
 assert.equal(validDashboardUpdate({...snap,layers:[null]},now),false);
});
test('old, invalid or overlarge mirror metadata never downloads the body',async()=>{
 for(const [m,min] of [[marker,Date.parse(stamp)],[{...marker,snapshotSha256:'nope'},0],[{...marker,snapshotBytes:4000001},0],[{...marker,generatedAt:'2026-12-18T12:27:00Z'},0]] as const){
  const h=harness(m);
  assert.equal(await readDashboardReserve({...h,minimum:min,now}),null);
  assert.equal(h.calls.length,1);
 }
});
test('exact valid mirror or rejection of torn/length/time mismatches',async()=>{
 const h=harness();
 assert.deepEqual(await readDashboardReserve({...h,minimum:0,now}),snap);
 for(const [m,payload] of [[marker,body+' '],[{...marker,snapshotSha256:'0'.repeat(64)},body],[{...marker,generatedAt:'2026-12-18T12:20:26Z'},body]] as const){
  const f=harness(m,payload);
  assert.equal(await readDashboardReserve({...f,minimum:0,now}),null);
  assert.equal(f.calls.length,2);
 }
});
