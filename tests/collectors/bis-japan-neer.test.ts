import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,signal} from '../../src/collectors/bis-japan-neer.ts';
const csv=readFileSync('fixtures/bis/jp-neer.csv','utf8'),now=new Date('2026-12-18T05:56Z');
test('real BIS Japan nominal broad index preserves actual October and November',()=>{
 const rows=parse(csv,now);assert.equal(rows.length,35);assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value,x.meta?.status]),[['2026-10',69.25,'A'],['2026-11',69.1,'A']]);assert.equal(signal.weight,0);assert.equal(signal.observationOnly,true);
});
test('wrong series rejected, duplicate and confidential/missing not replaced, month stays closed',()=>{
 assert.throws(()=>parse(csv.replaceAll(',882,',',881,'),now),/Serienumfang/);
 assert.equal(parse(csv+csv.trimEnd().split(/\r?\n/).at(-1)+'\n',now).at(-1)?.meta?.period,'2026-10');
 assert.equal(parse(csv.replace('2026-11,69.1,A,F','2026-11,,A,F'),now).at(-1)?.meta?.period,'2026-10');
 assert.equal(parse(csv.replace('2026-11,69.1,A,F','2026-11,69.1,A,C'),now).at(-1)?.meta?.period,'2026-10');
 assert.equal(parse(csv,new Date('2026-11-25Z')).at(-1)?.meta?.period,'2026-10');
});
