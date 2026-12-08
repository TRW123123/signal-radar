import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('world has five scoped coverage routes with historical evidence distinct',()=>{
 const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');
 const world=app.slice(app.indexOf('async function renderWelt()'),app.indexOf('async function renderLinse()'));
 const coverage=world.slice(world.indexOf('aria-labelledby="world-coverage-title"'),world.indexOf('aria-labelledby="world-evidence-title"'));
 assert.match(world, /href="#world-coverage-title"/);
 for(const target of ['/originale/strom/', '/originale/strom-fr/', '/originale/fluege-eu/', '/originale/arbeitsmarkt-eu/', '#finance']) assert.ok(coverage.includes(target),target);
 assert.doesNotMatch(coverage,/eia\.gov|fetch\(/);
 assert.ok(world.indexOf('aria-labelledby="world-evidence-title"') < world.indexOf('class="radar-extra world-transport"'));
});
