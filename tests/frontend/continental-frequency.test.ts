import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {continentalFrequencyReading,isContinentalFrequency} from '../../frontend/js/continental-frequency.mjs';
import {belongsToRegion} from '../../frontend/js/region-feed.mjs';
import {applyGeo} from '../../src/core/catalog.ts';
import bridge from '../../src/collectors/blackout-grid-bridge.ts';
import energy from '../../src/collectors/energy-charts.ts';
const json=(p:string)=>JSON.parse(readFileSync(new URL('../..'+p,import.meta.url),'utf8'));
test('actual regional frequency observations lose only their unrepresentative pins',()=>{
 const snapshot=json('/frontend/data/snapshot.json');const list=snapshot.scenarios.flatMap(s=>s.domains.flatMap(d=>d.signals));
 const rows=list.filter(s=>isContinentalFrequency(s.id));assert.equal(rows.length,3);
 const control=list.find(s=>s.id==='blackout.grid.net_load_de');
 assert.ok(control.geo);
 for(const row of rows){
   const old = {...row,geo:row.geo??control.geo}; // also cover cached snapshots after the live geometry is corrected
   const {geo,name,plain,...prior}=old; assert.ok(geo);
   const scoped=continentalFrequencyReading(old);
   const {geo:g,name:n,plain:p,...after}=scoped;assert.equal(g,undefined);assert.deepEqual(after,prior);
   assert.match(p,/Messreihe aus Deutschland.*letzten vier Minuten.*kein Nachweis/);
   assert.match(continentalFrequencyReading(old,'en').plain,/measurement series from Germany.*last four minutes/);
   assert.ok(belongsToRegion(old,'europe'));assert.ok(belongsToRegion(scoped,'europe'));assert.equal(belongsToRegion(scoped,'us'),false);
 }
 assert.equal(continentalFrequencyReading(control),control);
 const geological=applyGeo([...bridge.signals,...energy.signals],json('/catalog/geo.json'));
 assert.ok(geological.filter(s=>isContinentalFrequency(s.id)).every(s=>!s.geo));
 assert.ok(geological.find(s=>s.id==='blackout.grid.net_load_de')?.geo);
});
