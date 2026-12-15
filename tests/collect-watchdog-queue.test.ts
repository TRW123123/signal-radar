import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectQueueMessage } from '../ops/collect-watchdog/worker.mjs';

const msg = { body: { kind: 'collect-watchdog-check' } };
function mockDb() {
  let slot: number | null = null, result: string | null = null;
  return {
    result: () => result,
    prepare(sql: string) {
      return { bind(a: number | string, b: number) {
        return { async run() {
          if (sql.startsWith('INSERT')) {
            if (slot !== null && slot > b) return { meta: { changes: 0 } };
            slot = a as number; result = null; return { meta: { changes: 1 } };
          }
          if (slot === b) result = a as string;
          return { meta: { changes: slot === b ? 1 : 0 } };
        } };
      } };
    },
  };
}

test('overlapping nudges share one lease; the result distinguishes acceptance from publication', async () => {
  const db = mockDb(); let runs = 0;
  let resume!: () => void;
  const hold = new Promise<void>(ok => { resume = ok; });
  const inspect = async () => { runs++; await hold; return { action: 'dispatch-accepted', status: 204 }; };
  const first = inspectQueueMessage(msg, { WATCHDOG_STATE: db }, { now: 10_000_000, inspect });
  assert.equal((await inspectQueueMessage(msg, { WATCHDOG_STATE: db }, { now: 10_000_001, inspect })).action, 'lease-held');
  resume(); await first;
  assert.equal(runs, 1);
  assert.deepEqual(JSON.parse(db.result()!), { action: 'dispatch-accepted', status: 204 });
});

test('a later hourly invocation can reacquire the lease', async () => {
  const env = { WATCHDOG_STATE: mockDb() }; let runs = 0;
  const inspect = async () => { runs++; return { action: 'observe-only' }; };
  const now = 10_000_000;
  await inspectQueueMessage(msg, env, { now, inspect });
  assert.equal((await inspectQueueMessage(msg, env, { now: now + 30*60_000, inspect })).action, 'lease-held');
  assert.equal((await inspectQueueMessage(msg, env, { now: now + 60*60_000, inspect })).action, 'observe-only');
  assert.equal(runs, 2);
});

test('invalid queue events and unconfigured D1 cannot reach the collector', async () => {
  const inspect = async () => { throw Error('should stay read-only'); };
  assert.equal((await inspectQueueMessage({ body: 'x' }, { WATCHDOG_STATE: mockDb() }, { inspect })).action, 'invalid-message-or-binding');
  assert.equal((await inspectQueueMessage(msg, {}, { inspect })).action, 'invalid-message-or-binding');
});

test('a failed attempt still retains the lease instead of re-dispatching immediately', async () => {
  const env = { WATCHDOG_STATE: mockDb() };
  const now = 10_000_000;
  await assert.rejects(inspectQueueMessage(msg, env, { now, inspect: async () => { throw Error('uncertain'); } }));
  assert.equal((await inspectQueueMessage(msg, env, { now: now + 1000, inspect: async () => { throw Error('duplicate'); } })).action, 'lease-held');
});
