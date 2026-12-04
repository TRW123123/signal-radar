// Externally measure declared frequency, actual workflow starts, and publication as distinct things.
const root = 'https://api.github.com/repos/TRW123123/signal-radar';
const t = (s) => Date.parse(s);
const minutes = (a, b) => Math.round((t(a) - t(b)) / 6000) / 10;
const summary = (sample) => {
  const sorted = sample.filter(Number.isFinite).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return { samples: sorted.length, medianMinutes: sorted.length ? (sorted[mid] + sorted[Math.ceil(sorted.length / 2) - 1]) / 2 : null,
    maxMinutes: sorted.at(-1) ?? null, percentageWithin30m: sorted.length ? Math.round(sorted.filter((v) => v <= 30).length * 100 / sorted.length) : null };
};
async function get(path) {
  const res = await fetch(root + path, { signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'Signal-Radar-cadence-check' } });
  if (!res.ok) throw new Error(`GitHub API: HTTP ${res.status}`);
  return res.json();
}

const [rr, commits] = await Promise.all([
  get('/actions/workflows/collect.yml/runs?branch=master&per_page=16'),
  get('/commits?sha=master&path=frontend%2Fdata%2Fsnapshot.json&per_page=16'),
]);
const runs = rr.workflow_runs.filter((r) => r.conclusion === 'success');
const dates = commits.filter((c) => c.commit.message.startsWith('data: ')).map((c) => c.commit.committer.date).sort();
console.log(JSON.stringify({
  checkedAt: new Date().toISOString(),
  declaredSchedule: '7,22,37,52 * * * *',
  note: 'GitHub does not expose a matching scheduled timestamp for every absent run; do not infer per-run schedule delay.',
  runDuration: summary(runs.map((r) => minutes(r.updated_at, r.run_started_at))),
  observedStartGaps: summary(runs.slice(0, -1).map((r, i) => minutes(r.run_started_at, runs[i + 1].run_started_at))),
  snapshotCommitGaps: summary(dates.slice(1).map((d, i) => minutes(d, dates[i]))),
  newestPublication: dates.at(-1) ?? null,
}, null, 2));
