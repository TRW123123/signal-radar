import test from 'node:test';
import assert from 'node:assert/strict';
import {regionFeedCopy} from '../../frontend/js/region-feed-copy.mjs';
import {snapshotAvailability} from '../../frontend/js/snapshot-availability.js';
test('storage/observation TTL cannot label a snapshot as current past its site assessment deadline',()=>{
 const snap={mode:'live',generatedAt:'2026-12-18T22:48:12.004Z'};
 const stamp='18.12. 22:48 UTC';
 const html=(minutes:number,lang='de')=>regionFeedCopy('fresh',snapshotAvailability(snap,Date.parse(snap.generatedAt)+minutes*60000).live,16,16,stamp,lang);
 assert.match(html(59).scope,/16 aktuell.*16 im letzten Datenstand/);
 assert.equal(html(60).scope,`16 Messreihen im letzten Datenstand · Keine aktuelle Bewertung · ${stamp}`);
 assert.doesNotMatch(html(60).empty,/aktuellen Messreihen/);
 assert.match(html(179,'en').scope,/16 series in the last snapshot · Not a current assessment/);
 assert.match(regionFeedCopy('stale',true,0,16,stamp,'en').scope,/Not a current assessment/);
 assert.doesNotMatch(regionFeedCopy('unavailable',false,0,0,stamp,'de').scope,/UTC/);
});
