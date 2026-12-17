import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from '../src/collectors/elexon-indo.ts';
import {calendar,audit,choices,readArchive,markerTime} from '../frontend/messwertvergleich/indo-coverage.mjs';
const raw=(day:string)=>parse(JSON.parse(readFileSync('fixtures/elexon-indo-'+day+'.json','utf8')),day,new Date('2026-12-17T13:40:00Z')).map(x=>JSON.stringify({t:x.ts,v:x.value,m:x.meta})).join('\n');
test('real archived London settlement DST days have 46 and 50 exact half-hours',()=>{
 for(const [d,n] of [['2026-03-29',46],['2026-10-25',50]] as const){
  const cutoff=Date.parse('2026-12-17T13:40Z');
  const ps=audit(d,cutoff,readArchive(raw(d),cutoff));
  assert.equal(ps.length,n);assert.ok(ps.every(p=>p.status==='saved'));
 }
});
test('elapsed gap, 15-minute grace, future and conflicting data remain distinct',()=>{
 const d='2026-12-17',cutoff=Date.parse(d+'T13:40Z'), lines=raw(d).split('\n');
 const x=JSON.parse(lines[2]);x.v++;
 const rows=readArchive([lines[0],...lines.slice(2,26),JSON.stringify(x)].join('\n'),cutoff), ps=audit(d,cutoff,rows);
 assert.equal(ps.length,48);assert.equal(ps[0].status,'saved');assert.equal(ps[1].status,'absent');assert.equal(ps[2].status,'absent');
 assert.equal(ps[26].status,'grace');assert.equal(ps[27].status,'future');assert.deepEqual(choices(rows,cutoff),[d]);
 assert.equal(new Date(calendar('2026-10-25')[0].start).toISOString(),'2026-10-24T23:00:00.000Z');
 assert.throws(()=>markerTime({mode:'demo'}));
});
