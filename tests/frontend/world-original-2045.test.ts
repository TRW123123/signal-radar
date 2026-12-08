import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('World offers Eurostat outside the historical Hormuz disclosure in both locales',()=>{
 const world=app.slice(app.indexOf('async function renderWelt()'),app.indexOf('async function renderLinse()'));
 const flights=world.indexOf('/originale/fluege-eu/?lang=');
 const historical=world.indexOf('class="radar-extra world-transport"');
 assert.ok(flights>=0 && historical>flights);
 assert.equal(world.match(/\/originale\/fluege-eu\//g)?.length,1);
 assert.match(app,/Eurostat · Monatsstatistik/);
 assert.match(app,/Eurostat · Monthly statistics/);
 assert.match(world.slice(historical),/Rückblick, kein aktueller Lagebericht/);
 assert.match(world.slice(historical),/Historical figures, not a live status/);
 assert.match(world.slice(historical),/https:\/\/www\.eia\.gov\/outlooks\/steo\/report\/energysecurity\/article\.php/);
});
