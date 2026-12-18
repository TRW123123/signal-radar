import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture,parse,signal} from '../../src/collectors/met-office-hadcet.ts';
const txt=readFileSync('fixtures/'+fixture,'utf8'),now=new Date('2026-12-18T06:27Z');
test('real Met Office regional daily means, true unit, age, and observation-only',()=>{
 const rows=parse(txt,now);
 assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.sourceDay,x.value]),[['2026-12-15',11.6],['2026-12-16',9.8]]);
 assert.equal(rows.at(-1)?.meta?.provisional,true);
 assert.equal(signal.weight,0);assert.equal(signal.observationOnly,true);
});
test('HadCET allows true zero and below freezing but rejects sentinel, noncalendar, future and conflicting dates',()=>{
 const rows=parse('Date Value\n2026-12-09 -2.7\n2026-12-10 0.0\n2026-12-11 -99.9\n2026-12-12 1.1\n2026-12-12 4.4\n2026-11-31 6.6\n2026-12-17 9.9',now);
 assert.deepEqual(rows.map(x=>x.value),[-2.7,0]);
 assert.throws(()=>parse('Date Max\n2026-12-09 -2.7',now),/Format/);
});
