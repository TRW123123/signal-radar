import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {evaluateResults,MIN_DOMAINS} from '../../src/backtest/lib.ts';
import {nuclearArchiveAssessment,NUCLEAR_ARCHIVE} from '../../frontend/js/replay-evaluation.mjs';
const json = (file:string) => JSON.parse(readFileSync(new URL('../..'+file,import.meta.url),'utf8'));
test('neutral archived case exposes only the recorded levels and actual strict coverage',()=>{
  const keys=['zaporizhzhia-2022-03','control-nuclear-2022-01'];
  const events=json('/backtest/events.json');
  for(const [i,id] of keys.entries()){
    const raw=json('/backtest/results/history-'+id+'.json');
    assert.equal(raw.steps.length,[201,209][i]);
    assert.ok(raw.steps.every((x:{dataDomains:string[];level:number})=>x.level===0&&x.dataDomains.join()==='markets'));
    const e=evaluateResults([{file:id,result:raw}],[events.find((x:{id:string})=>x.id===id)]);
    const x=e.events[0]??e.controls[0];assert.equal(x.steps,[40,16][i]);assert.equal(x.domainsWithDataMedian,1);assert.equal(x.outcome,'nicht prüfbar');
  }
  assert.equal(MIN_DOMAINS,3);
  assert.deepEqual(json('/frontend/data/replays/nuclear-civil-archive.json'),{frames:json('/frontend/data/replays/'+keys[0]+'.json').frames.map((x:{level:number})=>({level:x.level}))});
  assert.equal(nuclearArchiveAssessment(NUCLEAR_ARCHIVE,'de')?.label,'NICHT PRÜFBAR');
  assert.match(nuclearArchiveAssessment(NUCLEAR_ARCHIVE,'en')!.summary,/40 test intervals.*16.*radiation/);
  assert.equal(nuclearArchiveAssessment({id:NUCLEAR_ARCHIVE.id},'en'),null);
});
