import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,fixture,signals} from '../../src/collectors/eurostat-gas-consumption-de.ts';
const input=()=>JSON.parse(readFileSync('fixtures/'+fixture,'utf8'));
const now=new Date('2026-12-17T13:15:00Z');
test('real Eurostat response contains monthly DE gas consumption, only in TJ GCV',()=>{
 const rows=parse(input(),now);
 assert.equal(rows.length,23);
 assert.equal(rows.at(-2)?.value,225133.2);
 assert.equal(rows.at(-1)?.value,316447.4);
 assert.equal(rows.at(-1)?.ts,'2026-11-01T00:00:00.000Z');
 assert.equal(signals[0].weight,0); assert.equal(signals[0].observationOnly,true);
});
test('wrong dimensions, missing month, future and status guard',()=>{
 const j=input(); j.dimension.unit.category.index={MIO_M3:0};
 assert.throws(()=>parse(j,now));
 const q=input(); q.value[21]=null;q.status={'22':'p'};
 const rows=parse(q,now);
 assert.equal(rows.length,22);assert.equal(rows.at(-1)?.meta?.status,'p');
 assert.equal(parse(q,new Date('2026-11-15T12:00Z')).some(x=>x.meta?.period==='2026-11'),false);
});
