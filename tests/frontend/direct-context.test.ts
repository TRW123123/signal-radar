import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentVerdict, historicalContextText } from '../../frontend/g/current-verdict.js';

const now=Date.parse('2026-12-07T18:46:00Z');
const finance={
  id:'finance', level:3, coverage:{domainsWithData:3}, domains:['markets','credit','prices'].map((id,i)=>({
    id,active:i===0,signals:[{id,status:'active',fresh:true,baseline:{},value:100,anomaly:i===0?.8:0}],
  })),
};
const base={schema:1,mode:'live',generatedAt:new Date(now-60_000).toISOString(),scenarios:[finance]};
test('historical claim: fresh generic anomaly never changes market context into a yes/no claim',()=>{
  assert.equal(currentVerdict(base,'finance','primary',now).kind,'yes');
  for(const [lang,prefix,scope] of [
    ['de',/^In diesem Themenbereich/,/bestätigen oder widerlegen die damalige Behauptung nicht\.$/],
    ['en',/^The radar detects/,/do not confirm or disprove the historical claim\.$/],
  ] as const){
    const text=historicalContextText('yes',lang);
    assert.match(text,prefix);
    assert.match(text,scope);
    for(const kind of ['no','unclear','limited','too-little','not-current','inconsistent','unavailable']){
      const copy=historicalContextText(kind,lang);
      assert.match(copy,scope);
      assert.doesNotMatch(copy,/^(Ja|Nein|Yes|No)[,.]/i);
    }
    assert.match(historicalContextText('not-current',lang),lang==='de'?/^Keine Aussage/:/^No verdict/);
  }
});
