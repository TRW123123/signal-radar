import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signalId} from '../../src/collectors/eia-regular-gasoline-us.ts';
const now=new Date('2026-12-17T21:15Z');
const raw=readFileSync(new URL('../../fixtures/eia-gasoline/weekly-regular-retail.html',import.meta.url),'utf8');
test('real EIA exact weekly US regular price and tax, without look-ahead',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,6);
 assert.deepEqual(rows.slice(-2).map(o=>[o.meta?.referenceDate,o.value]),[['2026-12-07',3.464],['2026-12-14',3.393]]);
 assert.equal(rows.at(-1)?.meta?.releaseDate,'2026-12-15');
 assert.equal(parse(raw,new Date('2026-12-15T12:00Z')).length,0);
 assert.equal(collector.signals[0].weight,0);
});
test('wrong national ID, week or units fail and missing is no zero',()=>{
 assert.throws(()=>parse(raw.replace('EMM_EPMR_PTE_NUS_DPG','EMM_EPMR_PTE_R10_DPG'),now));
 assert.throws(()=>parse(raw.replace('12/14/26','12/15/26'),now));
 assert.throws(()=>parse(raw.replace('Dollars per Gallon','Dollars per Litre'),now));
 assert.equal(parse(raw.replace('>3.393</td>','>NA</td>'),now).at(-1)?.value,3.464);
});
test('first capture is not silently revised',async()=>{
 const ctx={now,http:{text:async()=>raw.replace('>3.393</td>','>3.999</td>')},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-12-14Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,3.464);
});
