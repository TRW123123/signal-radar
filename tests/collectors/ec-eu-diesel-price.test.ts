import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {link,parse,signal} from '../../src/collectors/ec-eu-diesel-price.ts';
const now=new Date('2026-12-17T22:15Z');
const raw=Buffer.from(readFileSync(new URL('../../fixtures/ec-oil/diesel.xlsx.b64',import.meta.url),'utf8'),'base64');
const html=readFileSync(new URL('../../fixtures/ec-oil/latest-with-taxes-link.html',import.meta.url),'utf8');
test('real dated EU weighted tax-inclusive diesel workbook',()=>{
 const row=parse(raw,now);
 assert.equal(row?.meta?.referenceDate,'2026-12-14');
 assert.equal(row?.meta?.sourceValue,1901.3109667467104);
 assert.equal(row?.value.toFixed(5),'1.90131');
 assert.equal(signal.weight,0);
 assert.match(link(html),/2026-09-21\.xlsx$/);
});
test('reject duplicate, tax-exclusive and outward links',()=>{
 assert.throws(()=>link(html+html));
 assert.throws(()=>link(html.replaceAll('with taxes','without taxes')));
 assert.throws(()=>link(html.replace('href="/document/','href="https://invalid.test/document/')));
});
test('reject truncated, encrypted, oversized and out-of-period archive',()=>{
 assert.throws(()=>parse(raw.subarray(0,100),now));
 const b=Buffer.from(raw);b.writeUInt16LE(1,6);assert.throws(()=>parse(b,now));
 assert.throws(()=>parse(Buffer.alloc(65000+1000),now));
 assert.equal(parse(raw,new Date('2026-12-14Z')),undefined);
 assert.equal(parse(raw,new Date('2027-01-20Z')),undefined);
});
