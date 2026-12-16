const root = 'https://api.github.com/repos/TRW123123/signal-radar';
const workflow = root + '/actions/workflows/collect.yml';
const raw = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot-freshness.json';
const site = 'https://site-signal-radar.safak-t.workers.dev/data/snapshot-freshness.json';
const userAgent = 'Signal-Radar-Collect-Watchdog';
const maxAgeMinutes = 45;
const activeStates = new Set(['requested', 'waiting', 'pending', 'queued', 'in_progress']);
const githubHeaders = {
  'Accept': 'application/vnd.github+json',
  'User-Agent': userAgent,
  'X-GitHub-Api-Version': '2026-03-10'
};
const options = () => ({ redirect: 'error', signal: AbortSignal.timeout(8_000) });

async function checkedJson(fetcher, url, headers) {
  const res = await fetcher(url, { ...options(), headers });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// Even if an intermediary ignores the Range request or lies about Content-Length,
 // stop reading after 1 KiB. No full-size snapshot should reach the Free cron.
async function checkedMarker(fetcher, url, headers) {
  const maxBytes = 1024;
  const res = await fetcher(url, { ...options(), headers });
  const reader = res.body?.getReader();
  if (!reader) throw new Error('Missing marker body');
  try {
    if (!res.ok || (res.status !== 200 && res.status !== 206)
      || (res.status === 206 && !/^bytes 0-\d+\/(\d+)$/.test(res.headers.get('Content-Range') ?? ''))
      || Number(res.headers.get('Content-Length')) > maxBytes) throw new Error('Unverified marker');
    const bytes = new Uint8Array(maxBytes);
    let used = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (used + value.length > maxBytes) throw new Error('Oversized marker');
      bytes.set(value, used);
      used += value.length;
    }
    if (res.status === 206 && res.headers.get('Content-Range') !== `bytes 0-${used - 1}/${used}`) throw new Error('Partial marker');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)));
  } finally { await reader.cancel().catch(() => undefined); }
}

function ageMinutes(snapshot, now) {
  const ms = Date.parse(snapshot?.generatedAt);
  return snapshot?.schema === 1 && snapshot?.mode === 'live'
    && Number.isSafeInteger(snapshot.snapshotBytes) && snapshot.snapshotBytes > 0
    && typeof snapshot.snapshotSha256 === 'string' && /^[a-f0-9]{64}$/.test(snapshot.snapshotSha256)
    && Number.isFinite(ms) && ms <= now + 60_000
    ? Math.max(0, Math.floor((now - ms) / 60_000)) : null;
}

export async function inspectAndRecover({ env, now = Date.now(), fetcher = fetch }) {
  // The checked primary and fallback are separate copies; the static fallback can never prove that collection is healthy.
  const snapshot = (url) => checkedMarker(fetcher, url + '?watchdog=' + Math.floor(now / 600_000), { 'Cache-Control': 'no-cache', Range: 'bytes=0-1023' })
    .then((s) => ageMinutes(s, now), () => null);
  const [primaryMinutes, fallbackMinutes] = await Promise.all([snapshot(raw), snapshot(site)]);
  const result = { primaryMinutes, fallbackMinutes, checkedAt: new Date(now).toISOString() };
  if (primaryMinutes === null) return { ...result, action: 'primary-unverified' }; // upstream/network outage isn't evidence of a stalled schedule
  if (primaryMinutes < maxAgeMinutes) return { ...result, action: 'fresh' };
  const secret = env.GITHUB_ACTIONS_TOKEN;
  if (!secret) return { ...result, action: 'observe-only' };
  const headers = { ...githubHeaders, 'Authorization': 'Bearer ' + secret };
  let runs;
  try {
    runs = (await checkedJson(fetcher, workflow + '/runs?branch=master&per_page=20', headers)).workflow_runs;
    if (!Array.isArray(runs) || runs.some((r) => typeof r.status !== 'string')) throw new Error('invalid runs');
  } catch {
    return { ...result, action: 'runs-unverified' }; // can't rule out overlap, fail closed
  }
  if (runs.some((r) => activeStates.has(r.status))) return { ...result, action: 'already-running' };
  const cutoff = now - 30 * 60_000;
  if (runs.some((r) => Date.parse(r.created_at) >= cutoff)) return { ...result, action: 'cooldown' };
  try {
    const res = await fetcher(workflow + '/dispatches', {
      ...options(), method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'master' }),
    });
    if (!res.ok) return { ...result, action: 'dispatch-rejected', status: res.status };
    // A successful HTTP exchange does not prove a new snapshot was published.
    const accepted = { ...result, action: 'dispatch-accepted-untracked', status: res.status };
    if (res.status !== 200) return accepted; // Older 204 or unexpected 2xx: do not retry.
    try {
      const body = await res.json();
      const runId = body?.workflow_run_id;
      if (!Number.isSafeInteger(runId) || runId <= 0) return accepted;
      const runUrl = 'https://github.com/TRW123123/signal-radar/actions/runs/' + runId;
      return { ...accepted, action: 'dispatch-accepted', runId, runUrl };
    } catch {
      return accepted; // Do not turn a malformed receipt into a second start.
    }
  } catch {
    return { ...result, action: 'dispatch-uncertain' }; // no immediate retry after an ambiguous response
  }
}

const leaseMs = 45 * 60_000;
// Alternate clock: a private queue is nudged by the existing hourly task,
// without consuming another Workers Cron slot. The atomic lease survives
// overlapping invocations and a crash or ambiguous GitHub dispatch response.
export async function inspectQueueMessage(message, env, { now = Date.now(), inspect = inspectAndRecover } = {}) {
  if (message.body?.kind !== 'collect-watchdog-check' || !env?.WATCHDOG_STATE ||
      !Number.isSafeInteger(now) || now < 0) return { action: 'invalid-message-or-binding' };
  const db = env.WATCHDOG_STATE;
  const lease = await db.prepare(`INSERT INTO collect_watchdog (id, checked_ms, result_json)
    VALUES ('signal-radar', ?, NULL) ON CONFLICT(id) DO UPDATE SET
    checked_ms=excluded.checked_ms, result_json=NULL
    WHERE collect_watchdog.checked_ms <= ?`).bind(now, now - leaseMs).run();
  if (lease.meta?.changes !== 1) return { action: 'lease-held' };
  const result = await inspect({ env, now });
  await db.prepare("UPDATE collect_watchdog SET result_json=? WHERE id='signal-radar' AND checked_ms=?")
    .bind(JSON.stringify(result), now).run();
  return result;
}

export default {
  fetch: () => new Response(null, { status: 404 }),
  async scheduled(controller, env) {
    console.log(JSON.stringify({ slot: new Date(controller.scheduledTime).toISOString(), ...await inspectAndRecover({ env }) }));
  },
  async queue(batch, env) {
    for (const message of batch.messages) {
      // If the database cannot assign a lease, skip instead of dispatching
      // without evidence. A caller reads the private row for fresh results.
      try { await inspectQueueMessage(message, env); } catch {}
      message.ack();
    }
  },
};
