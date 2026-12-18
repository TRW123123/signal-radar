import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenarioAssessment,nuclearScope} from '../../frontend/js/scenario-assessment.mjs';
const date='2026-12-18T15:53:23.536Z', now=Date.parse(date)+22*60000,snap={mode:'live',generatedAt:date};
const row={status:'active',fresh:true,baseline:{center:0},evidenceClass:'A',value:0,ts:date,freshUntilMs:now+30000};
const dom=(id,signals=[row])=>({id,signals});
const a={id:'nuclear',level:0,confidence:1,coverage:{domainsWithData:4},domains:[dom('radiation',[{...row,id:'nuclear.radiation.bfs_median_dose_rate'}]),dom('markets'),dom('military'),dom('seismic'),dom('plants',[]),dom('alerts',[])]};
test('measured zero stays L0, missing direct categories are not an all-clear',()=>{
 const s=scenarioAssessment(snap,a,now);assert.equal(s.state,'assessed');assert.equal(s.capturedLevel,0);
 const d=nuclearScope(snap,a,s,'de',now);assert.match(d.title,/verglichenen Messwerten/);assert.match(d.text,/Kraftwerksdaten. Amtliche Meldungen fließen nicht in die Messwertung ein/);assert.doesNotMatch(d.text,/Messwerte: Strahlung/);assert.match(d.text,/BfS-Stichprobe erlaubt keine Aussage über andere Regionen/);
});
test('genuine alert, healthy direct coverage, unrelated topics, and stale snapshot keep their own rules',()=>{
 const b={...a,level:2};assert.equal(nuclearScope(snap,b,scenarioAssessment(snap,b,now),'de',now).title,null);
 const c={...a,domains:[...a.domains.slice(0,4),dom('plants'),dom('alerts',[{...row,evidenceClass:'C',baseline:null}])]};
 assert.equal(nuclearScope(snap,c,scenarioAssessment(snap,c,now),'de',now),null);
 assert.equal(nuclearScope(snap,{...a,id:'finance'},scenarioAssessment(snap,a,now),'de',now),null);
 assert.equal(nuclearScope(snap,a,scenarioAssessment(snap,a,Date.parse(date)+3600000),'de',Date.parse(date)+3600000),null);
});

test('official Class C references are kept separate, never reported as missing quantitative observations',()=>{
 const fixture={...a,context:[{domain:'alerts',evidenceClass:'C',title:'Official reference'}],
   domains:[...a.domains.filter(d=>d.id!=='alerts'),dom('alerts',[{...row,evidenceClass:'C',baseline:null}])]};
 const a0=scenarioAssessment(snap,a,now),a1=scenarioAssessment(snap,fixture,now);
 assert.deepEqual(a0,a1);
 const result=nuclearScope(snap,fixture,a1,'de',now);
 assert.match(result.text,/Messwerte: Kraftwerksdaten\. Amtliche Meldungen fließen nicht in die Messwertung ein/);
 assert.equal(result.text.includes('Kraftwerksdaten, amtliche Warnmeldungen'),false);
});
