import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extract, html} from '../../scripts/internetzugang-eu.mjs';
const file=(s:string)=>readFileSync(new URL('../../'+s,import.meta.url),'utf8');
const d=JSON.parse(file('fixtures/internet-access/eurostat.json'));
test('EU access aggregates decode fixed Eurostat dimensions; absence is not zero',()=>{
 assert.deepEqual(extract(d),[[94.76,96.04,94.54,92.81],[93.63,94.65,93.24,92.4],[91.08,94.6,90.74,83.93]]);
 const b=structuredClone(d);delete b.value['9'];b.value['6']=0;
 assert.equal(extract(b)[0][3],null);assert.equal(extract(b)[0][2],0);
 assert.match(html('en',b),/Not available/);
 b.status={'6':'p'};assert.equal(extract(b)[0][2],null);
 b.dimension.time.category.index={'2024':0};assert.throws(()=>extract(b),/time/);
});
test('bilingual no-script publication matches exact source and links back from archive',()=>{
 for(const lang of ['de','en']){
  const s=lang==='en'?'en/':'', h=file('frontend/originale/internetzugang-eu/'+s+'index.html');
  assert.equal(h,html(lang,d));
  assert.doesNotMatch(h,/<script/i);
  assert.match(h,/2025.*Eurostat/);
  assert.match(h,lang==='de'?/10,67 Prozentpunkte/:/10\.67 percentage points/);
  assert.match(file('frontend/originale/archiv/'+s+'index.html'),new RegExp('/originale/internetzugang-eu/'+s));
 }
});
