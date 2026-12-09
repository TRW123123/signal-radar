import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('BEA comparison is integrated into finance macro context alongside BLS CPI',()=>{
 assert.ok(app.includes('/originale/konsum-us/'));
 assert.ok(app.includes('/originale/konsum-us/en/'));
 assert.ok(app.includes('/originale/preise-us/'));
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
