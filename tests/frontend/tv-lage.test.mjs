import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TV_ORDER, snapshotState, newestSnapshot, topicState, worldState, SNAPSHOT_STALE_MS} from '../../frontend/js/tv-lage.mjs';
const now = Date.parse('2026-12-15T10:00:00Z');
const topic = (id,extra={}) => ({id, title:id, level:0, belowConfidenceFloor:false,coverage:{fresh:3,domainsWithData:2,domainsTotal:2},...extra});
const fresh = (scenarios=TV_ORDER.map(id=>topic(id)),age=0,mode='live') =>
  ({mode,generatedAt:new Date(now-age).toISOString(),scenarios});
test('healthy coverage gives measured state, not a forecast of no crisis',()=>{
  const x = worldState(fresh(),undefined,now);
  assert.equal(x.kurz,'Keine erhöhte Stufe');
  assert.match(x.satz,/7 von 7 Themen bewertet/);
});
test('missing topics and partial coverage stay visible',()=>{
  const x=worldState(fresh([topic('blackout',{coverage:{fresh:2,domainsWithData:1,domainsTotal:2}})]),undefined,now);
  assert.match(x.satz,/6 von 7 Themen nicht bewertbar/);
  assert.match(x.satz,/Teilabdeckung bei 1 Thema/);
});
test('below confidence floor, zero data, null level and unknown statuses never pass as calm',()=>{
  for(const s of [topic('bio',{belowConfidenceFloor:true}),topic('bio',{coverage:{fresh:0,domainsWithData:1}}),
    topic('bio',{level:null}),topic('bio',{belowConfidenceFloor:undefined})])
    assert.equal(topicState(s,'fresh').text,'Zu wenig Daten');
  assert.equal(worldState(fresh([topic('bio',{belowConfidenceFloor:true})]),undefined,now).kurz,'Zu wenig Daten');
});
test('strongest scored anomaly first, weak-coverage alert is suppressed',()=>{
  const s=fresh([topic('cyber',{level:1}),topic('blackout',{level:3}),topic('bio',{level:4,belowConfidenceFloor:true})]);
  const x=worldState(s,undefined,now);
  assert.equal(x.kurz,'Hohe Auffälligkeit');assert.match(x.satz,/^blackout, cyber/);assert.doesNotMatch(x.satz,/bio/);
});
test('3h boundary with stale confirmed signal cannot look like current alarm',()=>{
  const s=fresh([topic('blackout',{level:4})],SNAPSHOT_STALE_MS-1);
  assert.equal(snapshotState(s,now),'fresh');assert.equal(snapshotState(s,now+1),'stale');
  assert.equal(worldState(s,undefined,now+1).kurz,'Kein aktuelles Lagebild');
  assert.equal(topicState(s.scenarios[0],'stale').text,'Letzter Stand');
});
test('invalid, future and demo snapshots cannot supersede a usable candidate',()=>{
  const ok=fresh(undefined,2000);
  assert.equal(newestSnapshot([null,{...ok,generatedAt:'kaputt'},fresh(undefined,-121000),fresh(undefined,0,'demo'),ok],now),ok);
  assert.equal(newestSnapshot([fresh([])],now),null);
  assert.equal(worldState(null,undefined,now).freshness,'missing');
});
