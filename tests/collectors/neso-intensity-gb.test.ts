import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,signals,windowFor,endpoint} from '../../src/collectors/neso-intensity-gb.ts';
const f=()=>JSON.parse(readFileSync('fixtures/neso-gb-intensity.json','utf8'));
const w={start:Date.parse('2026-12-17T13:00Z'),end:Date.parse('2026-12-17T14:30Z')}, now=new Date('2026-12-17T15:15Z');
test('real NESO response: use revised estimated actual, not 125 forecast, trim extra row',()=>{
 const rows=parse(f(),w,now);
 assert.deepEqual(rows.map(x=>x.value),[130,132,133]);
 assert.equal(rows.at(-1)?.ts,'2026-12-17T14:30:00.000Z');
 assert.equal(signals[0].weight,0); assert.equal(signals[0].observationOnly,true);
 assert.equal(signals[0].independenceGroup,'elexon');
 assert.equal(endpoint(windowFor(new Date('2026-11-17T00:16:13Z'))),'https://api.carbonintensity.org.uk/intensity/2026-11-16T18:00Z/2026-11-17T00:00Z');
});
test('refuse null, future and conflicting actual estimates, even with forecast',()=>{
 const t=f(); t.data[1].intensity.actual=null; t.data.push({...t.data[2],intensity:{actual:250}});
 assert.deepEqual(parse(t,w,new Date('2026-12-17T14:10Z')),[]);
});
