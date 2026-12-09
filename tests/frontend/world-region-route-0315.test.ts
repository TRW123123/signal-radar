import test from 'node:test';
import assert from 'node:assert/strict';
import {worldRegionFromHash,worldRegionHash} from '../../frontend/js/world-region-route.js';

test('world region links roundtrip without turning topic, demo, or location links into regions',()=>{
  for (const [region,hash] of [['world','welt'],['eu','welt-eu'],['us','welt-usa']]) {
    assert.equal(worldRegionHash(region),hash);
    assert.equal(worldRegionFromHash(hash),region);
  }
  assert.equal(worldRegionFromHash(''),'world');
  assert.equal(worldRegionFromHash('world-coverage-title'),'world');
  for(const hash of ['welt-EU','welt-unknown','blackout','demo','welt-eu/FR','__proto__','constructor']) assert.equal(worldRegionFromHash(hash),null);
  for(const region of ['FR','USA','__proto__',null,undefined]) assert.equal(worldRegionHash(region),null);
});
