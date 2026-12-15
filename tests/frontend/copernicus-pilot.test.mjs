import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activationSource, createPilot, pilotState } from '../../frontend/js/copernicus-pilot.mjs';

const CAPTURED = '2026-12-15T17:39:54.619Z';
const page = JSON.parse(readFileSync(new URL('./fixtures/copernicus-rapid-five-20261215.json', import.meta.url), 'utf8'));
const record = id => page.results.find(row => row.code === id);
const one = row => ({ count: 1, results: [row] });

test('documented Rapid Mapping response selects newest eligible record and exposes only the intended metadata', () => {
  const pilot = createPilot(page, CAPTURED);
  assert.deepEqual(pilot, {
    schema: 1, retrievedAt: CAPTURED, examined: 5,
    card: { code: 'EMSR940', country: 'Maldives', category: 'Flood', eventDate: '2026-12-10', activatedAt: '2026-12-12T12:58:00.000Z', updatedAt: '2026-12-15T16:04:39.480Z' },
  });
  assert.equal(activationSource(pilot.card.code), 'https://mapping.emergency.copernicus.eu/activations/EMSR940/');
  assert.equal(createPilot({...page, results: [...page.results].reverse()}, CAPTURED).card.code, 'EMSR940');
  assert.equal(createPilot(one(record('EMSR939')), CAPTURED).card.code, 'EMSR939');
});

test('Portugal closed is no match; no conflict, sensitive data, or name-derived countries', () => {
  assert.equal(createPilot(one(record('EMSR937')), CAPTURED).card, null);
  const x = record('EMSR940');
  for (const delta of [{category:'Conflict'},{sensitive:true},{countries:['<script>']},{countries:[],name:'Flood in Maldives'}]) {
    assert.equal(createPilot(one({...x,...delta}), CAPTURED).card, null);
  }
  assert.equal(activationSource('EMSR940/../../other'), null);
  assert.equal(activationSource(['EMSR940']), null);
});

test('unavailable, no match and stale are independent and never invent a newer capture date', () => {
  const p = createPilot(page, CAPTURED);
  const negative = createPilot(one(record('EMSR937')), CAPTURED);
  const now = Date.parse(CAPTURED);
  assert.equal(pilotState(null, now).status, 'unavailable');
  assert.equal(pilotState(p, now).status, 'ready');
  assert.equal(pilotState(p, now + 86_400_000).status, 'stale');
  assert.equal(pilotState(p, now + 86_400_000).retrievedAt, CAPTURED);
  assert.equal(pilotState(negative, now).status, 'empty');
  assert.equal(pilotState(negative, now + 86_400_000).status, 'stale-empty');
  assert.equal(pilotState(p, now - 1).status, 'unavailable');
  assert.throws(()=>createPilot({count:55, results:[]}, CAPTURED), /Invalid/);
  assert.throws(()=>createPilot(one(null), CAPTURED), /Invalid/);
});

test('event date is independent of later mapping updates; invalid and future dates are discarded', () => {
  const x = record('EMSR940');
  assert.equal(createPilot(one({...x,lastUpdate:'2026-12-15T17:00:00'}), CAPTURED).card.eventDate, '2026-12-10');
  assert.equal(createPilot(one({...x,eventTime:'2026-02-31T12:00:00'}), CAPTURED).card, null);
  assert.equal(createPilot(one({...x,lastUpdate:'2026-12-16T00:00:00'}), CAPTURED).card, null);
  assert.equal(createPilot(one({...x,activationTime:'2026-12-16T00:00:00'}), CAPTURED).card, null);
  const lateActivation = createPilot(one({...x,eventTime:'2025-12-31T12:00:00'}), CAPTURED).card;
  assert.equal(lateActivation.eventDate,'2025-12-31');
  assert.equal(lateActivation.activatedAt.slice(0,4),'2026');
});
