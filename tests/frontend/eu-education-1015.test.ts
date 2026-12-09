import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extract, html} from '../../scripts/bildung-eu.mjs';
const file=(s:string)=>readFileSync(new URL('../../'+s,import.meta.url),'utf8');
const d=JSON.parse(file('fixtures/education/eurostat.json'));
test('EU education decodes official survey dimensions; missing sample is not zero',()=>{
 assert.deepEqual(extract(d),[[9.1,10.6,7.5],[13.1,14.9,11.3],[6.1,7.6,4.5]]);
 const b=structuredClone(d);delete b.value['6'];b.value['8']=0;
 assert.equal(extract(b)[0][2],null);assert.equal(extract(b)[2][2],0);
 assert.match(html('en',b),/Not available/);
 b.status={'4':'p'};assert.equal(extract(b)[1][1],null);
 b.dimension.time.category.index={'2024':0};assert.throws(()=>extract(b),/time/);
});
test('bilingual static education publication matches the source and discloses the difference calculation',()=>{
 for(const lang of ['de','en']){
  const s=lang==='en'?'en/':'', h=file('frontend/originale/bildung-eu/'+s+'index.html');
  assert.equal(h,html(lang,d));
  assert.doesNotMatch(h,/<script/i);
  assert.match(h,/2025.*Eurostat/);
  assert.match(h,lang==='de'?/3,6 Prozentpunkte/:/3\.6 percentage points/);
  assert.match(h,lang==='de'?/Eurostat ist für diese Bearbeitung nicht verantwortlich/:/Eurostat is not responsible for this adaptation/);
  assert.match(file('frontend/originale/archiv/'+s+'index.html'),new RegExp('/originale/bildung-eu/'+s));
 }
});
