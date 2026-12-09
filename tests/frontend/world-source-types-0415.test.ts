import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('source type and geographic scope intersect without carrying unrelated rows into USA or EU',()=>{
 const rows=[['eu','demand'],['eu','monthly'],['us','monthly'],['world','radar']].map(([scope,type])=>{
  const card={hidden:false,hasAttribute:name=>name==='data-coverage-'+scope};
  return {card,dataset:{coverageType:type},closest:()=>card};
 });
 const section={querySelectorAll:s=>{assert.equal(s,'[data-coverage-type]');return rows;}};
 const status={textContent:''};
 const code=app.slice(app.indexOf('function applyWorldCoverageType('),app.indexOf('function updateWorldCoverageRegion('));
 const apply=new Function('$',code+';return applyWorldCoverageType;')(()=>status);
 for(const [region,type,indices,language] of [
   ['eu','monthly',[1],'de'],['us','monthly',[2],'en'],['us','demand',[],'de'],
   ['world','demand',[0],'en'],['eu','all',[0,1,3],'de'],['world','radar',[3],'en'],['world','all',[0,1,2,3],'en'],
 ]) {
   apply(section,region,type,language);
   assert.deepEqual(rows.flatMap((e,i)=>e.card.hidden?[]:[i]),indices);
   if(!indices.length) assert.match(status.textContent,/Keine Quellen/);
   else assert.match(status.textContent,new RegExp('^'+indices.length+' '));
 }
});

test('native selector labels monthly, direct sources, and radar separately',()=>{
 assert.match(app, /<label for="world-coverage-type">/);
 assert.match(app, /<option value="monthly">/);
 assert.match(app, /<option value="demand">/);
 assert.match(app, /<option value="radar">/);
 assert.match(app, /id="world-coverage-count" role="status"/);
 assert.match(app,/world-coverage-type'.*addEventListener\('change'/);
 const cover=app.slice(app.indexOf('id="world-source-coverage"'),app.indexOf('aria-labelledby="world-evidence-title"'));
 for(const line of cover.split('\n').filter(l=>l.includes('<li')))
   assert.match(line, /data-coverage-type="(?:monthly|annual|demand|radar)"/);
 assert.doesNotMatch(cover,/fetch\(/);
});
