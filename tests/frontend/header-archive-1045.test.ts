import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const get = (p:string) => readFileSync(new URL('../../frontend/'+p,import.meta.url),'utf8');

test('home archive is a native header destination independent of pending snapshot and locale', () => {
  const page=get('index.html');
  assert.match(page,/<header[^>]*>[\s\S]*id="kopf-archiv" href="\/originale\/archiv\/"[\s\S]*?<\/header>/);
  assert.match(page,/<main id="inhalt"[^>]*aria-busy="false">/);
  assert.match(page,/id="start-laden" role="status" hidden/);
  assert.match(page,/<noscript>[^<]*<p[\s\S]*?href="\/originale\/archiv\/en\/"/);
  const app=get('app.js');
  assert.match(app,/archiv.href = sprache === 'en' \? '\/originale\/archiv\/en\/' : '\/originale\/archiv\/';/);
  assert.ok(app.indexOf("  $('start-laden').hidden = false;") < app.indexOf('const [snap] = await Promise.all'));
});
