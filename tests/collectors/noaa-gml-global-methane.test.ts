import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,signal} from '../../src/collectors/noaa-gml-global-methane.ts';
const csv=readFileSync('fixtures/noaa/global-monthly-methane.csv','utf8'),now=new Date('2026-12-18T05:23Z');
test('real NOAA global monthly mean, not trend, missing uncertainty, documentary quarter-length lag',()=>{
 const rows=parse(csv,now);assert.equal(rows.length,120);assert.equal(rows.at(-1)?.value,1933.73);assert.equal(rows.at(-1)?.meta?.period,'2026-08');assert.equal(rows.at(-1)?.meta?.averageUncertaintyPpb,null);assert.equal(rows.at(-2)?.value,1930.19);assert.equal(signal.weight,0);assert.equal(signal.observationOnly,true);
});
test('wrong unit and duplicates fail closed, zero uncertainty differs from missing, recent month excluded',()=>{
 assert.throws(()=>parse(csv.replace('nanomol/mol','micromol/mol'),now),/Einheit/);
 assert.equal(parse(csv+csv.trim().split('\n').at(-1)+'\n',now).at(-1)?.meta?.period,'2026-07');
 assert.equal(parse(csv.replace('1933.73,-9.99','1933.73,0.00'),now).at(-1)?.meta?.averageUncertaintyPpb,0);
 assert.equal(parse(csv,new Date('2026-11-28T00:00Z')).at(-1)?.meta?.period,'2026-07');
});
