import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signalId} from '../../src/collectors/ons-uk-gva.ts';
const now=new Date('2026-12-18T01:15Z');
const raw=readFileSync(new URL('../../fixtures/ons/uk-monthly-gva-ecy2.json',import.meta.url),'utf8');
test('real ONS ECY2 monthly data: independent report/update dates, no invented base or observation time',()=>{
 const rows=parse(raw,now), last=rows.at(-1)!;
 assert.equal(rows.length,23);
 assert.deepEqual(rows.slice(-3).map(x=>[x.meta?.period,x.value]),[['2026-08',103.0],['2026-09',103.3],['2026-10',103.3]]);
 assert.equal(last.meta?.sourceReleaseDate,'2026-12-11');
 assert.equal(rows.at(-2)?.meta?.sourceRowUpdateDate,'2026-11-12');
 assert.equal(last.meta?.calendarMonthOnly,true);
 assert.equal(last.meta?.reference,undefined);
 assert.equal(collector.signals[0].weight,0);
 assert.equal(collector.signals[0].observationOnly,true);
});
test('rejects different indicator and unverified release; excludes duplicate, future and malformed numeric rows',()=>{
 const j=JSON.parse(raw); j.description.cdid='XYZ'; assert.throws(()=>parse(JSON.stringify(j),now),/wrong series/);
 j.description.cdid='ECY2'; assert.throws(()=>parse(JSON.stringify(j),new Date('2026-12-11T12:00Z')),/release date/);
 j.months.push(j.months.at(-1),{...j.months.at(-1),year:'2027',month:'January',date:'2027 JAN',label:'2027 JAN'});
 j.months.at(-4).value='103e0';
 assert.equal(parse(JSON.stringify(j),now).at(-1)?.meta?.period,'2026-08');
});
test('preserves first capture of already-stored month',async()=>{
 const j=JSON.parse(raw); j.months.at(-1).value='125.7';
 const ctx={now,http:{text:async()=>JSON.stringify(j)},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-10-01Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.value,103.3);
});
