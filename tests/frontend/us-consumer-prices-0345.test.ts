import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('civilian U.S. price card is separate from fresh map metrics and visible only in World and U.S. views',()=>{
 const line=app.split('\n').find(x=>x.includes('id="world-us-consumer-prices"'))!;
 const section=app.slice(app.indexOf('id="world-source-coverage"'),app.indexOf('aria-labelledby="world-evidence-title"'));
 assert.ok(section.includes(line));
 assert.match(line,/^\s*<li data-coverage-us hidden/);
 const item={hidden:true};
 const code=app.slice(app.indexOf('function updateWorldCoverageRegion('),app.indexOf('function updateWorldRegion('));
 const toggle=new Function('$',code+';return updateWorldCoverageRegion;')(()=>({querySelectorAll:s=>s==='[data-coverage-us]'?[item]:[]}));
 for(const [region,hidden] of [['world',false],['eu',true],['us',false],['eu',true]]) {
   toggle(region);assert.equal(item.hidden,hidden,region as string);
 }
 for(const [lang,rel] of [['de',''],['en','en/']]){
   const html=new Function('sprache','return '+String.fromCharCode(96)+line+String.fromCharCode(96))(lang);
   assert.ok(html.includes('href="/originale/preise-us/'+rel+'"'));
 }
});
test('source comparison distinguishes a monthly rise from the unavailable annual rate, without client-side fetch',()=>{
 for(const lang of ['de','en']){
   const p=lang==='en'?'en/':'';
   const html=readFileSync(new URL('../../frontend/originale/preise-us/'+p+'index.html',import.meta.url),'utf8');
   assert.match(html,new RegExp('<html lang="'+lang+'">'));
   for(const token of ['<table>','scope="row"','2026-11-10','cpi_11102026.htm',lang==='de'?'Oktober 2025':'October 2025',lang==='de'?'Jahresrate für Oktober 2026 hier nicht verfügbar':'annual rate is therefore unavailable',lang==='de'?'<td>+0,6 %</td><td>+0,4 %</td>':'<td>+0.6%</td><td>+0.4%</td>']) assert.ok(html.includes(token),token);
   assert.doesNotMatch(html,/<script|<iframe|<img|<form/);
 }
});
