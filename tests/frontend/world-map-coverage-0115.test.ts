import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldCountryReadings, worldMapCoverage, worldRegionCountries } from '../../frontend/js/world-overview.js';
const snapshot = JSON.parse(readFileSync(new URL('../../frontend/data/snapshot.json',import.meta.url),'utf8'));
// A fixed, public civilian fixture exercises the exact provenance contracts.
const fr = 'blackout.grid.load_fr';
const oldFR = {id:fr,status:'active',value:80000,unit:'MW',ts:'2026-12-08T08:00:00Z',
 sourceName:'RTE éCO₂mix (France)',sourceUrl:'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/',geo:{lat:1}};
const snap = (r = oldFR) => ({generatedAt:'2026-12-08T09:00:00Z',scenarios:[
  {id:'blackout',domains:[{signals:[r,{...r,id:'private.non-national.point'}]}]},
]});
const deadline = Date.parse(oldFR.ts)+48*3_600_000;
const row = (id,region='eu',now=deadline,s=snap()) => worldMapCoverage(s,region,now).find(x => x.id===id);
test('a frozen EU snapshot does not keep the country pin past the 48-hour display window',()=>{
  assert.equal(worldCountryReadings(snap(),'FR',deadline).length,1);
  assert.equal(worldRegionCountries(snap(),'eu',deadline+1).length,0);
  assert.equal(row(fr)?.status,'shown');
  assert.equal(row(fr,'eu',deadline+1)?.status,'aged');
  assert.equal(row(fr,'eu',deadline+1)?.ts,Date.parse(oldFR.ts));
});
test('a missing, future, or unsupported reading is not shown and is not described as an old observation',()=>{
  for (const r of [{...oldFR,value:null},{...oldFR,ts:'2026-12-08T09:10:00Z'},{...oldFR,sourceUrl:'https://example.net/'},{...oldFR,status:'planned'}]) {
    assert.equal(row(fr,'eu',deadline,snap(r))?.status,'missing');
    assert.equal(row(fr,'eu',deadline,snap(r))?.ts,null);
    assert.deepEqual(worldCountryReadings(snap(r),'FR',deadline),[]);
  }
  assert.equal(row('private.non-national.point'),undefined);
  assert.equal(row(fr,'us'),undefined);
  assert.equal(row('us-rates'),undefined);
  assert.equal(row('us-rates','us')?.status,'missing');
});
test('only neutral allowlisted metadata leaves coverage, including with the checked-in snapshot',()=>{
  assert.deepEqual(Object.keys(row(fr)!).sort(),['de','en','id','status','ts']);
  assert.ok(worldMapCoverage(snapshot,'world',Date.parse(snapshot.generatedAt)).some(x=>x.status==='shown'));
  assert.ok(worldMapCoverage(snapshot,'us', Date.parse(snapshot.generatedAt)).every(x=>x.id==='us-rates'||x.id==='cyber.physical.us_demand_balancing_authorities'));
  assert.deepEqual(worldMapCoverage(snapshot,'invalid'),[]);
});
