import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('dated US CPI card shows the monthly measure and the BLS year-on-year data gap explicitly',()=>{
 const card=app.split('\n').find(line=>line.includes('cpi_11102026.htm'));
 assert.ok(card);
 assert.match(card,/^\s*<li data-coverage-us hidden>/);
 for(const [lang,...facts] of [
   ['de','+0,4 % zum Vormonat','Oktober 2026','Saisonbereinigt','Kein Vorjahreswert'],
   ['en','+0.4% from September','October 2026','Seasonally adjusted','No year-on-year figure']
 ]){
   const html=new Function('sprache','return '+String.fromCharCode(96)+card+String.fromCharCode(96))(lang);
   assert.match(html,/href="https:\/\/www\.bls\.gov\/news\.release\/archives\/cpi_11102026\.htm"/);
   for(const fact of facts) assert.ok(html.includes(fact),fact);
   assert.doesNotMatch(html,/live|fetch\(/i);
 }
});
