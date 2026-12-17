import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, signals } from '../../src/collectors/eurostat-industrial-production.ts';

const raw=JSON.parse(readFileSync(new URL('../../fixtures/eurostat/sts-inpr-m-bd-sca-i21.json',import.meta.url),'utf8'));
const now=new Date('2026-12-17T08:18:00Z');
test('real Eurostat response: country index order, official period and provisional metadata',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,88);
 const month=Object.fromEntries(rows.filter(o=>o.ts.startsWith('2026-10')).map(o=>[o.signalId.split('_').at(-1),o.value]));
 assert.deepEqual(month,{de:89.4,fr:103.6,it:94.4,es:103.6});
 assert.equal(rows.find(o=>o.signalId.endsWith('_es')&&o.ts.startsWith('2026-10'))?.meta?.status,'p');
 assert(signals.every(s=>s.weight===0&&s.observationOnly));
});
test('unknown dimension, sparse data and future months fail closed instead of becoming zero',()=>{
 assert.throws(()=>parse({...raw,dimension:{}},now));
 assert.deepEqual(parse({...raw,value:{}},now),[]);
 assert.equal(parse(raw,new Date('2026-10-15Z')).some(x=>x.ts.startsWith('2026-10')),false);
});
