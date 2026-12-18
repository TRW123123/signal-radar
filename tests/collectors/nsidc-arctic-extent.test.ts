import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse} from '../../src/collectors/nsidc-arctic-extent.ts';
const raw=readFileSync('fixtures/nsidc/g02135-v4-arctic-daily-tail.csv','utf8'),now=new Date('2026-12-18T03:15Z');
test('official Arctic daily V4 subset preserves exact extent and date',()=>{
 const rows=parse(raw,now),last=rows.at(-1)!;
 assert.equal(last.value,11.104);assert.equal(last.meta?.referenceDay,'2026-12-16');
 assert.equal(last.meta?.dataAccessDate,'2026-12-18');assert.equal(collector.signals[0].weight,0);
});
test('wrong units, duplicate, nonzero missing, future and dates without readings fail closed',()=>{
 assert.throws(()=>parse(raw.replace('10^6 sq km','km'),now),/wrong header/);
 const m=parse(raw+'2026,12,16,11.200,0.000\n2026,12,17,11.500,0.001\n2026,12,18,11.600,0.000\n',now);
 assert.equal(m.at(-1)?.meta?.referenceDay,'2026-12-15');
});
