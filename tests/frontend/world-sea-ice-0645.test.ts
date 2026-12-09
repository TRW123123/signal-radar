import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('global-only monthly source cannot appear or count in regional source lists',()=>{
 const rows=[['global-only','monthly'],['eu','monthly'],['us','monthly'],['','radar']].map(([scope,type])=>{
  const card={hidden:true,hasAttribute:name=>name==='data-coverage-'+scope};
  return {card,dataset:{coverageType:type},closest:()=>card};
 });
 const section={querySelectorAll:()=>rows};
 const code=app.slice(app.indexOf('function applyWorldCoverageType('),app.indexOf('function updateWorldCoverageRegion('));
 const apply=new Function('$',code+';return applyWorldCoverageType;')(()=>null);
 for(const [region,filter,shown,count] of [['world','monthly',[0,1,2],3],['eu','monthly',[1],1],['us','monthly',[2],1],['world','radar',[3],3]]){
    assert.equal(apply(section,region,filter,'de').monthly,count);
    assert.deepEqual(rows.flatMap((e,i)=>e.card.hidden?[]:[i]),shown);
 }
 assert.match(app, /<li data-coverage-global-only hidden id="world-sea-ice"><a data-coverage-type="monthly"/);
});

test('both static source panels give distinct scoped poles, common month and reference, with a credible origin link',()=>{
 for (const lang of ['de','en']){
  const html=readFileSync(new URL('../../frontend/originale/meereis/'+(lang==='en'?'en/':'')+'index.html',import.meta.url),'utf8');
  assert.match(html,/1991–2020/);
  assert.match(html,/1979–2026/);
  assert.match(html,/https:\/\/climate\.copernicus\.eu\/sea-ice-cover-october-2026/);
  assert.equal((html.match(/<th scope="row">/g)||[]).length,2);
  assert.match(html,lang==='en'?/7\.1 million km²<\/td><td>−8\.5%<\/td><td>13th lowest/:/7,1 Mio\. km²<\/td><td>−8,5 %<\/td><td>13\.-niedrigster/);
  assert.match(html,lang==='en'?/16\.8 million km²<\/td><td>−9\.3%<\/td><td>2nd lowest/:/16,8 Mio\. km²<\/td><td>−9,3 %<\/td><td>2\.-niedrigster/);
  assert.doesNotMatch(html,/<script|<iframe|<img|<form/);
 }
});
