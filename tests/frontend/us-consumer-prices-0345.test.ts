import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('civilian U.S. price card is integrated into finance macro context in app.js',()=>{
 assert.ok(app.includes('/originale/preise-us/'));
 assert.ok(app.includes('/originale/preise-us/en/'));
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
