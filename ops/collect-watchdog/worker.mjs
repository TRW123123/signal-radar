const root = 'https://api.github.com/repos/TRW123123/signal-radar';
const workflow = root + '/actions/workflows/collect.yml';
const raw = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';
const site = 'https://site-signal-radar.safak-t.workers.dev/data/snapshot.json';
const userAgent = 'Signal-Radar-Collect-Watchdog';
const maxAgeMinutes = 45;
const activeStates = new Set(['requested', 'waiting', 'pending', 'queued', 'in_progress']);
const githubHeaders = {
  'Accept': 'application/vnd.github+json',
  'User-Agent': userAgent,
  'X-GitHub-Api-Version': '2022-11-28'
};
const options = () => ({ redirect: 'error', signal: AbortSignal.timeout(8_000) });

async function checkedJson(fetcher, url, headers) {
  const res = await fetcher(url, { ...options(), headers });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

function ageMinutes(snapshot, now) {
  const ms = Date.parse(snapshot?.generatedAt);
  return snapshot?.schema === 1 && snapshot?.mode === 'live' && Number.isFinite(ms) && ms <= now + 60_000
    ? Math.max(0, Math.floor((now - ms) / 60_000)) : null;
}

export async function inspectAndRecover({ env, now = Date.now(), fetcher = fetch }) {
  // The checked primary and fallback are separate copies; the static fallback can never prove that collection is healthy.
  const snapshot = (url) => checkedJson(fetcher, url + '?watchdog=' + Math.floor(now / 60_000), { 'Cache-Control': 'no-cache' })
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
    return { ...result, action: res.ok ? 'dispatch-accepted' : 'dispatch-rejected', status: res.status };
  } catch {
    return { ...result, action: 'dispatch-uncertain' }; // no immediate retry after an ambiguous response
  }
}

export default {
  fetch: () => new Response(null, { status: 404 }),
  async scheduled(controller, env) {
    console.log(JSON.stringify({ slot: new Date(controller.scheduledTime).toISOString(), ...await inspectAndRecover({ env }) }));
  }
};
