import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { decodeTvSnapshot, selectTvRevision } from '../../frontend/js/tv-revision.mjs';

const ts='2026-12-15T15:18:14.504Z';
const now=Date.parse('2026-12-15T21:15:00Z');
const bytes=(text, generatedAt=ts)=>new TextEncoder().encode(JSON.stringify({mode:'live',generatedAt,scenarios:[{id:'blackout',text}]}));
const m=(body, generatedAt=ts)=>({schema:1,mode:'live',generatedAt,snapshotBytes:body.length,snapshotSha256:createHash('sha256').update(body).digest('hex')});
test('same-time canonical revisions require exact marker; Raw ties and replayed fingerprints never replace',async()=>{
 const a=bytes('original'), b=bytes('corrected'), x=bytes('different Raw');
 const a1=await decodeTvSnapshot(a,m(a)), b1=await decodeTvSnapshot(b,m(b)), x1=await decodeTvSnapshot(x);
 const split=await decodeTvSnapshot(a,m(b));
 const original=selectTvRevision(a1,null,null,now);
 assert.equal(selectTvRevision(null,x1,original,now),original);
 assert.equal(selectTvRevision(split,x1,original,now),original);
 assert.equal(selectTvRevision(await decodeTvSnapshot(b),x1,original,now),original);
 const fixed=selectTvRevision(b1,x1,original,now);
 assert.notEqual(fixed,original); assert.equal(fixed.snapshot.generatedAt,ts);
 assert.equal(selectTvRevision(a1,x1,fixed,now),fixed);
 assert.equal(selectTvRevision(b1,a1,fixed,now),fixed);
 assert.equal(selectTvRevision(null,null,fixed,now),fixed);
});
test('a genuinely newer Raw snapshot remains the fallback and older versions are rejected',async()=>{
 const a=await decodeTvSnapshot(bytes('original'));
 const b=await decodeTvSnapshot(bytes('newer','2026-12-15T18:18:14Z'));
 const fixed=selectTvRevision(null,b,selectTvRevision(a,null,null,now),now);
 assert.equal(fixed.digest,b.digest);
 assert.equal(selectTvRevision(a,a,fixed,now),fixed);
});
