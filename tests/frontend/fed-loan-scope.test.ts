import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fedLoanReading} from '../../frontend/js/fed-loan-scope.mjs';
import collector from '../../src/collectors/fred.ts';
const json=(p:string)=>JSON.parse(readFileSync(new URL('../..'+p,import.meta.url),'utf8'));
test('Fed Wednesday loan total and included primary credit keep the existing values, scoring and IDs',()=>{
 const snapshot=json('/frontend/data/snapshot.json');const catalog=json('/catalog/signals/finance.json');
 const cases=[['fed_btfp_other_credit','WLCFLL'],['fed_discount_window','WLCFLPCL']];
 for(const [suffix,series] of cases){
  const id='finance.money_market.'+suffix;
  const sig=snapshot.scenarios.find(s=>s.id==='finance').domains.flatMap(d=>d.signals).find(s=>s.id===id);
  const a=fedLoanReading(sig), b=fedLoanReading(sig,'en');
  for(const result of [a,b]){const {name,plain,sourceName,sourceUrl,...rest}=result;const {name:oldName,plain:oldPlain,sourceName:oldSource,sourceUrl:oldUrl,...input}=sig; assert.deepEqual(rest,input);assert.equal(sourceUrl,'https://fred.stlouisfed.org/series/'+series);}
  const c=catalog.find(s=>s.id===id), f=collector.signals.find(s=>s.id===id);
  assert.equal(c.name,a.name);assert.equal(f.plain,a.plain);
  assert.match(a.plain,/Mittwoch/);assert.match(b.plain,/Wednesday/);
  assert.match(a.plain,/Primärkredit/);
 }
 const unaffected={id:'finance.money_market.sofr_tail',name:'unchanged'};
 assert.equal(fedLoanReading(unaffected),unaffected);
});
