import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signalId} from '../../src/collectors/noaa-conus-precipitation.ts';
const now=new Date('2026-12-17T19:46Z'), raw=readFileSync(new URL('../../fixtures/noaa/conus-monthly-precip.csv',import.meta.url),'utf8');
test('real NOAA historical monthly amounts and delayed November',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,22);
 assert.equal(rows.at(-1)?.value,2.37);
 assert.equal(rows.at(-1)?.meta?.period,'2026-10');
 assert.equal(parse(raw,new Date('2026-12-31Z')).at(-1)?.value,2.47);
 assert.equal(collector.signals[0].weight,0);
});
test('reject other units, invalid periods, duplicate and missing cells',()=>{
 assert.throws(()=>parse(raw.replace('Inches','Millimeters'),now));
 assert.throws(()=>parse(raw.replace('202610','202613'),now));
 assert.equal(parse(raw.replace('202610,2.37','202610,-999'),now).at(-1)?.meta?.period,'2026-09');
 assert.equal(parse(raw.trim()+'\n202610,2.35',now).at(-1)?.meta?.period,'2026-09');
});
test('does not silently replace earlier source vintage',async()=>{
 const ctx={now,http:{text:async()=>raw.replace('202610,2.37','202610,2.35')},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-10-31Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.meta?.period,'2026-09');
});
