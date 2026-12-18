import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse} from '../../src/collectors/met-office-hadewp.ts';
const raw=readFileSync('fixtures/met-office/hadewp-tail-20261215.txt','utf8'),now=new Date('2026-12-18T02:15Z');
test('original Met Office observations retain date-only semantics and provisional status',()=>{
 const rows=parse(raw,now);
 assert.deepEqual(rows.slice(-4).map(r=>r.value),[3.41,0.89,1.23,5.67]);
 assert.equal(rows.at(-1)?.meta?.sourceDay,'2026-12-15');
 assert.equal(rows.at(-1)?.meta?.provisional,true);
 assert.equal(collector.signals[0].weight,0);
});
test('region mismatch, future, duplicates and missing are not observations; actual zero is',()=>{
 assert.throws(()=>parse(raw.replace('England & Wales','Scotland'),now),/unknown region/);
 const fixture=raw+'\n2026-12-15 8.00\n2026-12-16 0.00\n2026-12-17 2.00\n2026-12-13 -999.00\n';
 const rows=parse(fixture,now);
 assert.equal(rows.at(-1)?.value,0);
 assert.equal(rows.at(-1)?.meta?.sourceDay,'2026-12-16');
 assert.ok(rows.every(x=>!['2026-12-13','2026-12-15','2026-12-17'].includes(String(x.meta?.sourceDay))));
});
