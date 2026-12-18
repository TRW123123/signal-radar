import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TV_ORDER, snapshotState, newestSnapshot, topicState, worldState, SNAPSHOT_STALE_MS} from '../../frontend/js/tv-lage.mjs';
const now = Date.parse('2026-12-15T10:00:00Z');
const reading = {status:'active',fresh:true,baseline:{center:0},evidenceClass:'A',value:0,ts:new Date(now-3600001).toISOString(),freshUntilMs:now+60000};
const domain = (extra={}) => ({signals:[{...reading,...extra}]});
const topic = (id,extra={}) => ({id, title:id, level:0, confidence:.8, belowConfidenceFloor:false,coverage:{fresh:3,domainsWithData:3,domainsTotal:3},domains:[domain(),domain(),domain()],...extra});
const fresh = (scenarios=TV_ORDER.map(id=>topic(id)),age=0,mode='live') =>
  ({mode,generatedAt:new Date(now-age).toISOString(),scenarios});
test('healthy coverage including observed zero gives measured state, not a forecast of no crisis',()=>{
  const x = worldState(fresh(),undefined,now);
  assert.equal(x.kurz,'Keine erhöhte Stufe');
  assert.match(x.satz,/7 von 7 Themen bewertet/);
});
test('missing topics and partial coverage never yield a green summary',()=>{
  const x=worldState(fresh([topic('blackout',{coverage:{domainsWithData:3,domainsTotal:4}})]),undefined,now);
  assert.equal(x.klasse,'grau');
  assert.match(x.satz,/6 von 7 Themen nicht bewertbar/);
  assert.match(x.satz,/Teilabdeckung bei 1 Thema/);
  assert.match(x.satz,/keine Entwarnung/);
});
test('low confidence, null, context, missing or asynchronous rows never pass as calm',()=>{
  for(const s of [topic('bio',{belowConfidenceFloor:true}),topic('bio',{coverage:{domainsWithData:1}}),
    topic('bio',{level:null}),topic('bio',{confidence:undefined}),
    ...[{baseline:null},{value:null},{evidenceClass:'C'},{ts:new Date(now+1).toISOString()},{freshUntilMs:now-1}].map(m=>topic('bio',{domains:[domain(),domain(),domain(m)]}))]) {
    assert.equal(topicState(fresh([s]),s,now).text,'Keine belastbare Aussage');
  }
  assert.equal(worldState(fresh([topic('bio',{belowConfidenceFloor:true})]),undefined,now).kurz,'Zu wenig Daten');
});
test('genuine alert order is unchanged, unqualified alert preserved only as last recorded level',()=>{
  const s=fresh([topic('cyber',{level:1}),topic('blackout',{level:3}),topic('bio',{level:4,belowConfidenceFloor:true})]);
  const x=worldState(s,undefined,now);
  assert.equal(x.kurz,'Hohe Auffälligkeit');assert.match(x.satz,/^blackout, cyber/);
  assert.match(x.satz,/nicht aktuell bewertet\): bio, Stufe 4/);
});
test('60-minute boundary stales the public assessment without dropping the historical alert',()=>{
  const s=fresh([topic('blackout',{level:4})],SNAPSHOT_STALE_MS-1);
  assert.equal(snapshotState(s,now),'fresh');assert.equal(snapshotState(s,now+1),'stale');
  const x=worldState(s,undefined,now+1);
  assert.equal(x.kurz,'Kein aktuelles Lagebild');assert.equal(x.klasse,'grau');
  assert.match(topicState(s,s.scenarios[0],now+1).text,/Keine belastbare Aussage.*Stufe 4/);
});
test('a topic expires while the snapshot age is still fresh',()=>{
  const s=fresh([topic('blackout',{level:1})]);
  assert.equal(worldState(s,undefined,now).nextChangeAt,now+60001);
  const x=worldState(s,undefined,now+60001);
  assert.equal(x.freshness,'fresh');assert.equal(x.klasse,'grau');assert.match(x.satz,/blackout, Stufe 1/);
});
test('invalid, future and demo snapshots cannot supersede a usable candidate',()=>{
  const ok=fresh(undefined,2000);
  assert.equal(newestSnapshot([null,{...ok,generatedAt:'kaputt'},fresh(undefined,-1),fresh(undefined,0,'demo'),ok],now),ok);
  assert.equal(newestSnapshot([fresh([])],now),null);
  assert.equal(worldState(null,undefined,now).freshness,'missing');
});
