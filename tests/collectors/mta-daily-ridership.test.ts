import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import collector,{endpoint,parse} from '../../src/collectors/mta-daily-ridership.ts';
const now=new Date('2026-12-17T16:46:00Z');
const rows=JSON.parse(readFileSync(new URL('../../fixtures/mta/daily-bus-subway.json',import.meta.url),'utf8'));
test('MTA original, New York date and source scope',()=>{
 const all=parse(rows,now);
 assert.equal(all.length,58);
 assert.deepEqual(all.slice(-2).map(x=>[x.ts,x.value]),[['2026-12-15T00:00:00.000Z',1318485],['2026-12-15T00:00:00.000Z',4441546]]);
 assert.equal(all.at(-1)?.meta?.utcTimeIsDateKeyOnly,true);
 assert.equal(all.at(-1)?.meta?.captureTime,now.toISOString());
 assert.deepEqual(parse([...rows].reverse(),now),all);
 assert.ok(collector.signals.every(s=>s.observationOnly&&s.weight===0));
 const q=new URL(endpoint(new Date('2026-12-17T04:30:00Z'))).searchParams;
 assert.match(q.get('$where')!,/date < '2026-12-16T00:00:00.000'/);
});
test('MTA skips missing, duplicated, invalid, future or wrong scope',()=>{
 const match=rows.slice(-2);
 assert.deepEqual(parse([match[0]],now),[]);
 assert.deepEqual(parse([...match,match[1]],now),[]);
 assert.deepEqual(parse([match[0],{...match[1],count:null}],now),[]);
 assert.deepEqual(parse([match[0],{...match[1],count:'1e6'}],now),[]);
 assert.deepEqual(parse(match.map((r:any)=>({...r,date:'2026-12-17T00:00:00.000'})),now),[]);
 assert.deepEqual(parse(match.map((r:any)=>({...r,date:'2026-11-31T00:00:00.000'})),now),[]);
 assert.deepEqual(parse([match[0],{...match[1],mode:'BT'}],now),[]);
 assert.throws(()=>parse(Array(80).fill(null),now),/Zeilenlimit/);
});
test('MTA does not overwrite existing same-day observations on provider revision',async()=>{
 const match=rows.slice(-2);
 const ctx={now,http:{json:async()=>[{...match[0],count:'1234567'},match[1]]},storedTimes:async(id:string)=>id.includes('bus')?[Date.parse(match[0].date+'Z')]:[]};
 const result=await collector.collect(ctx as never);
 assert.deepEqual(result.observations.map(x=>x.value),[4441546]);
});
