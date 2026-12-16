import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measurement} from '../frontend/originale/mississippi-hochwasserpegel/data.mjs';
const source=JSON.parse(readFileSync(new URL('../fixtures/noaa-nwps/lower-mississippi-2026-12-16.json',import.meta.url),'utf8'));
const now=Date.parse('2026-12-16T23:15:00Z');
test('three official live gauges use local ft thresholds and original UTC',()=>{
 const rows=source.map(s=>measurement(s.data,s.id,now));
 assert.deepEqual(rows.map(x=>[x?.stage,x?.threshold,x?.delta,new Date(x!.ms).toISOString()]),[[15.35,34,-18.65,'2026-12-16T22:00:00.000Z'],[24.84,43,-18.16,'2026-12-16T22:00:00.000Z'],[16.04,35,-18.96,'2026-12-16T21:00:00.000Z']]);
});
test('withholds wrong gauge, source, units, future/stale data, null and non-service',()=>{
 const d=source[0].data,id=source[0].id;
 for(const x of [{...d,lid:'BAD'},{...d,dataAttribution:[{abbrev:'private'}]},{...d,flood:{...d.flood,stageUnits:'m'}},{...d,inService:{enabled:false}},{...d,status:{observed:{...d.status.observed,primary:null}}},{...d,status:{observed:{...d.status.observed,validTime:'2026-12-17T00:00:00Z'}}}])assert.equal(measurement(x,id,now),null);
 assert.equal(measurement(d,id,now+86400000),null);
});
