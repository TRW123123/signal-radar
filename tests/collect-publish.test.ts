import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve('scripts/collect-and-publish.sh');
const linux = process.platform === 'linux';
function run(cwd: string, command: string, ...args: string[]) {
  const r = spawnSync(command, args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return r.stdout.trim();
}
function fixture(t: { after: (fn: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), 'sr-collect-publish-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bare = join(dir, 'bare');
  run(dir, 'git', 'init', '--bare', '--initial-branch=master', bare);
  const remoteWriter = join(dir, 'remote-writer');
  run(dir, 'git', 'clone', bare, remoteWriter);
  run(remoteWriter, 'git', 'config', 'user.name', 'Simulated contributor');
  run(remoteWriter, 'git', 'config', 'user.email', 'contributor@example.test');
  mkdirSync(join(remoteWriter, 'frontend', 'data'), { recursive: true });
  mkdirSync(join(remoteWriter, 'data'));
  writeFileSync(join(remoteWriter, 'frontend/data/snapshot.json'), '{"count":1}\n');
  writeFileSync(join(remoteWriter, 'data/count'), '1\n');
  run(remoteWriter, 'git', 'add', '.');
  run(remoteWriter, 'git', 'commit', '-m', 'Initial state');
  run(remoteWriter, 'git', 'push', 'origin', 'master');
  const runner = join(dir, 'runner');
  run(dir, 'git', 'clone', '--depth=1', 'file://' + bare, runner);
  run(runner, 'git', 'config', 'user.name', 'Simulated runner');
  run(runner, 'git', 'config', 'user.email', 'runner@example.test');
  const command = join(dir, 'collect');
  writeFileSync(command, `#!/usr/bin/env bash
set -euo pipefail
dir="$1"
mode="$2"
writer="$dir/remote-writer"
count="$(cat data/count)"
echo "$count" >> "$dir/calls"
if [ "$mode" = data ] && [ "$count" = 1 ]; then
  echo 41 > "$writer/data/count"
  echo '{"count":41}' > "$writer/frontend/data/snapshot.json"
  git -C "$writer" add data/count frontend/data/snapshot.json
  git -C "$writer" commit -m 'Concurrent data'
  git -C "$writer" push origin master
elif [ "$mode" = unrelated ]; then
  echo 'contributor docs' > "$writer/README.md"
  git -C "$writer" add README.md
  git -C "$writer" commit -m 'Concurrent docs'
  git -C "$writer" push origin master
fi
echo $((count + 1)) > data/count
printf '{"schema":1,"mode":"live","generatedAt":"2026-12-07T08:35:02Z","scenarios":[{"id":"test"}],"count":%s}\\n' "$((count + 1))" > frontend/data/snapshot.json
`);
  const published = (file: string) => run(dir, 'git', '--git-dir=' + bare, 'show', 'master:' + file);
  const calls = () => readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
  return { dir, bare, runner, command, published, calls };
}

test('collection preserves and updates concurrently published data instead of publishing a stale merge', { skip: !linux }, (t) => {
  const f = fixture(t);
  run(f.runner, 'bash', script, 'bash', f.command, f.dir, 'data');
  assert.deepEqual(f.calls(), ['1', '41']);
  assert.equal(f.published('data/count'), '42');
  assert.equal(JSON.parse(f.published('frontend/data/snapshot.json')).count, 42);
  const snapshot = f.published('frontend/data/snapshot.json') + '\n';
  const marker = JSON.parse(f.published('frontend/data/snapshot-freshness.json'));
  assert.equal(marker.generatedAt, '2026-12-07T08:35:02Z');
  assert.equal(marker.snapshotBytes, Buffer.byteLength(snapshot));
  assert.equal(marker.snapshotSha256, createHash('sha256').update(snapshot).digest('hex'));
  assert.match(run(f.dir, 'git', '--git-dir=' + f.bare, 'log', '-1', '--format=%s', 'master'), /\[skip netlify\]$/);
});

test('unrelated concurrent commit is preserved without collecting a second time', { skip: !linux }, (t) => {
  const f = fixture(t);
  run(f.runner, 'bash', script, 'bash', f.command, f.dir, 'unrelated');
  assert.deepEqual(f.calls(), ['1']);
  assert.equal(f.published('README.md'), 'contributor docs');
  assert.equal(JSON.parse(f.published('frontend/data/snapshot.json')).count, 2);
});

test('no changes produce no commit or push, and non-master cannot publish', { skip: !linux }, (t) => {
  const f = fixture(t);
  run(f.runner, 'bash', script, 'true');
  assert.equal(f.published('frontend/data/snapshot.json'), '{"count":1}');
  run(f.runner, 'git', 'switch', '-c', 'experiment');
  const p = spawnSync('bash', [script, 'bash', f.command, f.dir, 'data'], { cwd: f.runner, encoding: 'utf8' });
  assert.equal(p.status, 2);
  assert.match(p.stderr, /Refusing to publish outside master/);
  assert.equal(f.published('frontend/data/snapshot.json'), '{"count":1}');
});

test('legacy git pull --rebase leaves a repeated snapshot collision unresolved', { skip: !linux }, (t) => {
  const f = fixture(t);
  run(f.runner, 'bash', f.command, f.dir, 'data');
  run(f.runner, 'git', 'add', 'data', 'frontend/data/snapshot.json');
  run(f.runner, 'git', 'commit', '-m', 'Legacy data generated from old inputs');
  for (let i = 0; i < 2; i++) {
    const p = spawnSync('git', ['pull', '--rebase', '--autostash'], { cwd: f.runner, encoding: 'utf8' });
    assert.notEqual(p.status, 0);
  }
  assert.equal(f.published('frontend/data/snapshot.json'), '{"count":41}');
});

const cli = resolve('src/cli.ts');
const currentSnapshot = '{"schema":1,"mode":"live","generatedAt":"2026-12-07T08:30:00Z","scenarios":[{"id":"test"}]}';
const nextTime = '2026-12-07T08:35:02Z';
const oldMarker = JSON.stringify({ schema: 1, mode: 'live', generatedAt: '2026-12-07T08:30:00Z',
  snapshotBytes: Buffer.byteLength(currentSnapshot), snapshotSha256: createHash('sha256').update(currentSnapshot).digest('hex') });

function liveRun(t: Parameters<typeof fixture>[0], situation: 'all-fail' | 'not-due' | 'partial') {
  const f = fixture(t);
  const writer = join(f.dir, 'remote-writer');
  writeFileSync(join(writer, 'frontend/data/snapshot.json'), currentSnapshot);
  writeFileSync(join(writer, 'frontend/data/snapshot-freshness.json'), oldMarker);
  if (situation === 'not-due') {
    mkdirSync(join(writer, 'data/state'));
    writeFileSync(join(writer, 'data/state/last-run.json'), '{"layer-usgs-quakes":"2026-12-07T08:30:00Z"}');
  }
  run(writer, 'git', 'add', '.');
  run(writer, 'git', 'commit', '-m', 'Previous valid live snapshot and marker');
  run(writer, 'git', 'push', 'origin', 'master');
  run(f.runner, 'git', 'pull', '--ff-only');
  const before = run(f.runner, 'git', 'rev-parse', 'HEAD');
  const preload = join(f.dir, 'mock-network.mjs');
  writeFileSync(preload, `import { appendFileSync } from 'node:fs';
globalThis.fetch = async (url) => {
  appendFileSync(${JSON.stringify(join(f.dir, 'network-calls'))}, String(url) + '\\n');
  if (${situation === 'partial'} && String(url).startsWith('https://earthquake.usgs.gov/')) {
    return new Response('{"type":"FeatureCollection","features":[]}', {status:200});
  }
  return new Response('service unavailable', {status:404});
};`);
  const only = situation === 'not-due' ? 'layer-usgs-quakes' : 'layer-usgs-quakes,layer-eonet';
  const env = {...process.env};
  delete env.SR_FIXTURES;
  const p = spawnSync('bash', [script, process.execPath, '--import', preload, cli, 'run', '--only', only,
    '--respect-intervals', '--now', nextTime, '--data', 'data', '--out', 'frontend/data/snapshot.json', '--seed', 'empty-seed-directory'], { cwd: f.runner, env, encoding: 'utf8' });
  assert.ifError(p.error);
  const networkCalls = () => readFileSync(join(f.dir, 'network-calls'), 'utf8').trim().split('\n');
  const remoteHead = () => run(f.dir, 'git', '--git-dir=' + f.bare, 'rev-parse', 'master');
  return {...f, before, p, networkCalls, remoteHead};
}

test('live publishing fails closed when all attempted sources fail', { skip: !linux }, (t) => {
  const f = liveRun(t, 'all-fail');
  assert.equal(f.networkCalls().length, 2);
  assert.equal(f.p.status, 1, f.p.stderr + f.p.stdout);
  assert.match(f.p.stderr, /Alle abgefragten Quellen fehlgeschlagen/);
  assert.equal(readFileSync(join(f.runner, 'frontend/data/snapshot.json'), 'utf8'), currentSnapshot);
  assert.equal(f.published('frontend/data/snapshot.json'), currentSnapshot);
  assert.equal(f.published('frontend/data/snapshot-freshness.json'), oldMarker);
  assert.equal(f.remoteHead(), f.before);
});

test('all collectors skipped: existing snapshot and marker stay byte-identical with no data commit', { skip: !linux }, (t) => {
  const f = liveRun(t, 'not-due');
  assert.equal(f.p.status, 0, f.p.stderr + f.p.stdout);
  assert.match(f.p.stdout, /Keine Quelle abgefragt/);
  assert.throws(f.networkCalls, {code: 'ENOENT'});
  assert.equal(readFileSync(join(f.runner, 'frontend/data/snapshot.json'), 'utf8'), currentSnapshot);
  assert.equal(f.published('frontend/data/snapshot.json'), currentSnapshot);
  assert.equal(f.published('frontend/data/snapshot-freshness.json'), oldMarker);
  assert.equal(f.remoteHead(), f.before);
});

test('partial success publishes even when the successful collector only supplied an empty map layer', { skip: !linux }, (t) => {
  const f = liveRun(t, 'partial');
  assert.equal(f.p.status, 0, f.p.stderr + f.p.stdout);
  assert.equal(f.networkCalls().length, 2);
  const report = JSON.parse(f.published('data/state/last-report.json'));
  assert.ok(report.reports.some((r: { id: string; ok: boolean; observations: number }) =>
    r.id === 'layer-usgs-quakes' && r.ok && r.observations === 0));
  assert.ok(report.reports.some((r: { id: string; ok: boolean }) => r.id === 'layer-eonet' && !r.ok));
  assert.notEqual(f.remoteHead(), f.before);
  const after = f.published('frontend/data/snapshot.json');
  assert.equal(JSON.parse(after).generatedAt, '2026-12-07T08:35:02.000Z');
  const marker = JSON.parse(f.published('frontend/data/snapshot-freshness.json'));
  assert.equal(marker.generatedAt, JSON.parse(after).generatedAt);
  assert.equal(marker.snapshotBytes, Buffer.byteLength(after));
  assert.equal(marker.snapshotSha256, createHash('sha256').update(after).digest('hex'));
});
