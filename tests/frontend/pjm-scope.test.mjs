import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pjmDemandReading} from '../../frontend/js/pjm-scope.mjs';
test('PJM broad meter cannot inherit Virginia or facility attribution from older snapshots',()=>{
 const old={id:'ai.compute.datacenter_load_pjm',name:'Stromlast Virginia/PJM',plain:'old',geo:{label:'Virginia (PJM), Rechenzentren'},value:108752,ts:'2026-12-18T12:00:00.000Z',unit:'MW',contribution:0,baseline:{n:124}};
 const s=pjmDemandReading(old);
 assert.equal(s.geo,undefined);assert.equal(s.name,'PJM-Netz: gesamte Stromnachfrage');assert.match(s.plain,/Keine getrennte Messung für Virginia, Rechenzentren oder KI/);
 const {geo,name,plain,...oldMeas}=old;const {geo:g2,name:n2,plain:p2,...newMeas}=s;
 assert.deepEqual(newMeas,oldMeas);
 assert.match(pjmDemandReading(old,'en').plain,/does not isolate Virginia/);
 const us={...old,id:'blackout.grid.us_total'};assert.equal(pjmDemandReading(us),us);
});
