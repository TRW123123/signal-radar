import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerDayReading,STATUS_LINKS} from '../../frontend/js/ai-provider-day.mjs';
test('exact former-day zeros are not current status and numeric data do not change',()=>{
 const s={id:'ai.platforms.anthropic_incident_starts',ts:'2026-12-17T00:00:00.000Z',value:0,contribution:0.012,baseline:{n:21}};
 const now=Date.parse('2026-12-18T16:54:58.660Z'), v=providerDayReading(s,'de',now);
 assert.match(v.plain,/17 \(UTC\).*nicht laufende Störungen oder die aktuelle Verfügbarkeit/);
 const {name,plain,...rest}=v;assert.deepEqual(rest,s);
 assert.match(providerDayReading(s,'en',now).plain,/not ongoing incidents or current availability/);
 assert.match(providerDayReading({...s,ts:'2026-12-18T00:00:00.000Z'},'de',now).plain,/nicht verifiziert/);
 assert.match(providerDayReading({...s,ts:null},'de',now).plain,/nicht verifiziert/);
 const other={...s,id:'ai.platforms.synthetic'};assert.equal(providerDayReading(other,'de',now),other);
 assert.deepEqual(STATUS_LINKS.map(x=>x.href),['https://status.openai.com/','https://status.claude.com/']);
});
