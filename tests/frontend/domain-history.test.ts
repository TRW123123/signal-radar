import { test } from 'node:test';
import assert from 'node:assert/strict';
import { domainHistory } from '../../frontend/js/domain-history.js';

const row = (n: number, score: number | null, coveredDomains?: string[]) => ({
  t: new Date(Date.UTC(2026, 11, 8, n)).toISOString(), d: { power: score }, u: { power: 0 }, coveredDomains, level: 2,
});
test('a scored zero is valid, an unmeasured zero separates histories', () => {
  const view = domainHistory([row(0, 0, ['power']), row(1, 0, ['power']), row(2, 0, []), row(3, 0.6, ['power']), row(6, 0, ['power'])], 'power', 0.25);
  assert.equal(view.known, true);
  assert.equal(view.total, 5);
  assert.equal(view.count, 4);
  assert.deepEqual(view.pieces.map(({ from, to }) => [from.x, to.x, from.v, to.v]), [[0, 1/6, 0, 0], [1/2, 1, 0.6, 0]]);
});
test('standalone measured point remains legible while missing samples make no segments', () => {
  const base = domainHistory([row(0, 0, []), row(2, 0, ['power']), row(4, 0, [])], 'power', 0.25);
  assert.deepEqual(base.pieces, []);
  assert.deepEqual(base.islands.map(v => [v.x,v.v]), [[0.5, 0]]);
  assert.equal(domainHistory([row(0, 0, [])], 'power', 0.25).count, 0);
});
test('legacy history makes no comparison coverage claim and leaves invalid scores blank', () => {
  const entries = [row(0, 0), row(1, null), row(2, 0.7)];
  const view = domainHistory(entries, 'power', 0.25);
  assert.equal(view.known, false);
  assert.deepEqual(view.pieces, []);
  assert.equal(view.islands.length, 2);
  assert.equal(domainHistory([...entries, row(5, 0.1, ['power'])], 'power', 0.25).count, 1);
});
