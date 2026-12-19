import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnapshotRefresh, canApplySnapshotOffer } from '../../frontend/js/snapshot-refresh.js';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const snap = (value: number, when = NOW, mode = 'live') => ({
  schema: 1, mode, generatedAt: new Date(when).toISOString(),
  scenarios: [{ id:'electricity', domains:[{ id:'demand', signals:[{id:'national-total',value}] }] }],
});

function context(value: ReturnType<typeof snap>, fallback = 'bundle') {
  let now = NOW; const events:string[] = [];
  let primary = value;
  let bundles = 0;
  const refresh = createSnapshotRefresh({
    read:async()=>primary, readBundle:async()=>{bundles++;return null;},
    displayed:()=>({snap:value,fallback}),
    visible:()=>true, now:()=>now, maxAgeMs:3600_000,
    intervalMs:1, onChange:(event:string)=>{events.push(event);if (event==='recovered') fallback='';},
  });
  return { refresh,events,bundles:()=>bundles, fallback:()=>fallback,
    poll:async(s:ReturnType<typeof snap>)=>{primary=s;now+=1000;await refresh.check();} };
}

test('a different primary at the same time does not relabel fallback or claim newer readings',async()=>{
  const existing=snap(100), changed=snap(110);
  const c=context(existing);
  await c.poll(changed);
  await c.poll(structuredClone(changed));
  assert.deepEqual(c.events,['available']);
  assert.equal(c.fallback(),'bundle');
  assert.equal(c.bundles(),0);
  assert.equal(c.refresh.pendingSameTimestamp(),true);
  assert.deepEqual(c.refresh.take(),{snap:changed,fallback:'',sameTimestamp:true});
  assert.equal(existing.scenarios[0].domains[0].signals[0].value,100);
});

test('exact match clears the fallback while removing a contradicting same-time offer',async()=>{
  const existing=snap(100), c=context(existing,'browser');
  await c.poll(snap(110));
  await c.poll(structuredClone(existing));
  assert.deepEqual(c.events,['available','recovered']);
  assert.equal(c.fallback(),'');
  assert.equal(c.refresh.hasPending(),false);
  assert.equal(c.bundles(),0);
});

test('an original revision never displaces a newer offer or upgrades a historical recording',async()=>{
  const c=context(snap(100));
  const later=snap(200,NOW+1000);
  await c.poll(later);
  await c.poll(snap(110));
  assert.deepEqual(c.events,['available']);
  assert.deepEqual(c.refresh.take(),{snap:later,fallback:''});
  const old=context(snap(100,NOW,'snapshot'));
  await old.poll(snap(100));
  assert.deepEqual(old.events,[]);
  assert.equal(old.fallback(),'bundle');
});

test('app may accept the non-identical primary only over a same-time live reserve and an explicit offer',()=>{
  const existing=snap(100), changed=snap(110);
  assert.equal(canApplySnapshotOffer({snap:changed,fallback:'',sameTimestamp:true},existing,'bundle'),true);
  assert.equal(canApplySnapshotOffer({snap:changed,fallback:'',sameTimestamp:true},existing,''),false);
  assert.equal(canApplySnapshotOffer({snap:changed,fallback:'bundle',sameTimestamp:true},existing,'bundle'),false);
  assert.equal(canApplySnapshotOffer({snap:changed,fallback:''},existing,'bundle'),false);
  assert.equal(canApplySnapshotOffer({snap:structuredClone(existing),fallback:'',sameTimestamp:true},existing,'bundle'),false);
  assert.equal(canApplySnapshotOffer({snap:snap(110,NOW-1000),fallback:'',sameTimestamp:true},existing,'bundle'),false);
  assert.equal(canApplySnapshotOffer({snap:snap(110,NOW+1000),fallback:''},existing,''),true);
  assert.equal(canApplySnapshotOffer({snap:changed,fallback:'',sameTimestamp:true},snap(100,NOW,'snapshot'),'bundle'),false);
});
