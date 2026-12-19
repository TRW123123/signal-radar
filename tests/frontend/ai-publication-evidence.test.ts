import test from 'node:test';
import assert from 'node:assert/strict';
import {aiPublicationEvidence} from '../../frontend/js/ai-publication-evidence.mjs';
const a={state:'assessed',capturedLevel:1};
const nvd={id:'ai.supply_chain.cve_ai_keywords',status:'active',ts:'2026-12-17T00:00:00Z',value:44,contribution:.48};
const s={id:'ai',level:1,activeDomains:1,domains:[
 {id:'supply_chain',active:true,signals:[nvd]},
 {id:'platforms',active:false,signals:[{id:'provider',contribution:0}]},
]};
test('NVD-only attribution preserves historical, multi-source, calm and unrelated cases',()=>{
 assert.match(aiPublicationEvidence(s,a,'de')?.title??'',/Datenbank/);
 assert.match(aiPublicationEvidence(s,a,'de')!.text,/44.*2026-12-17.*keinen aktuellen|44.*2026-12-17.*weder einen aktuellen/);
 const historical=aiPublicationEvidence(s,{...a,state:'not-current'},'en');
 assert.equal(historical?.title,null);assert.match(historical!.text,/recorded level.*44.*does not establish/);
 const mixed={...s,domains:[s.domains[0],{...s.domains[1],signals:[{id:'provider',contribution:.1}]}]};
 assert.equal(aiPublicationEvidence(mixed,a,'de'),null);
 for(const id of ['finance','blackout'])assert.equal(aiPublicationEvidence({...s,id},a,'de'),null);
 assert.equal(aiPublicationEvidence({...s,level:0},{...a,capturedLevel:0},'de'),null);
 assert.equal(aiPublicationEvidence({...s,activeDomains:2},a,'de'),null);
});
