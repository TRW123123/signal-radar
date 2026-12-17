import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from '../src/collectors/eurostat-industrial-production.ts';
import { countries, industryUrl, industryArchive, monthChoices, flagLabel } from '../frontend/messwertvergleich/industrie-data.mjs';

test('same-period industry choices with all four real Radar series',()=>{
 const upstream=JSON.parse(readFileSync('fixtures/eurostat/sts-inpr-m-bd-sca-i21.json','utf8'));
 const records=parse(upstream,new Date('2026-12-17T00:00:00Z'));
 const sources=new Map(Object.keys(countries).map(key=>[key,industryArchive(records.filter(row=>row.signalId.endsWith('_'+key)).map(row=>JSON.stringify({t:row.ts,v:row.value,m:row.meta})).join('\n'))]));
 const oct='2026-10';
 assert.deepEqual([...sources.values()].map(s=>s.get(oct).value),[89.4,103.6,94.4,103.6]);
 assert.equal(flagLabel(sources.get('es').get(oct).status),'Vorläufig (p)');
 assert.ok(sources.get('de').get(oct).updated?.endsWith('Z'));
 assert.ok(monthChoices(sources,['de','es']).includes(oct));
 assert.deepEqual(monthChoices(sources,[]),[]);
});

test('missing periods and duplicate conflicts are not synthesized',()=>{
 const record=(p,v,t=p+'-01T00:00:00.000Z',status='')=>JSON.stringify({t,v,m:{period:p,status}});
 const raw=[record('2026-10',102),record('2026-10',103),record('2026-09',101),record('2026-09',101),record('2026-52',100),record('2026-08',100,'2026-10-01T00:00:00.000Z'),record('2026-07',null),record('2026-06',99,undefined,'bad<script>')].join('\n');
 assert.deepEqual([...industryArchive(raw)], [['2026-09',{value:101,status:'',updated:null}]]);
 assert.throws(()=>industryArchive(' '.repeat(65537)));
 assert.throws(()=>industryUrl('../bad'));
 assert.equal(flagLabel('e'),'Eurostat-Kennzeichen (e)');
});

test('browser fetch rejects absent archives and overlong streams without converting either to observations',async()=>{
 const original=globalThis.fetch;
 const {fetchIndustry}=await import('../frontend/messwertvergleich/industrie-data.mjs');
 try{
  globalThis.fetch=async()=>new Response('not found',{status:404});
  await assert.rejects(fetchIndustry('es'),/nicht verfügbar/);
  globalThis.fetch=async(url,init)=>{
   assert.equal(url,industryUrl('es'));
   assert.equal(init?.credentials,'omit');
   assert.equal(init?.redirect,'error');
   return new Response(' '.repeat(65537));
  };
  await assert.rejects(fetchIndustry('es'),/Archivgröße/);
 }finally{globalThis.fetch=original;}
});
