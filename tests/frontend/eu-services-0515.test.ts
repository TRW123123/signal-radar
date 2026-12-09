import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('EU services source is a dated monthly comparison limited to World and EU',()=>{
 const line=app.split('\n').find(x=>x.includes('id="world-eu-services"'))!;
 assert.match(line,/^\s*<li data-coverage-eu id=/);
 assert.match(line,/data-coverage-type="monthly"/);
 for(const sprache of ['de','en']){
   const html=new Function('sprache','return '+String.fromCharCode(96)+line+String.fromCharCode(96))(sprache);
   assert.ok(html.includes('href="/originale/dienstleistungen-eu/'+(sprache==='en'?'en/':'')+'"'));
 }
 const code=app.slice(app.indexOf('function applyWorldCoverageType('),app.indexOf('function updateWorldCoverageRegion('));
 const apply=new Function('$',code+';return applyWorldCoverageType;')(()=>null);
 const card={hidden:false,hasAttribute:name=>name==='data-coverage-eu'};
 const section={querySelectorAll:()=>[{dataset:{coverageType:'monthly'},closest:()=>card}]};
 for(const [region,hidden] of [['world',false],['eu',false],['us',true]]){
   assert.equal(apply(section,region,'monthly','de').monthly,hidden?0:1);
   assert.equal(card.hidden,hidden);
 }
});
test('bilingual static pages retain documented adjustments, missing German data and sector contrast',()=>{
 for(const lang of ['de','en']){
   const html=readFileSync(new URL('../../frontend/originale/dienstleistungen-eu/'+(lang==='en'?'en/':'')+'index.html',import.meta.url),'utf8');
   assert.match(html,new RegExp('<html lang="'+lang+'">'));
   for(const token of ['2026-12-07','4-07122026-bp','scope="row"',lang==='en'?'Missing does not mean zero':'Fehlende Angaben sind kein Nullwert',lang==='en'?'+2.1%':'+2,1 %',lang==='en'?'+2.0%':'+2,0 %',lang==='en'?'+4.4%':'+4,4 %',lang==='en'?'−1.1%':'−1,1 %',lang==='en'?'calendar and seasonally adjusted':'kalender- und saisonbereinigt']) assert.ok(html.includes(token),token);
   assert.equal((html.match(/<tbody>/g)||[]).length,2);
   assert.doesNotMatch(html,/<script|<iframe|<img|<form/);
 }
});
