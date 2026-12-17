import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,previousMonths,signalId} from '../../src/collectors/dwd-de-monthly-temperature.ts';
const now=new Date('2026-12-17T20:49Z');
const raw=(m:string)=>readFileSync(new URL('../../fixtures/dwd-de/tm-'+m+'.txt',import.meta.url),'utf8');
test('real DWD national values, historical cutoff and January rollover',()=>{
 assert.equal(parse(raw('10'),'2026-10',now)?.value,10.62);
 assert.equal(parse(raw('11'),'2026-11',now),undefined);
 assert.equal(parse(raw('11'),'2026-11',new Date('2026-12-31Z'))?.value,3.44);
 assert.deepEqual(previousMonths(new Date('2027-01-02Z')),['2026-11','2026-12']);
 assert.equal(collector.signals[0].weight,0);
});
test('reject wrong columns and bad months; missing is not zero',()=>{
 assert.throws(()=>parse(raw('10').replace('Deutschland','Belgien'),'2026-10',now));
 assert.throws(()=>parse(raw('11'),'2026-10',now));
 assert.equal(parse(raw('10').replace(/10\.62;(?=\s*$)/,'-999.00;'),'2026-10',now),undefined);
 assert.equal(parse(raw('10').replace(/10\.62;(?=\s*$)/,'0.00;'),'2026-10',now)?.value,0);
});
test('preserve first recorded vintage',async()=>{
 const ctx={now,http:{text:async()=>raw('10')},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-10-31Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.length,0);
});
