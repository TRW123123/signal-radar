import { test } from 'node:test';
import assert from 'node:assert/strict';
import { electricityOutageEvidence } from '../../frontend/js/outage-evidence.js';
const ioda = { collector: 'ioda', status:'active', fresh:true, value:0 };
const eager = { ...ioda, collector:'poweroutage-us', value:1 };
const wrap = (signals, id='blackout') => ({ id,domains:[{id:'outages',signals}] });
test('alert when the electricity-outage evidence is only connectivity, even for zero',()=>{
  assert.deepEqual(electricityOutageEvidence(wrap([ioda,{...ioda,collector:'cloudflare-radar'},{...eager,fresh:false}])),{measurements:2});
});
test('do not make an internet-only claim if any fresh contributing source is unknown or direct',()=>{
  assert.equal(electricityOutageEvidence(wrap([ioda,eager])),null);
  assert.equal(electricityOutageEvidence(wrap([ioda,{...eager,collector:'new-provider'}])),null);
  assert.equal(electricityOutageEvidence(wrap([ioda],'cyber')),null);
  assert.equal(electricityOutageEvidence(wrap([{...ioda,value:null}])),null);
});
