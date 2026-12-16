import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {observed,comparison,timedTide} from '../frontend/originale/new-york-tide/data.mjs';
const fixture=JSON.parse(readFileSync(new URL('../fixtures/noaa-coops/battery-2026-12-16T21-12Z.json',import.meta.url),'utf8'));
const now=Date.parse('2026-12-16T21:15:00Z');
const obs=observed(fixture.observation, now);
test('real preliminary NOAA measurement and exactly aligned tide',()=>{
 assert.equal(obs.preliminary,true);
 assert.equal(obs.m,0.482);
 assert.deepEqual(comparison(obs,fixture.tides),{tide:0.601,delta:-0.119});
 const params=new URL(timedTide(obs)).searchParams;
 assert.deepEqual(['station','datum','units','time_zone','begin_date','end_date'].map(k=>params.get(k)),['8518750','MLLW','metric','gmt','20261216 21:06','20261216 21:18']);
});
test('withholds absent, duplicate, flagged, inferred, stale and future readings',()=>{
 assert.equal(comparison(obs,{predictions:[fixture.tides.predictions[0]]}),null);
 assert.equal(comparison(obs,{predictions:[fixture.tides.predictions[1],fixture.tides.predictions[1]]}),null);
 for(const extra of [{q:'v'}, {f:'0,1,0,0'}, {f:'0,0,1,0'}, {f:'0,0,0,1'}, {t:'2026-12-17 01:00'}, {t:'2026-12-16 19:00'}, {v:null}])assert.equal(observed({...fixture.observation,data:[{...fixture.observation.data[0],...extra}]},now),null);
});
