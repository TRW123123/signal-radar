import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse} from '../../src/collectors/rba-cash-rate-target.ts';
const raw=readFileSync('fixtures/rba/f1-firmmcrtd-tail.csv','utf8'),now=new Date('2026-12-18T02:45Z');
test('real RBA-owned target column: preserves row date, rejects Dec18 empty',()=>{
 const rows=parse(raw,now),last=rows.at(-1)!;
 assert.equal(last.value,4.85);assert.equal(last.meta?.referenceDay,'2026-12-17');
 assert.equal(last.meta?.publicationDate,'2026-12-18');assert.equal(collector.signals[0].weight,0);
 assert.ok(raw.split('\n').filter(Boolean).every(l=>l.split(',').length===2));
});
test('source pin, duplicates, actual zero, future',()=>{
 assert.throws(()=>parse(raw.replace('Source,RBA','Source,Other'),now),/wrong source/);
 const r=parse(raw+'17-Dec-2026,1.00\n19-Dec-2026,2.00\n',now);
 assert.equal(r.at(-1)?.meta?.referenceDay,'2026-12-16');
 assert.equal(parse(raw.replace('18-Dec-2026,\n','18-Dec-2026,0\n'),now).at(-1)?.value,0);
});
