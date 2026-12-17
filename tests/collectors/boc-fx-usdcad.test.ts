import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,fixture,signals} from '../../src/collectors/boc-fx-usdcad.ts';
const f=()=>JSON.parse(readFileSync('fixtures/'+fixture,'utf8'));
const now=new Date('2026-12-17T14:30:00Z');
test('real indicative business-day CAD per USD rates, unscored',()=>{
 const rows=parse(f(),now);
 assert.equal(rows.length,60);
 assert.equal(rows.at(-1)?.value,1.4470);
 assert.equal(rows.at(-1)?.ts,'2026-12-16T00:00:00.000Z');
 assert.equal(rows.at(-2)?.value,1.4412);
 assert.equal(signals[0].weight,0); assert.equal(signals[0].observationOnly,true);
});
test('wrong quote, missing or conflicting rows, weekends and Toronto date bounds fail safely',()=>{
 const j=f(); j.seriesDetail.FXUSDCAD.metadata.unit='USD per CAD';assert.throws(()=>parse(j,now));
 const q=f();q.observations=[
   {d:'2026-12-15',FXUSDCAD:{v:'1.4400'}},{d:'2026-12-15',FXUSDCAD:{v:'1.4500'}},
   {d:'2026-12-13',FXUSDCAD:{v:'1.4200'}},{d:'2026-12-17',FXUSDCAD:{v:'1.9999'}},
   {d:'2026-12-14',FXUSDCAD:{v:null}},{d:'2026-12-16',FXUSDCAD:{v:'1.4470'}}
 ];
 assert.deepEqual(parse(q,new Date('2026-12-17T03:00:00Z')).map(x=>x.value),[1.447]);
});
