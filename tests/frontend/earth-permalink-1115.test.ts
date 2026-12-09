import test from 'node:test';
import assert from 'node:assert/strict';
import {earthHash,earthRoute} from '../../frontend/js/earth-layer.js';
test('historic globe links encode only fixed dataset and region choices',()=>{
 assert.deepEqual(earthRoute('earth-ice'),{mode:'ice',place:'earth-north'});
 assert.deepEqual(earthRoute('earth-forest-pt'),{mode:'forest',place:'earth-pt'});
 assert.equal(earthHash('ice','earth-south'),'earth-ice-south');
 for (const bad of ['welt','earth-ice-de','earth-forest-north','earth-forest-42,21','earth-forest-pt-x','earth-forest\u000a']) assert.equal(earthRoute(bad),null);
 assert.equal(earthHash('radar'),null);
 assert.equal(earthHash('forest','fake--pt'),null);
});
