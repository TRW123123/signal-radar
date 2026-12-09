import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('World source cards expose the correct scope after switches to and from USA',()=>{
 const cards=Array.from({length:5},()=>({hidden:false}));
 const usCards=Array.from({length:2},()=>({hidden:true}));
 const section={querySelectorAll(selector){
   if(selector==='[data-coverage-eu]') return cards;
   assert.equal(selector,'[data-coverage-us]');
   return usCards;
 }};
 const lookup=id=>id==='world-source-coverage'?section:null;
 const start=app.indexOf('function updateWorldCoverageRegion(');
 const end=app.indexOf('function updateWorldRegion(',start);
 assert.ok(start>=0&&end>start);
 const update=new Function('$',app.slice(start,end)+';return updateWorldCoverageRegion;')(lookup);
 for(const [id,hidden] of [['world',false],['us',true],['eu',false],['us',true],['world',false]]){
   update(id);
   assert.ok(cards.every(card=>card.hidden===hidden),id);
   assert.ok(usCards.every(card=>card.hidden===(id==='eu')),id);
 }
 assert.match(app,/updateWorldCoverageRegion\(region\.id\);/);
 const coverage=app.slice(app.indexOf('id="world-source-coverage"'),app.indexOf('aria-labelledby="world-evidence-title"'));
 assert.equal((coverage.match(/<li data-coverage-eu(?: |\x3e)/g)||[]).length,5);
 assert.match(coverage, /Multiple regions.*Mehrere Regionen/);
 assert.equal((coverage.match(/<li data-coverage-us hidden(?: |>)/g)||[]).length,2);
 assert.doesNotMatch(coverage,/world-coverage-us-note|fetch\(/);
});

test('US national unemployment card links straight to the fixed BLS vintage in both languages',()=>{
 const card=app.split('\n').find(line=>line.includes('<li data-coverage-us hidden>'));
 assert.ok(card);
 for(const [lang,measure,baseline,dated] of [
   ['de','4,0 % Arbeitslosenquote','Vorjahr: 4,5 %','Monatsstand, nicht live'],
   ['en','unemployment rate: 4.0%','4.5% a year earlier','Monthly snapshot, not live']
 ]){
   const html=new Function('sprache','return '+String.fromCharCode(96)+card+String.fromCharCode(96))(lang);
   assert.match(html,/href="https:\/\/www\.bls\.gov\/news\.release\/archives\/empsit_12042026\.htm"/);
   for(const expected of [measure,baseline,dated,'BLS · November 2026']) assert.ok(html.includes(expected),expected);
 }
});
