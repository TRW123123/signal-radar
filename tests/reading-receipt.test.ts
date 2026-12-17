import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {parse} from '../src/collectors/eurostat-industrial-production.ts';
import {receiptContext, seriesUrl, matchReceiptRow, makeReceipt} from '../frontend/js/reading-receipt.mjs';

const id='finance.real_economy.industrial_production_es';
const when=new Date('2026-12-17T09:40:29.110Z');
const input=JSON.parse(readFileSync('fixtures/eurostat/sts-inpr-m-bd-sca-i21.json','utf8'));
const row=parse(input,when).find(item=>item.signalId===id && item.meta?.period==='2026-10')!;
const line=JSON.stringify({t:row.ts,v:row.value,m:row.meta});
const snapshot={mode:'live',generatedAt:when.toISOString()};
const signal={id,name:'Industrie Spanien',unit:'Indexpunkte',value:row.value,ts:row.ts,status:'active',license:'Eurostat, Wiederverwendung mit Quellenangabe',sourceUrl:'https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en'};
const reading=receiptContext(signal,snapshot)!;

test('one direct portable receipt backed by unchanged original Eurostat row and explicit provisional flag',async()=>{
 const result=await makeReceipt(reading,'de',async(url, options)=>{
   assert.equal(url,seriesUrl(id));
   assert.equal(options?.credentials,'omit');
   assert.equal(options?.redirect,'error');
   return new Response(line+'\r\n');
 });
 assert.equal(result.filename,'signal-radar-'+id+'-2026-10.txt');
 assert.ok(result.text.includes('Wert: 103,6 Indexpunkte'));
 assert.ok(result.text.includes('Vorläufig; Eurostat-Kennzeichen: p'));
 assert.ok(result.text.includes('Radar-Datenstand (UTC): 2026-12-17T09:40:29.110Z'));
 assert.ok(result.text.includes('Primärquelle: '+signal.sourceUrl));
 assert.ok(result.text.includes('\n'+line+'\n'));
 assert.ok(result.text.includes(createHash('sha256').update(line).digest('hex')));
});
test('refuses revised, conflicting, missing or unsupported rows and invalid snapshot types',async()=>{
 assert.throws(()=>matchReceiptRow(line+'\n'+line,reading));
 assert.throws(()=>matchReceiptRow(line,{...reading,value:99}));
 assert.throws(()=>matchReceiptRow(line,{...reading,ts:'2026-11-01T00:00:00.000Z'}));
 assert.throws(()=>seriesUrl('../unknown'));
 assert.equal(receiptContext({...signal,id:'blackout.other.xy'},snapshot),null);
 assert.equal(receiptContext({...signal,sourceUrl:'https://wrong.example'},snapshot),null);
 assert.equal(receiptContext(signal,{...snapshot,mode:'demo'}),null);
 await assert.rejects(makeReceipt(reading,'en',async()=>new Response(' '.repeat(65537))));
});
test('FTA preserve estimate and reporting-count caveats, not a statement of unique riders',async()=>{
 const id='finance.real_economy.wa_transit_boardings';
 const fta={...signal,id,unit:'Einstiege',value:22057782,
  license:'USGOV_WORKS', sourceUrl:'https://www.transit.dot.gov/ntd/data-product/monthly-module-adjusted-data-release'};
 const reading=receiptContext(fta,snapshot)!;
 const row={t:reading.ts,v:reading.value,m:{period:'2026-10',scope:'WA · Full Reporter · UPT',adjustedOrEstimatedAllowed:true,reportingRows:61}};
 const result=await makeReceipt(reading,'en',async()=>new Response(JSON.stringify(row)));
 assert.ok(result.text.includes('22,057,782 boardings'));
 assert.ok(result.text.includes('may contain estimates and revisions (61 reporting series)'));
 assert.throws(()=>matchReceiptRow(JSON.stringify({...row,m:{...row.m,reportingRows:60}}),reading));
});
