import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('EU retail volume links to the official dated first estimate, not a live feed',()=>{
 const card=app.split('\n').find(line=>line.includes('id="world-eu-retail"'));
 assert.ok(card?.includes('<li data-coverage-eu '));
 const render=new Function('sprache','return '+String.fromCharCode(96)+card+String.fromCharCode(96));
 for(const [lang,...tokens] of [
  ['de','real +0,3 % zum Vormonat','Oktober 2026 gegenüber September','Saisonbereinigt, vorläufig, nicht live'],
  ['en','volume: +0.3% on the month','October 2026 vs September','Seasonally adjusted, preliminary, not live'],
 ]){
  const html=render(lang);
  assert.match(html,/href="https:\/\/ec\.europa\.eu\/eurostat\/en\/web\/products-euro-indicators\/w\/4-04122026-ap"/);
  for(const token of tokens) assert.ok(html.includes(token),token);
  assert.doesNotMatch(html,/<script|<iframe|<img|fetch\(/i);
 }
});
