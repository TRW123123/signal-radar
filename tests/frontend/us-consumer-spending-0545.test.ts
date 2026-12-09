import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('BEA comparison is a dated and US-scoped source without replacing BLS CPI',()=>{
 const line=app.split('\n').find(x=>x.includes('id="world-us-consumer-spending"'))!;
 const section=app.slice(app.indexOf('id="world-source-coverage"'),app.indexOf('aria-labelledby="world-evidence-title"'));
 assert.ok(section.includes(line));
 assert.match(line,/<li data-coverage-us hidden id="world-us-consumer-spending"><a data-coverage-type="monthly"/);
 assert.ok(section.includes('id="world-us-consumer-prices"'));
 for(const [lang,rel] of [['de',''],['en','en/']]){
  const localized=new Function('sprache','return '+String.fromCharCode(96)+line+String.fromCharCode(96))(lang);
  assert.ok(localized.includes('href="/originale/konsum-us/'+rel+'"'));
  assert.ok(localized.includes(lang==='en'?'Dated estimates, not live':'Datierte Schätzung, nicht live'));
 }
});
test('both offline tables distinguish nominal growth, a rounded real decline and a different CPI source',()=>{
 for (const [lang,rel] of [['de',''],['en','en/']]){
  const html=readFileSync(new URL('../../frontend/originale/konsum-us/'+rel+'index.html',import.meta.url),'utf8');
  assert.match(html,new RegExp('<html lang="'+lang+'">'));
  assert.equal((html.match(/<th scope="row">/g)||[]).length,3);
  assert.ok(html.includes('2026-11-25'));
  assert.ok(html.includes('personal-income-and-outlays-october-2026'));
  assert.ok(html.includes('/originale/preise-us/'+rel));
  for (const x of lang==='en'?['+0.3%','less than 0.1%','0.0%','CPI']:['+0,3 %','unter 0,1 %','0,0 %','CPI'])assert.ok(html.includes(x),x);
  assert.doesNotMatch(html,/<script|<iframe|<img|<form/);
 }
});
