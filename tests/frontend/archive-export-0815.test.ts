import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { archiveCsv } from '../../scripts/build-archive-export.mjs';

const path = (p:string) => new URL('../../frontend/' + p, import.meta.url);
const read = (p:string) => readFileSync(path(p),'utf8');

test('CSV download is linked without JavaScript and publishable for each locale', () => {
  for (const [lang, file, sub] of [['de','messwerte',''],['en','readings','en/']]) {
    const html = read('originale/archiv/' + sub + 'index.html');
    assert.match(html,new RegExp('href="/originale/archiv/'+file+'\\.csv" download'));
    assert.doesNotMatch(html,/<script\b/i);
    assert.equal(read('originale/archiv/' + file + '.csv'), archiveCsv(lang));
    assert.deepEqual([...html.matchAll(/<section id="(world|eu|us)"/g)].map(m=>m[1]),['world','eu','us']);
  }
  assert.match(read('app.js'), /Data archive with CSV export' : 'Datenarchiv mit CSV-Download/);
});
test('both locale exports retain provenance and separate unavailable from known directions', () => {
  for (const [lang, sep] of [['de',';'], ['en',',']]) {
    const csv = archiveCsv(lang);
    assert.equal(csv.charCodeAt(0),0xfeff);
    const lines = csv.trimEnd().split('\r\n').slice(1);
    assert.equal(lines.length, 12);
    const rows = lines.map((row:string) => {
      // The CSV fixture includes quoted separators; use tokenization to validate structure.
      const fields = [...row.matchAll(new RegExp('(?:^|'+sep+')(?:"((?:[^"]|"")*)"|([^'+sep+']*))','g'))].map(m=>m[1]??m[2]);
      assert.equal(fields.length,8);
      assert.match(fields[2],/^20\d\d(?:-\d\d)?$/);
      assert.match(fields[7],/^https:\/\/(?:climate\.copernicus\.eu|ec\.europa\.eu|www\.bls\.gov|www\.bea\.gov)\//);
      assert.doesNotMatch(fields[1],/^[=+@\-]/);
      return fields;
    });
    assert.equal(new Set(rows.map(r=>r[7])).size,8);
    assert.equal(rows.filter(r=>!r[4]).length,2);
    const cpi = rows.find(r=>r[3]==='2025-10')!;
    assert.equal(cpi[4],'');
    assert.match(cpi[6],/Nicht verfügbar|Unavailable/);
    const real = rows.find(r=>/Preisbereinigte|Real consumer spending/.test(r[1]))!;
    assert.equal(real[4],'');
    assert.match(real[6],/Rückgang|Decline/);
    assert.ok(rows.some(r=>r[4]===(lang==='de'?'-8,5':'-8.5')));
    assert.ok(rows.some(r=>r[4]===(lang==='de'?'26,9':'26.9')));
  }
  assert.throws(()=>archiveCsv('fr'),/Unsupported archive language/);
});
