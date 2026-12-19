import test from 'node:test'; import assert from 'node:assert/strict';
import {hourlySparklineSegments} from '../../frontend/js/hourly-sparkline.mjs';
const a=3600000, start='2026-12-17T06:00:00Z', asOf=Date.parse(start);
const sample=(deltas:number[],id='blackout.grid.load_it')=>({id,sparkStart:start,sparkEnd:new Date(asOf+deltas.reduce((n,k)=>n+k,0)).toISOString(),sparkDeltasMs:deltas,spark:Array(deltas.length+1).fill(10)});
test('hourly curves use elapsed time and leave missing intervals unconnected',()=>{
  assert.deepEqual(hourlySparklineSegments(sample([a,2*a,a])),{positions:[0,.25,.75,1],runs:[[0,1],[2,3]],missingHours:1});
  assert.deepEqual(hourlySparklineSegments(sample([2*a,a])),{positions:[0,2/3,1],runs:[[0],[1,2]],missingHours:1});
  assert.deepEqual(hourlySparklineSegments(sample([a,a])),{positions:[0,.5,1],runs:[[0,1,2]],missingHours:0});
  assert.equal(hourlySparklineSegments(sample([a,2*a],'blackout.prices.day_ahead_de')),null);
  assert.equal(hourlySparklineSegments(sample([a,2*a+1])),null);
  assert.equal(hourlySparklineSegments({...sample([a,2*a]),sparkDeltasMs:undefined}),null);
});
