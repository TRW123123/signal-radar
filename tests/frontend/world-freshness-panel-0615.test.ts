import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../frontend/app.js',import.meta.url),'utf8');

test('world status keeps the dated Radar fetch separate across regions, including a delayed and unknown clock',()=>{
  const text=app.slice(app.indexOf('function refreshWorld()'),app.indexOf("  const links = $('world-findings');",app.indexOf('function refreshWorld()')))+'}';
  const elements=Object.fromEntries(['world-status','world-status-message','world-status-collection'].map(x=>[x,{textContent:'',classList:{toggle(){}},dataset:{}}]));
  const state={region:'world',welt:true};
  let model={live:true,text:'Covered',collection:'Radar collection: 10:00 UTC'};
  const refresh=new Function('$','zustand','worldStatus','regionCopy','sprache',text+';return refreshWorld;')(k=>elements[k],state,()=>model,{en:{limited:'Selected readings'}},'en');
  refresh();
  assert.equal(elements['world-status-message'].textContent,'Covered');
  assert.equal(elements['world-status-collection'].textContent,'Radar collection: 10:00 UTC');
  assert.equal(elements['world-status'].dataset.collectionState,'recent');
  state.region='us';
  refresh();
  assert.equal(elements['world-status-message'].textContent,'Selected readings');
  assert.equal(elements['world-status-collection'].textContent,'Radar collection: 10:00 UTC');
  model={live:false,text:'Collection delayed',collection:'Radar collection: 10:00 UTC (1 hr ago)'};
  refresh();
  assert.equal(elements['world-status-message'].textContent,'Collection delayed');
  assert.equal(elements['world-status-collection'].textContent,model.collection);
  assert.equal(elements['world-status'].dataset.collectionState,'not-current');
  model={live:false,text:'Unknown',collection:''};
  refresh();
  assert.equal(elements['world-status-collection'].hidden,true);
});

test('world separates the monthly archive shortcut from the prominent collection status',()=>{
  assert.match(app,/id="world-status" role="status" aria-atomic="true"/);
  assert.match(app,/id="world-status-collection" hidden/);
  assert.match(app,/data-world-source-type="monthly" hidden[^\n]*Monthly archive[^\n]*Monatsarchiv/);
  const world=app.slice(app.indexOf('function worldStatus()'),app.indexOf('const landingTopics'));
  assert.match(world,/aktuell\(\), ''\).*collection, live:false/);
});
