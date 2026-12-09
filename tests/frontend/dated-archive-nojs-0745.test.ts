import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const path = (p:string) => new URL('../../frontend/' + p, import.meta.url);
const read = (p:string) => readFileSync(path(p),'utf8');

test('static fallback exposes both regional archive languages while keeping raw JSON separate', () => {
  const block = read('index.html').match(/<noscript>(.*?)<\/noscript>/s)?.[1];
  assert.ok(block);
  assert.match(block,/href="\/originale\/archiv\/"/);
  assert.match(block,/href="\/originale\/archiv\/en\/"/);
  assert.match(block,/href="data\/snapshot\.json"/);
});
test('date archive has only the independently dated scoped routes in both languages', () => {
  const app = read('app.js');
  const toArchive = (a:string) => [...a.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  const cards = app.split('\n').filter(l=> /data-coverage-type="(monthly|annual)"/.test(l) && /<a /.test(l));
  for (const [locale,suffix] of [['de',''],['en','en/']]) {
    const html = read('originale/archiv/' + suffix+'index.html');
    assert.match(html,new RegExp('<html lang="'+locale+'"'));
    assert.doesNotMatch(html,/<script\b|<iframe\b|<form\b/i);
    assert.deepEqual([...html.matchAll(/href="#(world|eu|us)"/g)].map(m=>m[1]),['world','eu','us']);
    for (const [id,scope] of [['world','global-only'],['eu','eu'],['us','us']]) {
      const expected = cards.filter(l=>l.includes('data-coverage-'+scope)).map(l=>l.match(/href="([^"]+)"/)![1].split('${')[0]).map(u=>u.startsWith('/') ? u+suffix : u).sort();
      if (id==='eu') expected.push('/originale/internetzugang-eu/'+suffix, '/originale/bildung-eu/'+suffix);
      expected.sort();
      const p=html.match(new RegExp('<section id="'+id+'"[^>]*>(.*?)</section>','s'));
      assert.ok(p);
      const urls=toArchive(p[1]).sort();
      assert.deepEqual(urls,expected);
      for (const u of urls.filter(u=>u.startsWith('/'))) assert.doesNotMatch(read(u.slice(1)+'index.html'),/<script\b|<iframe\b/i);
    }
  }
});
