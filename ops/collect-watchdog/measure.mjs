import { pathToFileURL } from 'node:url';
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
export function readDeclaredSchedule(workflow) {
  const block = /^  schedule:\s*$/m.exec(workflow);
  if (!block) return [];
  const lines = workflow.slice(block.index + block[0].length).split(/\r?\n/);
  const schedules = [];
  for (const line of lines) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^ {4,}/.test(line)) break;
    const match = /^ {4,}- cron:\s*(?:'([^']+)'|"([^"]+)")\s*(?:#.*)?$/.exec(line);
    if (match) schedules.push(match[1] ?? match[2]);
    else if (/^\s*-/.test(line)) return []; // unknown list entry: do not report an incomplete schedule
  }
  return schedules;
}

async function currentWorkflow() {
  const branch = await get('/branches/master');
  const sha = branch.commit?.sha;
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid master commit');
  const url = 'https://raw.githubusercontent.com/TRW123123/signal-radar/' + sha + '/.github/workflows/collect.yml';
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error('Workflow unavailable: HTTP ' + response.status);
  const schedules = readDeclaredSchedule(await response.text());
  if (!schedules.length) throw new Error('Workflow schedule unavailable or unrecognized');
  return { sha, schedules };
}

async function get(path) {
  const res = await fetch(root + path, { signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'Signal-Radar-cadence-check' } });
  if (!res.ok) throw new Error(`GitHub API: HTTP ${res.status}`);
  return res.json();
}

async function main() {
const [rr, commits, workflow] = await Promise.all([
  get('/actions/workflows/collect.yml/runs?branch=master&per_page=16'),
  get('/commits?sha=master&path=frontend%2Fdata%2Fsnapshot.json&per_page=16'),
  currentWorkflow(),
]);
const runs = rr.workflow_runs.filter((r) => r.conclusion === 'success');
const dates = commits.filter((c) => c.commit.message.startsWith('data: ')).map((c) => c.commit.committer.date).sort();
console.log(JSON.stringify({
  checkedAt: new Date().toISOString(),
  declaredSchedules: workflow.schedules,
  workflowCommit: workflow.sha,
  note: 'Declared schedule is the current master configuration, not necessarily what older runs used. GitHub does not expose omitted run timestamps. Committer dates are not measurement timestamps; use prove-cadence.mjs for verified collection cadence.',
  runDuration: summary(runs.map((r) => minutes(r.updated_at, r.run_started_at))),
  observedStartGaps: summary(runs.slice(0, -1).map((r, i) => minutes(r.run_started_at, runs[i + 1].run_started_at))),
  snapshotCommitGapsByCommitterDate: summary(dates.slice(1).map((d, i) => minutes(d, dates[i]))),
  newestSnapshotCommitByCommitterDate: dates.at(-1) ?? null,
}, null, 2));
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
