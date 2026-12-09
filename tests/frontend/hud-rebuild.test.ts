import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync('frontend/index.html', 'utf8');
const app = readFileSync('frontend/app.js', 'utf8');
const globus = readFileSync('frontend/js/globus.js', 'utf8');

test('tactical HUD frontend has clean structure, CSP, and no off-topic Eurostat/climate links', () => {
  assert.match(html, /<title>Signal Radar/i);
  assert.ok(html.includes('id="globe-canvas"'));
  assert.ok(html.includes('id="utc-clock"'));
  assert.ok(html.includes('id="scenario-list"'));
  assert.ok(html.includes('id="conv-steps"'));
  assert.ok(html.includes('id="timeline-chart"'));
  assert.ok(html.includes('id="replay-grid"'));
  assert.ok(html.includes('id="rumor-grid"'));

  for (const banned of ['bildung-eu', 'wohnen-eu', 'internetzugang-eu', 'meereis', 'Waldfläche', '/originale/archiv']) {
    assert.ok(!html.includes(banned), `index.html should not reference ${banned}`);
    assert.ok(!app.includes(banned), `app.js should not reference ${banned}`);
  }
  assert.ok(!existsSync('frontend/originale/bildung-eu'));
  assert.ok(!existsSync('frontend/originale/wohnen-eu'));
  assert.ok(!existsSync('frontend/originale/internetzugang-eu'));
  assert.ok(!existsSync('frontend/originale/meereis'));
  assert.ok(!existsSync('frontend/originale/archiv'));
});

test('globe strictly clips surface markers inside the sphere and passes no outer floating ring', () => {
  assert.ok(globus.includes('ctx.clip()'));
  assert.ok(app.includes('ring: []'));
  assert.ok(!app.includes('style="'), 'app.js must not use inline style attributes (blocked by CSP style-src self)');
});

test('security-relevant original grid and macro sources remain accessible', () => {
  for (const kept of [
    'frontend/originale/strom/index.html',
    'frontend/originale/strom-fr/index.html',
    'frontend/originale/fluege-eu/index.html',
    'frontend/originale/preise-us/index.html',
    'frontend/originale/konsum-us/index.html',
    'frontend/originale/arbeitsmarkt-eu/index.html',
    'frontend/originale/dienstleistungen-eu/index.html',
    'frontend/faelle/iberien-2025/index.html',
    'frontend/faelle/brasilien-2023/index.html',
  ]) {
    assert.ok(existsSync(kept), `expected ${kept} to remain`);
  }
});
