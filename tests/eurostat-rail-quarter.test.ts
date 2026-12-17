import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,compare} from '../frontend/originale/bahn-eu/data.mjs';
function fixture(){return {class:'dataset',id:['time','geo','unit','freq'],size:[2,4,1,1],updated:'2026-12-04T22:00:00Z',dimension:{time:{category:{index:{'2025-Q2':0,'2026-Q2':1}}},geo:{category:{index:{DE:0,FR:1,IT:2,ES:3}}},unit:{category:{index:{THS_PAS:0}}},freq:{category:{index:{Q:0}}}},value:{0:2000,1:2500,2:0,3:3000,4:2200,5:2400,6:1000,7:2900},status:{5:'b',7:'c'}};}
test('same quarter only, permuted Eurostat dimensions; zero and flags never invent percentages',()=>{
 const d=normalize(fixture(),new Date('2026-12-17T00:00Z'))!;
 assert.equal(d.selected,'2026-Q2');
 assert(Math.abs(compare(d,'DE','2026-Q2').pct!-10)<1e-8);
 assert.equal(compare(d,'FR','2026-Q2').pct,null);
 assert.equal(compare(d,'IT','2026-Q2').pct,null);
 assert.equal(compare(d,'ES','2026-Q2').current,null);
});
