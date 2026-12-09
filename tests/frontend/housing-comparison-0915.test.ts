import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparison,comparisonHtml} from '../../scripts/wohnen-vergleich.mjs';
const d=JSON.parse(readFileSync(new URL('../../fixtures/housing-two-years/eurostat.json',import.meta.url),'utf8'));
test('housing comparison uses a like-for-like Eurostat series and no fallback',()=>{
  assert.deepEqual(comparison(d),[{age:'TOTAL',from:16.9,to:16.8,change:-.1},{age:'Y15-29',from:26.5,to:26.9,change:.4}]);
  for(const path of ['geo','unit','rskpovth','time','age']){const bad=structuredClone(d);bad.dimension[path].category.index={UNKNOWN:0};assert.throws(()=>comparison(bad),/Incompatible/);}
  const missing=structuredClone(d);delete missing.value['3'];assert.throws(()=>comparison(missing),/Unavailable/);
  const flagged=structuredClone(d);flagged.status={3:'b'};assert.throws(()=>comparison(flagged),/Flagged/);
});
test('bilingual static housing pages match the verified calculation exactly',()=>{
  for(const lang of ['de','en']){
    const html=readFileSync(new URL('../../frontend/originale/wohnen-eu/'+(lang==='en'?'en/':'')+'index.html',import.meta.url),'utf8');
    assert.ok(html.includes(comparisonHtml(d,lang)));
    assert.match(html,/href="#zeitvergleich"/);
    assert.doesNotMatch(html,/<script\b/i);
  }
});
