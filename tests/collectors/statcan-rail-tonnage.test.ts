import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import collector,{parse,signalId,endpoint} from '../../src/collectors/statcan-rail-tonnage.ts';
const now=new Date('2026-12-17T20:20Z'),raw=readFileSync(new URL('../../fixtures/statcan/railway-tonnage-v74869.json',import.meta.url),'utf8');
test('real Canadian rail tonnes from the exact licensed vector',()=>{
 const rows=parse(raw,now);
 assert.equal(rows.length,24);
 assert.deepEqual(rows.slice(-2).map(o=>[o.meta?.period,o.value]),[['2026-08',32849419],['2026-09',32622960]]);
 assert.match(String(rows.at(-1)?.meta?.notice),/Statistics Canada.*2026-09/);
 assert.equal(collector.signals[0].weight,0);
});
test('reject other vectors and invalid, duplicate, nonpublic or early values',()=>{
 const a=JSON.parse(raw), p=a[0].object.vectorDataPoint;
 assert.throws(()=>parse(raw.replace('74869','74868'),now));
 assert.equal(parse(raw,new Date('2026-10-20Z')).at(-1)?.meta?.period,'2026-08');
 p.at(-1).symbolCode=1;assert.equal(parse(JSON.stringify(a),now).length,23);
 p.at(-1).symbolCode=0;p.shift();p.push({...p.at(-1)});assert.equal(parse(JSON.stringify(a),now).length,22);
});
test('fixed POST and no replacements of recorded reference month',async()=>{
 const ctx={now,http:{text:async(url:string,opts:{body:string;method:string})=>{assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.deepEqual(JSON.parse(opts.body),[{vectorId:74869,latestN:24}]);return raw.replace('32622960','32629999');}},storedTimes:async(i:string)=>i===signalId?[Date.parse('2026-09-30Z')]:[]};
 assert.equal((await collector.collect(ctx as never)).observations.at(-1)?.meta?.period,'2026-08');
});
