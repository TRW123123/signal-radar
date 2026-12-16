import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { inspectAndRecover } from '../ops/collect-watchdog/worker.mjs';

const now = Date.parse('2026-12-04T20:00:00Z');
const snapshot = (minutes: number, mode = 'live') => ({ schema: 1, mode, snapshotBytes: 925000, snapshotSha256: 'a'.repeat(64), generatedAt: new Date(now - minutes * 60_000).toISOString() });

async function run({ minutes = 100, fallback = 250, token = true, runs = [], reject = 200, dispatchBody = '{"workflow_run_id":1234}', primaryStatus = 200, mode = 'live', malformed = false,
}: { minutes?: number; fallback?: number; token?: boolean; runs?: object[]; reject?: number; dispatchBody?: string; primaryStatus?: number; mode?: string; malformed?: boolean } = {}) {
  const calls: { url: string; opts: RequestInit }[] = [];
  const fetcher = async (url: string, opts: RequestInit) => {
    calls.push({ url, opts });
    if (url.endsWith('/dispatches')) return new Response(reject === 200 ? dispatchBody : null, { status: reject });
    if (url.includes('/runs?')) return Response.json(malformed ? {} : { workflow_runs: runs });
    if (url.includes('raw.githubusercontent.com')) return Response.json(snapshot(minutes, mode), { status: primaryStatus });
    return Response.json(snapshot(fallback));
  };
  return { calls, result: await inspectAndRecover({ env: token ? { GITHUB_ACTIONS_TOKEN: 'dummy' } : {}, now, fetcher }) };
}

test('fresh primary and stale fallback do not dispatch; neither public fetch gets a credential', async () => {
  const { calls, result } = await run({ minutes: 25 });
  assert.equal(result.action, 'fresh');
  assert.equal(result.fallbackMinutes, 250);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => !new Headers(c.opts.headers).has('Authorization')));
});
test('stale primary dispatches exactly the fixed workflow on master', async () => {
  const { calls, result } = await run({ fallback: 2 });
  assert.equal(result.action, 'dispatch-accepted');
  assert.equal('runId' in result && result.runId, 1234);
  assert.equal('runUrl' in result && result.runUrl, 'https://github.com/TRW123123/signal-radar/actions/runs/1234');
  const sent = calls.filter((c) => c.opts.method === 'POST');
  assert.equal(sent.length, 1);
  assert.match(sent[0].url, /^https:\/\/api\.github\.com\/repos\/TRW123123\/signal-radar\/actions\/workflows\/collect\.yml\/dispatches$/);
  assert.deepEqual(JSON.parse(sent[0].opts.body as string), { ref: 'master' });
  assert.equal(new Headers(sent[0].opts.headers).get('Authorization'), 'Bearer dummy');
  assert.equal(new Headers(sent[0].opts.headers).get('X-GitHub-Api-Version'), '2026-03-10');
  assert.ok(!JSON.stringify(result).includes('dummy'));
});
test('queue, concurrent run or brief cooldown prevents duplicate dispatch', async () => {
  for (const status of ['queued', 'in_progress', 'requested', 'waiting', 'pending']) {
    assert.equal((await run({ runs: [{ status }] })).result.action, 'already-running');
  }
  assert.equal((await run({ runs: [{ status: 'completed', created_at: new Date(now - 8 * 60_000).toISOString() }] })).result.action, 'cooldown');
});
test('no dispatch on missing token, bad snapshot or uncertain queue', async () => {
  for (const [options, expected] of [
    [{ token: false }, 'observe-only'], [{ primaryStatus: 503 }, 'primary-unverified'],
    [{ minutes: -5 }, 'primary-unverified'], [{ mode: 'snapshot' }, 'primary-unverified'], [{ malformed: true }, 'runs-unverified'],
  ] as const) {
    const { result, calls } = await run(options);
    assert.equal(result.action, expected);
    assert.ok(calls.every((c) => c.opts.method !== 'POST'));
  }
});
test('denied dispatch is never retried, public requests get no trigger', async () => {
  const { calls, result } = await run({ reject: 403 });
  assert.equal(result.action, 'dispatch-rejected');
  assert.equal(calls.filter((c) => c.opts.method === 'POST').length, 1);
  assert.equal(worker.fetch().status, 404);
});


test('bounded manifest parsing stops on an oversized proxy response or incomplete Range and never dispatches', async () => {
  for (const oversized of [
    () => new Response('a'.repeat(2_000)),
    () => Response.json(snapshot(100), {status:206, headers:{'content-range':'bytes 0-127/400'}})
  ]) {
    let dispatches = 0;
    const fetcher = async (url: string, opts: RequestInit) => {
      if (opts.method === 'POST') dispatches++;
      return url.includes('raw.githubusercontent.com') ? oversized() : Response.json(snapshot(200));
    };
    assert.equal((await inspectAndRecover({env:{GITHUB_ACTIONS_TOKEN:'test'},now,fetcher})).action, 'primary-unverified');
    assert.equal(dispatches, 0);
  }
});


test('an accepted but untracked dispatch is not retried and does not invent a run ID', async () => {
  for (const options of [{reject: 204}, {dispatchBody: '{'}, {dispatchBody: '{}'}, {dispatchBody: '{"workflow_run_id":"1234"}'}, {dispatchBody: '{"workflow_run_id":-9}'}]) {
    const {calls, result} = await run(options);
    assert.equal(result.action, 'dispatch-accepted-untracked');
    assert.equal('runId' in result, false);
    assert.equal(calls.filter(c => c.opts.method === 'POST').length, 1);
  }
});
test('a reported run link is constrained to the fixed repository and numeric ID', async () => {
  const {result} = await run({dispatchBody: '{"workflow_run_id":2,"html_url":"https://example.com/","run_url":"https://example.com/"}'});
  assert.equal('runUrl' in result && result.runUrl, 'https://github.com/TRW123123/signal-radar/actions/runs/2');
});
