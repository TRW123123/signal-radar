import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { archiveCsv, archiveReadingsHtml } from '../../scripts/build-archive-export.mjs';
test('archive readings retain exactly the same dated, filterable evidence as CSV in both static locales', () => {
  for (const [lang,rel] of [['de',''],['en','en/']]) {
    const html = readFileSync(new URL('../../frontend/originale/archiv/'+rel+'index.html',import.meta.url),'utf8');
    assert.match(html,/<a href="#readings">/);
    const section = archiveReadingsHtml(lang);
    assert.ok(html.includes('<!-- readings:begin -->\n'+section+'\n<!-- readings:end -->'));
    assert.equal((section.match(/<article>/g)||[]).length, archiveCsv(lang).trimEnd().split('\r\n').length-1);
    assert.equal((section.match(/data-period="annual"/g)||[]).length,2);
    assert.equal((section.match(/data-period="monthly"/g)||[]).length,10);
    assert.equal((section.match(/data-precision="missing"/g)||[]).length,2);
    assert.equal((section.match(/name="archive-slice"/g)||[]).length,4);
    assert.doesNotMatch(html,/<script\b/i);
    assert.equal((section.match(/<li[^>]+missing[^>]*>[^\n]*?archive-number">(?:No exact figure|Keine exakte Zahl)/g)||[]).length,2);
    const a=section.match(/https:\/\/[^"]+(?=")/g) || [];
    assert.equal(a.length,12);
    assert.equal(new Set(a).size,8);
  }
  assert.throws(()=>archiveReadingsHtml('fr'),/Unsupported archive language/);
});
