import test from 'node:test';
import assert from 'node:assert/strict';
import { earthModes, earthView, earthGlobeData } from '../../frontend/js/earth-layer.js';

test('world earth layers keep past measurements separate from the current Radar', () => {
  assert.deepEqual(earthModes,['radar','ice','forest']);
  assert.equal(earthView('radar','de'),null);
  assert.equal(earthView('__proto__','en'),null);
  const ice=earthView('ice','de');
  assert.equal(ice.date,'Oktober 2026');
  assert.deepEqual(ice.rows.map(r=>r.text),['−8,5 %','−9,3 %']);
  assert.equal(earthGlobeData(ice).laender.size,0);
  assert.deepEqual(earthGlobeData(ice).schicht.map(r=>r.id),['earth-north','earth-south']);
  const forest=earthView('forest','en');
  assert.equal(forest.date,'2023');
  assert.deepEqual(forest.rows.map(r=>r.text),['32.83 %','36.58 %']);
  assert.deepEqual([...earthGlobeData(forest).laender.keys()],['276','620']);
  assert.equal(forest.sourceName,'World Bank / FAOSTAT');
  assert.match(forest.detail,/not included/);
});
