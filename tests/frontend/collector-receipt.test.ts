import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeCollectorRun } from '../../src/pipeline/collect.ts';
import { collectorReceiptView } from '../../frontend/js/collector-receipt.mjs';

const generatedAt='2026-12-19T05:42:50.586Z';
const row=(id:string)=>({id,ok:true,observations:0,added:0,ms:0});

test('same-run count receipt separates completion, partial, errors, interval and other skip',()=>{
  const counts=summarizeCollectorRun([row('a'),{...row('b'),partial:'private note'},
    {...row('c'),ok:false,error:'private error'},{...row('d'),skipped:'noch nicht fällig'},
    {...row('e'),skipped:'kein Key (private configuration)'}],generatedAt);
  assert.deepEqual(counts,{at:generatedAt,total:5,completed:1,partial:1,failed:1,notDue:1,otherSkipped:1});
  assert.deepEqual(summarizeCollectorRun([],generatedAt),undefined);
  const html=collectorReceiptView({generatedAt,mode:'live',collectorReceipt:counts},'de')?.text;
  assert.match(html!,/3 von 5.*1 abgeschlossen, 1 teilweise, 1 fehlgeschlagen/);
  assert.doesNotMatch(html!,/private/);
});

test('receipt does not cause missing, mismatch, demo, all-failed or unknown states to resemble observed zero',()=>{
  const counts={at:generatedAt,total:138,completed:37,partial:0,failed:1,notDue:89,otherSkipped:11};
  const good={generatedAt,mode:'live',collectorReceipt:counts};
  assert.match(collectorReceiptView(good,'en')?.text!,/38 of 138.*37 completed, 0 partial, 1 failed/);
  for (const bad of [{...good,mode:'snapshot'}, {...good,generatedAt:'bogus'}, {...good,generatedAt:'2026-12-19T05:42:50.587Z'}, {...good,collectorReceipt:undefined},
    {...good,collectorReceipt:{...counts,total:137}}, {...good,collectorReceipt:{...counts,completed:0,failed:38}},
    {...good,collectorReceipt:{...counts,completed:undefined}}]) assert.equal(collectorReceiptView(bad,'en'),null);
});
