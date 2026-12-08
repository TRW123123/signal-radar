import test from 'node:test';
import assert from 'node:assert/strict';
import { worldCountryAge } from '../../frontend/js/world-country-age.js';
const at = '2026-12-08T10:44:00Z';
const snap = {mode:'live',generatedAt:at};
test('fresh readings do not add a redundant warning',()=>{
  assert.equal(worldCountryAge(snap,'de-DE',Date.parse(at)+59*60000),'');
});
test('country data warns at delay threshold and keeps separate download time',()=>{
  assert.match(worldCountryAge(snap,'de-DE',Date.parse(at)+60*60000),/^Radarabruf verspätet.*10:44/);
  assert.match(worldCountryAge(snap,'en-GB',Date.parse(at)+8*3600000),/^Older readings.*10:44/);
});
test('fallback and malformed time never read as current values',()=>{
  assert.match(worldCountryAge(snap,'de-DE',Date.parse(at)+60000,true),/^Ersatzdaten/);
  assert.equal(worldCountryAge({...snap,generatedAt:'?'},'en-GB',Date.parse(at)),'Radar update time unavailable');
});
