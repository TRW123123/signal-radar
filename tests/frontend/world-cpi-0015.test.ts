import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('dated US CPI card shows the monthly measure and the BLS year-on-year data gap explicitly',()=>{
 const card=app.split('\n').find(line=>line.includes('id="world-us-consumer-prices"'));
 assert.ok(card);
 assert.match(card,/^\s*<li data-coverage-us hidden/);
 for(const [lang,...facts] of [
   ['de','+0,4 % zum Vormonat','Oktober 2026','Saisonbereinigt','Kein Vorjahreswert'],
   ['en','+0.4% on the month','October 2026','Seasonally adjusted','No year-on-year figure']
 ]){
   const html=new Function('sprache','return '+String.fromCharCode(96)+card+String.fromCharCode(96))(lang);
   assert.ok(html.includes('href="/originale/preise-us/'));
   assert.equal((app.match(/world-us-consumer-prices/g)||[]).length,1);
   for(const fact of facts) assert.ok(html.includes(fact),fact);
   assert.doesNotMatch(html,/fetch\(/i);
 }
});
