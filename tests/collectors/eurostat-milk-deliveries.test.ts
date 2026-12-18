import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,fixture,signals} from '../../src/collectors/eurostat-milk-deliveries.ts';
const j=JSON.parse(readFileSync('fixtures/'+fixture,'utf8')), now=new Date('2026-12-18T07:20Z');
test('real DE FR IE milk deliveries, no EU sum; missing November',()=>{
 const rows=parse(j,now);assert.deepEqual(rows.filter(x=>x.meta?.period==='2026-10').map(x=>x.value),[2732.41,1925.77,782.98]);
 assert.equal(rows.some(x=>x.meta?.period==='2026-11'),false);assert.equal(signals.every(x=>x.weight===0&&x.observationOnly),true);
});
test('incorrect unit or geography rejected and gap never filled',()=>{
 const a=structuredClone(j);a.dimension.unit.category.index={T:0};assert.throws(()=>parse(a,now));
 const b=structuredClone(j);const k=Object.keys(b.value)[0];delete b.value[k];assert.equal(parse(b,now).length,parse(j,now).length-1);
});
