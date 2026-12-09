import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('measurement labels preserve actual UTC days, the count, and an explicit empty-state',()=>{
 const start=app.indexOf('function worldReadingDates(');
 const end=app.indexOf('function updateWorldRegion(',start);
 assert.ok(start>=0&&end>start);
 const label=new Function(app.slice(start,end)+';return worldReadingDates;')();
 assert.equal(label([], 'de-DE', 'de'),'Keine Radar-Messwerte auf dieser Karte.');
 assert.equal(label([{ts:'bogus'}], 'en-US', 'en'),'No radar readings on this map.');
 const t='2026-12-07T23:59:59Z';
 assert.match(label([{ts:t}], 'de-DE', 'de'),/^1 Radar-Messwert · Messdatum: 7.*2026.*UTC/);
 const split=[{ts:t},{ts:Date.parse('2026-12-08T00:00:00Z')},{ts:NaN}];
 const en=label(split,'en-US','en');
 assert.match(en,/^2 radar readings · Measurement date:/);
 assert.match(en,/7.*8.*2026.*UTC/);
 assert.equal(en,label(split.reverse(),'en-US','en'));
 assert.doesNotMatch(en,/monthly|latest|live/i);
});

test('scoped map date consumes only shown country and public aggregate readings, not source cards',()=>{
 const start=app.indexOf('function updateWorldRegion(');
 const end=app.indexOf('function refreshWorld(',start);
 const body=app.slice(start,end);
 assert.match(body,/countries\.flatMap\(c => worldCountryReadings\(zustand\.snap,c\.code,now\)\)\.concat\(aggregates\)/);
 assert.match(body,/worldPublicReadings\(zustand\.snap, region\.id, now\)/);
 assert.match(body,/worldRegionCountries\(zustand\.snap, region\.id, now\)/);
 assert.match(app,/id="world-measured-coverage"/);
 assert.match(app,/Erfasst sind nur die Messwerte auf der Karte/);
 assert.match(app,/Datierte Zahlen und Originalquellen stehen separat/);
 assert.doesNotMatch(body,/fetch\(/);
});
