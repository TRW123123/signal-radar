// Manual capture only. No schedule, scoring integration, or browser request to Copernicus.
import { readFile, writeFile } from 'node:fs/promises';
import { createPilot, PILOT_URL } from '../frontend/js/copernicus-pilot.mjs';
const arg = process.argv.slice(2);
if (arg.length !== 1 && arg.length !== 3) throw new Error('Usage: capture-copernicus-pilot.mjs OUTPUT [CAPTURED_RAW ACTUAL_UTC_TIME]');
const [output, fixture, capturedAt] = arg;
let body, retrievedAt;
if (fixture) {
  body = await readFile(fixture, 'utf8');
  retrievedAt = capturedAt;
} else {
  const response = await fetch(PILOT_URL, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Copernicus response unavailable');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 48_000) throw new Error('Copernicus public page exceeds pilot limit');
    chunks.push(chunk);
  }
  body = Buffer.concat(chunks).toString('utf8');
  retrievedAt = new Date().toISOString();
}
const pilot = createPilot(JSON.parse(body), retrievedAt);
await writeFile(output, JSON.stringify(pilot, null, 2) + '\n');
console.log(pilot.retrievedAt + ' · ' + (pilot.card?.code ?? 'no eligible record'));
