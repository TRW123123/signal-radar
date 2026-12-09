import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('EU services source is integrated into finance macro context in app.js',()=>{
 assert.ok(app.includes('/originale/dienstleistungen-eu/'));
 assert.ok(app.includes('/originale/dienstleistungen-eu/en/'));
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
