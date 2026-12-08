import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCollectionLabel} from '../../frontend/js/world-overview.js';

const at=Date.parse('2026-12-08T19:44:10Z');
const snap={mode:'live',generatedAt:new Date(at).toISOString()};
const label=(age,lang='de',fallback=false,s=snap)=>worldCollectionLabel(s,at+age,lang==='de'?'de-DE':'en-US',lang,fallback);
test('latest and degraded collection clocks are explicitly distinct from a measurement time',()=>{
 assert.equal(label(59*60_000),'Radar-Abruf: 19:44 UTC');
 assert.equal(label(60*60_000),'Radar-Abruf: 19:44 UTC (vor 1 Std.)');
 assert.match(label(3.5*3600_000,'en'),/^Radar collection: 19:44 UTC \(3 h(?:r)?s?\.?(?: ago)\)$/);
 assert.match(label(25*3600_000),/8.*Dez.*19:44 UTC \(vor 1 Tag\)/);
 assert.match(label(8*60_000,'de',true),/19:44 UTC \(vor 8 Min\.\)/);
 assert.doesNotMatch(label(8*60_000),/vor /);
});
test('a recording is not an elapsed live collection; demo, future and invalid timestamps are not clocks',()=>{
 assert.match(label(72*3600_000,'de',false,{...snap,mode:'snapshot'}),/^Stand der Aufzeichnung: /);
 assert.doesNotMatch(label(72*3600_000,'de',false,{...snap,mode:'snapshot'}),/vor /);
 for(const val of [label(0,'de',false,{...snap,mode:'demo'}),label(-1),label(0,'de',false,{...snap,generatedAt:'unbekannt'})])assert.equal(val,'');
});
