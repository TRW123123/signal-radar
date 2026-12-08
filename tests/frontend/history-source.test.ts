import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSignal } from '../../src/core/catalog.ts';
import { scoreScenario } from '../../src/engine/score.ts';
import { FR_LOAD, FR_NUCLEAR, RTE_PROVIDER } from '../../src/core/power-provenance.ts';
import { historySources } from '../../frontend/js/signal-history.js';

const start = Date.parse('2026-12-07T21:00:00Z');
const now = start + 3_600_000 * 4;
const scenario = {id:'sample',order:1,title:'Example',question:'?',tagline:'',domains:{grid:{title:'Grid',weight:1}}};

test('stored provider follows exact samples at the source transition, including fallback and unknown tag', () => {
  for (const id of [FR_LOAD, FR_NUCLEAR, 'example.load_elsewhere']) {
    const def = normalizeSignal({id,name:'Sample',scenarios:['sample'],domain:'grid',status:'active'});
    const rows = [undefined, RTE_PROVIDER, RTE_PROVIDER, undefined, 'unrecognized', RTE_PROVIDER].map((provider, i) => ({
      signalId:id, ts:new Date(start + 3_600_000*i).toISOString(), value:50+i, meta:provider ? {provider} : undefined,
    })).reverse();
    const s = scoreScenario({now,sensitivity:'high',scenario,signals:[def],series:new Map([[id,rows]]),rules:[]}).domains[0].signals[0];
    assert.deepEqual(s.spark, [50,51,52,53,54]);
    if (id.startsWith('example.')) assert.equal(s.sparkSourceRuns, undefined);
    else assert.deepEqual(historySources(s,5), ['energy-charts','rte','rte','energy-charts','unknown']);
  }
});

test('missing or malformed source runs must never assign the last vendor to older observations', () => {
  const spark = [1,2,3];
  for (const sparkSourceRuns of [undefined, [], [[1,'rte']], [[0,'rte'],[1,'rte'],[1,'energy-charts']], [[0,'rte'],[3,'energy-charts']], [[0,'other']]]) {
    assert.equal(historySources({spark,sparkSourceRuns}, 3), null);
  }
  assert.equal(historySources({spark:[1,null,3],sparkSourceRuns:[[0,'rte']]}, 2), null);
});
