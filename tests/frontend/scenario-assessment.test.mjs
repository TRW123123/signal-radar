import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { scenarioAssessment, assessmentExplanation } from '../../frontend/js/scenario-assessment.mjs';

const ids=['cyber','war','blackout','ai','finance','nuclear','bio'];
const t=Date.parse('2026-12-18T11:30:00Z');
const iso=n=>new Date(n).toISOString();
const snapshot={schema:1,mode:'live',generatedAt:iso(t)};
const scenario=(id,n=3,level=0)=>({id,level,levelLabel:'Ruhig',verdict:'Messwerte im normalen Bereich.',confidence:0.35,belowConfidenceFloor:false,coverage:{domainsWithData:n,domainsTotal:7},activeDomains:0,domains:Array.from({length:7},(_,i)=>({id:'d'+i,signals:[{status:'active',evidenceClass:'A',fresh:i<n,baseline:{n:20},value:i===0?0:12,ts:iso(t-60000),freshUntilMs:t+180000}]}))});

test('all seven use comparable per-source data and the existing confidence gate, not anomaly count',()=>{
 for(const id of ids){
  const fresh=scenario(id);
  assert.equal(scenarioAssessment(snapshot,fresh,t).state,'assessed',id);
  assert.equal(scenarioAssessment(snapshot,scenario(id,2),t).state,'limited',id);
  assert.equal(scenarioAssessment(snapshot,{...fresh,belowConfidenceFloor:true},t).state,'limited',id);
  assert.equal(scenarioAssessment(snapshot,{...fresh,coverage:{domainsWithData:0}},t).state,'limited',id);
  assert.equal(scenarioAssessment(snapshot,fresh,t+180000).state,'assessed',id);
  assert.equal(scenarioAssessment(snapshot,fresh,t+180001).state,'limited',id);
 }
});

test('missing, future, observation-only and source-expired cannot stand in for observed zero',()=>{
 for(const patch of [{value:null},{value:undefined},{ts:iso(t+1)},{baseline:null},{freshUntilMs:t-1},{freshUntilMs:undefined},{evidenceClass:'D'},{status:'planned'}]){
  const sc=scenario('blackout');
  Object.assign(sc.domains[0].signals[0],patch);
  const a=scenarioAssessment(snapshot,sc,t);
  assert.equal(a.comparable,2);assert.equal(a.state,'limited');
 }
 assert.equal(scenarioAssessment(snapshot,scenario('blackout'),t).nextChangeAt,t+180001);
});

test('same snapshot crosses current/delayed boundary, alert level remains a recorded observation',()=>{
 const sc=scenario('finance',3,2);
 for(const d of sc.domains) for(const r of d.signals)r.freshUntilMs=t+6e6;
 assert.equal(scenarioAssessment(snapshot,sc,t+3600000-1).state,'assessed');
 assert.deepEqual(scenarioAssessment(snapshot,sc,t+3600000),{state:'not-current',capturedLevel:2,comparable:0,nextChangeAt:t+10800000});
 assert.equal(scenarioAssessment({ ...snapshot,mode:'demo' },sc,t).capturedLevel,null);
 assert.equal(scenarioAssessment(snapshot,sc,t-1).nextChangeAt,t);
 assert.match(assessmentExplanation(scenarioAssessment(snapshot,sc,t+3600000),'de').title,/Keine belastbare Aussage/);
});

test('actual main render removes reassuring headings/levels only when needed and does not hide stored alerts',()=>{
 const app=readFileSync('frontend/app.js','utf8');
 const block=app.slice(app.indexOf('function renderVerdictAndTopAnoms'),app.indexOf('function renderRegionFeed'));
 const testView=(sc,now,which=sc.id)=>{
  const snap={...snapshot,scenarios:[sc]};const dom={};
  const context={state:{snapshot:snap,lang:'de',selectedScenario:which},Date,Math,
   updateScenarioTabAssessments:()=>new Map([[sc.id,scenarioAssessment(snap,sc,now)]]),
   assessmentExplanation,scenTitle:s=>s.id,levelLabelFor:s=>s.levelLabel,t:s=>s==='lvl'?'STUFE':s,
   $:k=>dom[k]??=( {} ),document:{querySelectorAll:()=>[]},renderRegionFeed(){}};
  runInNewContext(block+'\nrenderVerdictAndTopAnoms()',context);return dom;
 };
 const get=(dom,k)=>dom[k].textContent;
 for(const id of ids){
  const healthy=testView(scenario(id),t);
  assert.match(get(healthy,'verdict-title'),/Ruhig/);assert.match(get(healthy,'verdict-level-chip'),/STUFE 0/);
  const unassessed=testView(scenario(id,2),t);
  assert.match(get(unassessed,'verdict-title'),/Keine belastbare Aussage/);
  assert.doesNotMatch(get(unassessed,'verdict-text'),/normalen Bereich/);
  assert.equal(get(unassessed,'verdict-level-chip'),'NICHT BEWERTET');
 }
 const alert={...scenario('ai',3,2),levelLabel:'Mehrere Auffälligkeiten',verdict:'Abweichungen in mehreren Bereichen.'};
 const freshAlert=testView(alert,t);
 assert.match(get(freshAlert,'verdict-title'),/Mehrere Auffälligkeiten/);assert.match(get(freshAlert,'verdict-level-chip'),/STUFE 2/);
 for(const view of [testView(alert,t+3600000),testView(alert,t+3600000,'all')]){
  assert.match(get(view,'verdict-text'),/L2/);
  assert.match(get(view,'verdict-title'),/Keine belastbare Aussage/);
  assert.match(get(view,'verdict-level-chip'),/LETZTER STAND/);
 }
});
