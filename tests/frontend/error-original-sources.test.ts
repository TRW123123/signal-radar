import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {errorOriginalSources} from '../../frontend/js/error-original-sources.js';

test('outage source links are static, present, language-specific and unique',()=>{
 for(const lang of ['de','en','https://bad.invalid']){
  const locale=lang==='en'?'en':'de';
  const {title,links}=errorOriginalSources(lang);
  assert.match(title,locale==='en'?/official sources/:/Amtliche Quellen/);
  assert.equal(links.length,3);
  assert.equal(new Set(links.map(l=>l.href)).size,3);
  for(const item of links){
   const u=new URL(item.href,'https://local.invalid');
   assert.equal(u.origin,'https://local.invalid');
   assert.equal(u.searchParams.get('lang'),locale);
   assert.ok(existsSync(new URL('../../frontend'+u.pathname+'index.html',import.meta.url)));
  }
 }
});
test('outage links are separate from the alert and use no data fetch',()=>{
 const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');
 const error=app.slice(app.indexOf('function renderFehler'),app.indexOf('// ---------- Sprache umschalten'));
 assert.match(error,/<\/section>\s*<section class="world-actions" aria-labelledby="outage-source-heading">/);
 assert.doesNotMatch(error,/fetch\(/);
});
