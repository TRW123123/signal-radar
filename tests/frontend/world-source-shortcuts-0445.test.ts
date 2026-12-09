import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('landing source totals are independent of active filter and do not count out-of-scope rows',()=>{
 const rows=[['eu','demand'],['eu','monthly'],['us','monthly'],['world','radar'],['eu','unrecognized']].map(([scope,type])=>{
  const card={hidden:false,hasAttribute:name=>name==='data-coverage-'+scope};
  return {card,dataset:{coverageType:type},closest:()=>card};
 });
 const section={querySelectorAll:()=>rows};
 const code=app.slice(app.indexOf('function applyWorldCoverageType('),app.indexOf('function updateWorldCoverageRegion('));
 const apply=new Function('$',code+';return applyWorldCoverageType;')(()=>null);
 assert.deepEqual(apply(section,'world','radar','de'),{monthly:2,demand:1,radar:1});
 assert.deepEqual(rows.map(x=>!x.card.hidden),[false,false,false,true,false]);
 assert.deepEqual(apply(section,'us','demand','de'),{monthly:1,demand:0,radar:1});
 assert.deepEqual(apply(section,'eu','monthly','en'),{monthly:1,demand:1,radar:1});
});
test('shortcuts operate the existing filter while keeping the shared region route',()=>{
 const start=app.indexOf("$('world-source-shortcuts').addEventListener('click'");
 assert.ok(start>0);
 const route=app.slice(start,app.indexOf("$('world-countries').addEventListener",start));
 assert.match(route,/sourceType\.value = button\.dataset\.worldSourceType/);
 assert.match(route,/updateWorldCoverageRegion\(zustand\.region\)/);
 assert.match(route,/heading\.focus/);
 assert.doesNotMatch(route,/location|fetch/);
 assert.ok(app.indexOf('id="world-source-shortcuts"')<app.indexOf('id="world-globe-frame"'));
});
