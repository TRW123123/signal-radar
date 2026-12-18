import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,signal} from '../../src/collectors/ecb-house-purchase-loan-rate.ts';
const csv=readFileSync('fixtures/ecb/mir-ea-house-purchase.csv','utf8'),now=new Date('2026-12-18T05:56Z');
test('real ECB Euro area purchase loan rate and official October flag',()=>{
 const rows=parse(csv,now);assert.equal(rows.length,34);assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value,x.meta?.status]),[['2026-09',3.62,'A'],['2026-10',3.69,'P']]);assert.equal(signal.weight,0);assert.equal(signal.observationOnly,true);
});
test('wrong series rejected, duplicate and confidential/missing not replaced, month stays closed',()=>{
 assert.throws(()=>parse(csv.replaceAll('A2C','A2A'),now),/Serienumfang/);
 assert.equal(parse(csv+csv.trimEnd().split(/\r?\n/).at(-1)+'\n',now).at(-1)?.meta?.period,'2026-09');
 assert.equal(parse(csv.replace('2026-10,3.69,P,F','2026-10,,P,F'),now).at(-1)?.meta?.period,'2026-09');
 assert.equal(parse(csv.replace('2026-10,3.69,P,F','2026-10,3.69,P,C'),now).at(-1)?.meta?.period,'2026-09');
 assert.equal(parse(csv,new Date('2026-10-25Z')).at(-1)?.meta?.period,'2026-09');
});
