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
