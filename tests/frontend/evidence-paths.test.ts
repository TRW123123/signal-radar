import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedEvidenceCount } from '../../frontend/js/evidence-paths.js';
import { T } from '../../frontend/js/texte.js';

test('only a real lower engine count adds a duplicate-source qualification', () => {
  assert.equal(sharedEvidenceCount(4,3),3);
  assert.equal(sharedEvidenceCount(2,1),1);
  for (const n of [undefined,null,0,4,5,NaN,1.2,'2']) assert.equal(sharedEvidenceCount(4,n),null);
  assert.equal(sharedEvidenceCount(0,1),null);
  assert.doesNotMatch(T.de.kopf.jaZusatz(4,'A, B, C und D'),/unabhängig|gleichzeitig/);
  assert.doesNotMatch(T.en.kopf.jaZusatz(4,'A, B, C and D'),/independent|same time/i);
});
