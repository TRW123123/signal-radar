import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
const input = 'frontend/data/snapshot.json';
const output = 'frontend/data/snapshot-freshness.json';
const bytes = await readFile(input);
const snap = JSON.parse(bytes);
if (snap.schema !== 1 || snap.mode !== 'live'
  || typeof snap.generatedAt !== 'string' || !Number.isFinite(Date.parse(snap.generatedAt))
  || !Array.isArray(snap.scenarios) || !snap.scenarios.length) {
  throw new Error('Refusing to publish freshness for invalid or non-live snapshot');
}
const marker = {
  schema: 1, mode: 'live', generatedAt: snap.generatedAt,
  snapshotBytes: bytes.length, snapshotSha256: createHash('sha256').update(bytes).digest('hex'),
};
await writeFile(output + '.tmp', JSON.stringify(marker) + '\n');
await rename(output + '.tmp', output);
