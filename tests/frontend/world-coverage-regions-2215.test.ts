import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('World source cards expose the correct scope after switches to and from USA',()=>{
 const cards=Array.from({length:4},()=>({hidden:false}));
 const note={hidden:true};
 const section={querySelectorAll(selector){assert.equal(selector,'[data-coverage-eu]');return cards;}};
 const lookup=id=>id==='world-source-coverage'?section:id==='world-coverage-us-note'?note:null;
 const start=app.indexOf('function updateWorldCoverageRegion(');
 const end=app.indexOf('function updateWorldRegion(',start);
 assert.ok(start>=0&&end>start);
 const update=new Function('$',app.slice(start,end)+';return updateWorldCoverageRegion;')(lookup);
 for(const [id,hidden] of [['world',false],['us',true],['eu',false],['us',true],['world',false]]){
   update(id);
   assert.ok(cards.every(card=>card.hidden===hidden),id);
   assert.equal(note.hidden,!hidden,id);
 }
 assert.match(app,/updateWorldCoverageRegion\(region\.id\);/);
 const coverage=app.slice(app.indexOf('id="world-source-coverage"'),app.indexOf('aria-labelledby="world-evidence-title"'));
 assert.equal((coverage.match(/<li data-coverage-eu>/g)||[]).length,4);
 assert.match(coverage, /Multiple regions.*Mehrere Regionen/);
 assert.doesNotMatch(coverage,/fetch\(/);
});
