import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ids, parse, aggregate, maxAge } from '../cloudflare/noaa-waves-data.mjs';
const ms=Date.parse('2026-12-16T19:40:00Z'), now=ms+20*60_000;
const fixtures=ids.map(id=>readFileSync(new URL('../fixtures/noaa-ndbc/'+id+'-2026-12-16T19-40Z.txt',import.meta.url),'utf8'));
test('real NOAA excerpt, same observed UTC and regional median',()=>{
 const rows=fixtures.map(t=>parse(t,now));
 assert.deepEqual(rows,[{ms,m:1.3},{ms,m:0.7},{ms,m:2.1}]);
 assert.deepEqual(aggregate(rows,now),{coverage:3,total:3,median:1.3,newest:new Date(ms).toISOString(),oldest:new Date(ms).toISOString()});
});
test('ignore MM at head, keep valid previous observation',()=> {
 const [header,units,head,...rest]=fixtures[0].split('\n');
 const bad=head.trim().split(/\s+/);bad[8]='MM';
 assert.deepEqual(parse([header,units,bad.join(' '),...rest].join('\n'),now),{ms:ms-20*60_000,m:1.2});
});
test('reject wrong units, future and stale observations; never substitute zero for missing',()=>{
 assert.equal(parse(fixtures[0].replace('     m   sec','    ft   sec'),now),null);
 assert.equal(parse(fixtures[0],ms+maxAge),null);
 assert.equal(parse(fixtures[0].split('\n').slice(0,3).join('\n'),ms-1),null);
 assert.equal(aggregate([null,{ms,m:1.3},null],now).median,null);
 assert.equal(aggregate([{ms,m:0.7},{ms:ms-20*60_000,m:1.3},{ms:ms-40*60_000,m:2.5}],now).median,1);
});
