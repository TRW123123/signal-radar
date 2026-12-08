import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSignal } from '../src/core/catalog.ts';
import { buildSnapshot } from '../src/pipeline/snapshot.ts';
import type { Store } from '../src/core/store.ts';

test('snapshot retains uncovered history slots separately from measured zero scores', async () => {
  const hour = 3600_000;
  const now = new Date('2026-12-08T00:00:00Z');
  const id='cyber.routing.history_test';
  const def = normalizeSignal({
    id, scenarios: ['cyber'], domain: 'routing', evidenceClass: 'A', direction: 'up', kind: 'gauge', weight: 1,
    manipulability: 'low', status: 'active', intervalMinutes: 60, maxAgeHours: 0.5,
    baseline: { method:'fixed', fixed:{center:20,scale:1} },
  });
  const catalog = {
    scenarios: [{ id:'cyber', order:1, title:'Example', question:'?', tagline:'', domains:{routing:{title:'Routing',weight:1}} }],
    signals: [def], rules: [],
  };
  const observations=[-18,0].map(h=>({signalId:id,ts:new Date(now.getTime()+h*hour).toISOString(),value:20}));
  const store: Store = {
    async read(){return observations;}, async append(){throw Error('read only');},
    async getJson(){return null;}, async setJson(){throw Error('read only');},
  };
  const s = await buildSnapshot(catalog,store,{now,sensitivity:'high',mode:'live',historyDays:1,historyStepHours:6});
  assert.deepEqual(s.scenarios[0].history.map(p=>[p.d.routing,p.coveredDomains]),[
    [0,[]],[0,['routing']],[0,[]],[0,[]],[0,['routing']],
  ]);
});
