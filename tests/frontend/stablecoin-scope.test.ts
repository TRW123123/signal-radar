import test from 'node:test';
import assert from 'node:assert/strict';
import {stablecoinReading} from '../../frontend/js/stablecoin-scope.mjs';
const a={id:'finance.crypto.stablecoin_depeg',sourceUrl:'https://defillama.com/docs/api',status:'active',unit:'%',ts:'2026-12-18T12:15:00Z',value:0.119,contribution:0};
const b={...a,id:'cyber.finance.stablecoin_peg_deviation',value:0.087,ts:'2026-12-18T22:45:00Z'};
const snap=(signals:unknown[])=>({generatedAt:'2026-12-18T22:48:00Z',scenarios:[{domains:[{signals}]}]});
test('same-provider readings name their separate UTC timestamps and never behave like independent or missing corroboration',()=>{
 const x=stablecoinReading(a,'de',snap([a,b]));
 assert.match(x.plain,/0,087 % um 2026-12-18 22:45 UTC.*12:15 UTC.*Keine unabhängige/);
 assert.equal(x.value,a.value);assert.equal(x.ts,a.ts);assert.equal(x.contribution,a.contribution);
 assert.match(stablecoinReading(b,'en',snap([a,b])).plain,/0\.119% at 2026-12-18 12:15 UTC.*22:45 UTC.*Not independent/);
 for(const peer of [{...b,status:'planned'},{...b,value:null},{...b,ts:'2026-12-19T00:00:00Z'},{...b,sourceUrl:'https://example.com/'}]){
  assert.doesNotMatch(stablecoinReading(a,'de',snap([peer])).plain,/derselben Quelle/);
 }
 const control={id:'finance.crypto.x'};assert.equal(stablecoinReading(control,'de',snap([a,b])),control);
});
