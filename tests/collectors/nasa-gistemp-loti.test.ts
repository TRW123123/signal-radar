import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signalId} from '../../src/collectors/nasa-gistemp-loti.ts';
const raw=readFileSync(new URL('../../fixtures/nasa/gistemp-v4-global-loti.csv',import.meta.url),'utf8');
const NOW=new Date('2026-12-17T17:16:00Z');
test('NASA GISTEMP v4 original: global monthly anomalies, explicit delay & no timestamp claim',()=>{
 const rows=parse(raw,NOW), last=rows.at(-1)!;
 assert.equal(rows.length,120);
 assert.equal(last.value,1.44);
 assert.equal(last.ts,'2026-08-31T00:00:00.000Z');
 assert.equal(last.meta?.period,'2026-08');
 assert.equal(last.meta?.referencePeriod,'1951–1980');
 assert.equal(last.meta?.knownPublicationTime,false);
 assert.equal(last.meta?.capturedAt,NOW.toISOString());
 assert.equal(collector.signals[0].weight,0);
 assert.equal(collector.signals[0].observationOnly,true);
});
test('NASA drops missing/future rows, checks 90-day boundary and blocks changed layout',()=>{
 assert.throws(()=>parse('',NOW),/Kopfzeile/);
 assert.throws(()=>parse(raw.replace('Global','Northern'),NOW),/Kopfzeile/);
 assert.throws(()=>parse(raw+'\n2026,1',NOW),/Tabellenzeile/);
 const day=new Date('2026-12-30T00:00:00Z');
 assert.equal(parse(raw,new Date(+day-1)).at(-1)?.meta?.period,'2026-08');
 assert.equal(parse(raw,day).at(-1)?.meta?.period,'2026-09');
 assert.equal(parse(raw,new Date('2027-05-02Z')).at(-1)?.meta?.period,'2026-11');
 assert.ok(parse(raw.replace('1.24,1.44,1.39','1.24,***,1.39'),NOW).every(r=>r.meta?.period!=='2026-08'));
 const last=raw.trimEnd().split('\n').at(-1)!;
 assert.ok(parse(raw.trimEnd()+'\n'+last,NOW).every(r=>r.meta?.year!==2026));
});
test('NASA preserves first eligible capture if provider revises earlier months',async()=>{
 const last=parse(raw,NOW).at(-1)!;
 const ctx={now:NOW,http:{text:async()=>raw.replace('1.24,1.44,1.39','1.24,1.45,1.39')},storedTimes:async(id:string)=>id===signalId?[Date.parse(last.ts)]:[]};
 assert.ok((await collector.collect(ctx as never)).observations.every(o=>o.ts!==last.ts));
});
