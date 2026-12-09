import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentVerdict } from '../../frontend/g/current-verdict.js';

const now = Date.parse('2026-12-07T16:30:00Z');
const old = (age: number) => new Date(now - age).toISOString();
const frame = ({ stamp = old(1), mode = 'live', level = 0, comparable = 6, total = 7, active = 0, reported = comparable } = {}) => ({
  schema: 1, mode, generatedAt: stamp,
  scenarios: [{ id: 'blackout', level, coverage: { domainsWithData: reported }, domains:
    Array.from({length: total}, (_, i) => ({id: String(i), active: i < active, signals:
      [{id: 'measure-' + i, status: 'active', value: 42, anomaly: i < active ? 0.3 : 0, fresh: i < comparable, baseline: i < comparable ? {} : null}]
    })) }],
});
const verdict = (snapshot: unknown, source = 'primary') => currentVerdict(snapshot, 'blackout', source, now);

test('current direct verdicts preserve genuine measured warnings and supported negatives', () => {
  assert.equal(verdict(frame()).kind, 'no');
  assert.equal(verdict(frame({level: 2, active: 2})).kind, 'unclear');
  assert.equal(verdict(frame({level: 3, active: 3})).kind, 'yes');
  const falselyActive = frame({level:2,active:1});
  falselyActive.scenarios[0].domains[0].signals[0].anomaly = 0.24;
  assert.equal(verdict(falselyActive).kind, 'inconsistent');
  assert.equal(verdict(frame({level: 2, active: 0})).kind, 'inconsistent');
});

test('direct-link age boundary, fallback, historical and future snapshots never assert current conditions', () => {
  const cutoff = 3 * 60 * 60_000;
  assert.equal(verdict(frame({stamp:old(60 * 60_000 - 1)})).kind, 'no');
  assert.deepEqual([verdict(frame({stamp:old(60 * 60_000)})).kind, verdict(frame({stamp:old(cutoff - 1)})).delayed], ['not-current', true]);
  assert.equal(verdict(frame({stamp:old(cutoff)})).kind, 'not-current');
  assert.equal(verdict(frame({level:3, active:3}), 'fallback').kind, 'not-current');
  assert.equal(verdict(frame({mode:'demo'})).kind, 'not-current');
  assert.equal(verdict(frame({mode:'snapshot', level:3, active:3})).kind, 'not-current');
  assert.equal(verdict(frame({stamp:old(-1)})).kind, 'unavailable');
  assert.equal(verdict(frame({stamp:'bad'})).kind, 'unavailable');
  assert.equal(verdict(frame({mode:'unknown'})).kind, 'unavailable');
});

test('direct link cannot read synthetic or insufficient coverage as an all-clear', () => {
  const partial = verdict(frame({comparable:3,total:8}));
  assert.deepEqual([partial.kind,partial.mit,partial.alle],['limited',3,8]);
  assert.equal(verdict(frame({comparable:3,total:6})).kind, 'no');
  assert.equal(verdict(frame({comparable:1,reported:7})).kind, 'too-little');
  assert.equal(verdict(frame({level:2,comparable:3,total:8,active:0})).kind, 'inconsistent');
  assert.equal(verdict(frame({level:2,comparable:3,total:8,active:1})).kind, 'unclear');
});

test('weak evidence blocks calm and high-severity verdicts despite wide area coverage', () => {
  for (const level of [0, 3]) {
    const f = frame({ level, active: level === 3 ? 3 : 0 });
    for (const evidence of [{ confidence: 0.11 }, { confidence: 0.15, belowConfidenceFloor: true }]) {
      Object.assign(f.scenarios[0], evidence);
      assert.equal(verdict(f).kind, 'weak-evidence');
    }
    Object.assign(f.scenarios[0], { confidence: 0.15, belowConfidenceFloor: false });
    assert.equal(verdict(f).kind, level === 3 ? 'yes' : 'no');
  }
});
