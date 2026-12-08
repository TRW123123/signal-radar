import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('EU/EA21 rates and vintage preserve source while distinguishing the scopes',()=>{
 for(const [path,l] of [['','de'],['en/','en']]){
  const h=readFileSync(new URL('../../frontend/originale/arbeitsmarkt-eu/'+path+'index.html',import.meta.url),'utf8');
  assert.match(h,/EU-27/);assert.match(h,/EA21/);assert.match(h,/3-02122026-ap/);
  const dec=l==='de'?',':'.';
  for(const n of [2,6,0,5,3])assert.ok(h.includes('6'+dec+n+' %'));
  assert.ok(h.includes(l==='de'?'keine Live-Daten':'not live data'));
  assert.doesNotMatch(h,/<script\b/);
 }
 const js=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');
 assert.match(js,/originale\/arbeitsmarkt-eu/);
});
