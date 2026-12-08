import test from 'node:test';
import assert from 'node:assert/strict';
import { euFlights } from '../../frontend/originale/fluege-eu/eurostat.mjs';
const a = value => ({ category:{ index:value } });
const fixture = {id:['freq','schedule','unit','geo','time'],size:[1,1,1,1,2],updated:'2026-11-10T11:00:00+0100',
 dimension:{freq:a({M:0}),schedule:a({TOTAL:0}),unit:a({NR:0}),geo:a({EU27_2020:0}),time:a({'2026-10':0,'2025-10':1})},
 value:{0:629422,1:627612}};
const at = new Date('2026-12-08T18:15:00Z');
test('Eurostat EU totals use month indices and same month last year',()=>{
 const r=euFlights(fixture,at); assert.equal(r.count,629422); assert.equal(r.period,'2026-10');assert.equal(r.baseline,627612);assert.equal(r.percent.toFixed(1),'0.3');
});
test('withhold comparisons when baseline is missing or flagged',()=>{
 for (const data of [{...fixture,value:{0:629422}},{...fixture,status:{1:'b'}}]) {const r=euFlights(data,at);assert.equal(r.count,629422);assert.equal(r.percent,null);}
});
test('do not turn missing/flagged/future values or a foreign geography into EU totals',()=>{
 const foreign = structuredClone(fixture);foreign.dimension.geo=a({US:0});
 for(const data of [{...fixture,value:{0:null}},{...fixture,status:{0:'p'}},foreign]) assert.equal(euFlights(data,at),null);
 assert.equal(euFlights(fixture,new Date('2026-11-09T12:00:00Z')),null);
});
