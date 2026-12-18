import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,signal} from '../../src/collectors/ons-gb-internet-retail-share.ts';
const raw=readFileSync('fixtures/ons/gb-online-retail-j4mc.json','utf8'),now=new Date('2026-12-18T08:47Z');
test('real GB current December release has Nov 34.1 Oct revised 29.2 and November 2025 32.4',()=>{
 const rows=parse(raw,now);assert.deepEqual(rows.slice(-2).map(x=>[x.meta?.period,x.value]),[['2026-10',29.2],['2026-11',34.1]]);assert.equal(rows.find(x=>x.meta?.period==='2025-11')?.value,32.4);assert.equal(signal.weight,0);
});
test('wrong unit and future publication fail closed; missing value not filled',()=>{
 assert.throws(()=>parse(raw.replace('"unit": "%"','"unit": "GBP"'),now));assert.throws(()=>parse(raw,new Date('2026-12-17T23:59Z')));
 const x=JSON.parse(raw);x.months.at(-1).value='';assert.equal(parse(JSON.stringify(x),now).at(-1)?.meta?.period,'2026-10');
});
test('live ONS collector and catalog descriptions agree, without GVA or unsupported seasonal labels',()=>{
 const catalog=JSON.parse(readFileSync('catalog/signals/finance.json','utf8'));
 assert.equal(signal.plain,catalog.find(x=>x.id===signal.id).plain);
 assert.match(signal.plain,/Online-Umsatzes.*Großbritannien/);
 assert.doesNotMatch(signal.plain,/Bruttowertschöpfung|saisonbereinigt/);
});
