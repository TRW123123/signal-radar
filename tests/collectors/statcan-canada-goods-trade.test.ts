import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,query,signals} from '../../src/collectors/statcan-canada-goods-trade.ts';
const now=new Date('2026-12-18T00:15Z');
const raw=readFileSync(new URL('../../fixtures/statcan/canada-goods-trade.json',import.meta.url),'utf8');
test('real totals and independent published balance, not recomputed',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,69);
 const latest=rows.filter(o=>o.meta?.period==='2026-10');
 assert.deepEqual(latest.map(o=>o.value),[72844.7,77389.4,4544.6]);
 assert.notEqual(Number((latest[1].value-latest[0].value).toFixed(1)),latest[2].value);
 assert.equal(latest[2].meta?.sourceReleaseDate,'2026-12-08');
 assert.equal(latest[2].meta?.sourceReleaseOffsetProvided,false);
 assert.equal(signals.every(s=>s.weight===0&&s.observationOnly),true);
 assert.equal(new URL(query(now)).searchParams.get('endReferencePeriod'),'2026-11-30');
});
test('wrong coordinate rejects, missing input stays missing and deficit stays negative',()=>{
 const a=JSON.parse(raw); a[0].object.coordinate='x';assert.throws(()=>parse(JSON.stringify(a),now));
 a[0].object.coordinate='1.1.2.2.1.0.0.0.0.0';a[0].object.vectorDataPoint.at(-1).symbolCode=1;
 a[2].object.vectorDataPoint.at(-1).value=-4.5;
 assert.deepEqual(parse(JSON.stringify(a),now).filter(o=>o.meta?.period==='2026-10').map(o=>o.value),[77389.4,-4.5]);
 assert.equal(parse(raw,new Date('2026-12-08T22:00Z')).some(o=>o.meta?.period==='2026-10'),false);
});
