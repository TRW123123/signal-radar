import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const repo = 'TRW123123/signal-radar';
const markerPath = 'frontend/data/snapshot-freshness.json';
const maxGap = 60 * 60_000;

export function verifyPublication(commit, marker, bytes) {
  const ms = Date.parse(marker?.generatedAt);
  if (!/^[a-f0-9]{40}$/.test(commit) || marker?.schema !== 1 || marker.mode !== 'live'
      || !Number.isFinite(ms) || marker.snapshotBytes !== bytes.length
      || marker.snapshotSha256 !== createHash('sha256').update(bytes).digest('hex'))
    throw new Error('Unverified publication at ' + commit);
  const snapshot = JSON.parse(bytes.toString('utf8'));
  if (snapshot.generatedAt !== marker.generatedAt) throw new Error('Timestamp mismatch at ' + commit);
  return { commit, ms, sha256: marker.snapshotSha256, generatedAt: marker.generatedAt };
}

export function evaluateCadence(newestFirst) {
  const gapsSeconds = [];
  let latestStreak = newestFirst[0] ? 1 : 0;
  let stillConsecutive = true;
  for (let i = 1; i < newestFirst.length; i++) {
    const [later, earlier] = [newestFirst[i - 1], newestFirst[i]];
    const gap = later && earlier ? later.ms - earlier.ms : NaN;
    const valid = gap > 0 && gap <= maxGap && later.sha256 !== earlier.sha256;
    gapsSeconds.push(Number.isFinite(gap) ? gap / 1000 : null);
    if (!valid) stillConsecutive = false;
    if (stillConsecutive) latestStreak++;
  }
  return { gapsSeconds, latestStreak, thresholdMet: latestStreak >= 3 };
}

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'Signal-Radar-cadence-proof' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res;
}

async function main() {
  const api = 'https://api.github.com/repos/' + repo;
  const commits = await (await get(api + '/commits?sha=master&path=' + encodeURIComponent(markerPath) + '&per_page=6')).json();
  const result = await Promise.all(commits.map(async ({ sha }) => {
    try {
      if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid commit ID');
      const base = 'https://raw.githubusercontent.com/' + repo + '/' + sha + '/frontend/data/';
      const [m, s] = await Promise.all([get(base + 'snapshot-freshness.json'), get(base + 'snapshot.json')]);
      return { proof: verifyPublication(sha, await m.json(), Buffer.from(await s.arrayBuffer())) };
    } catch (e) { return { sha, error: e.message }; }
  }));
  const proof = result.map(({ proof }) => proof ?? null);
  const cadence = evaluateCadence(proof);
  console.log(JSON.stringify({ result, ...cadence, note: 'Canonical publication evidence only; not a claim of causality or a live deployment.' }, null, 2));
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
