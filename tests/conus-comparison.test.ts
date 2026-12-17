import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from '../src/collectors/noaa-conus-precipitation.ts';
import {archive,choices,compare} from '../frontend/messwertvergleich/conus-data.mjs';
const raw=readFileSync(new URL('../fixtures/noaa/conus-monthly-precip-deep.csv',import.meta.url),'utf8');
const run=(now:string)=>archive(parse(raw,new Date(now),true).map(({ts,value,meta})=>JSON.stringify({t:ts,v:value,m:meta})).join('\n'));
test('real CAG cohort, same month, 30 days and all 30 years',()=>{
 const rows=run('2026-12-17T22:48Z'), o=compare(rows,'2026-10');
 assert.equal(rows.size,430);
 assert.equal(choices(rows)[0],'2026-10');
 assert.equal(o.value,2.37);
 assert.equal(o.n,30);
 assert.equal(o.mean.toFixed(6),'2.510667');
 assert.equal(compare(rows,'2026-11'),null);
 rows.delete('2002-10');
 assert.equal(compare(rows,'2026-10'),null);
 assert.equal(compare(rows,'1991-10'),null);
});
test('November eligibility and original matched-month comparison',()=>{
 const rows=run('2026-12-31Z'), o=compare(rows,'2026-11');
 assert.equal(o.value,2.47);
 assert.equal(o.mean.toFixed(6),'2.281333');
});
