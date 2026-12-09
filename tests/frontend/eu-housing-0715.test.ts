import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('annual housing is grouped in the dated archive, scoped away from the USA and not labeled live',()=>{
 const line=app.split('\n').find(x=>x.includes('id="world-eu-housing"'))!;
 assert.match(line,/<li data-coverage-eu /);
 assert.match(line,/data-coverage-type="annual"/);
 assert.match(line,/2025.*Not live.*Jahreswerte 2025.*Nicht live/);
 const impl=app.slice(app.indexOf('function applyWorldCoverageType('),app.indexOf('function updateWorldCoverageRegion('));
 const apply=new Function('$',impl+';return applyWorldCoverageType;')(()=>null);
 const card={hasAttribute:(x:string)=>x==='data-coverage-eu',hidden:false};
 const section={querySelectorAll:()=>[{dataset:{coverageType:'annual'},closest:()=>card}]};
 for (const [region,filter,count,hidden] of [['world','monthly',1,false],['eu','monthly',1,false],['us','monthly',0,true],['eu','demand',1,true]]){
   assert.equal(apply(section,region,filter,'en').monthly,count);
   assert.equal(card.hidden,hidden);
 }
});

test('both static source panels preserve the reported groups, dates, direction and same-source definitions',()=>{
 for (const [locale,rel,overall,younger] of [['de','','16,8 %','26,9 %'],['en','en/','16.8%','26.9%']]){
   const html=readFileSync(new URL('../../frontend/originale/wohnen-eu/'+rel+'index.html',import.meta.url),'utf8');
   assert.ok(html.includes('lang="'+locale+'"'));
   assert.ok(html.includes(overall)&&html.includes(younger));
   assert.ok(html.includes('2026-09-29')&&html.includes('ddn-20260929-2')&&html.includes('2025'));
   const snapshotTable=html.match(/<table>[\s\S]*?<\/table>/)?.[0] ?? "";
   assert.equal((snapshotTable.match(/<th scope="row">/g)||[]).length,5);
   assert.doesNotMatch(html,/<script|<iframe|<img|<form/);
 }
});
