import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from '../frontend/originale/schweden-temperatur/data.mjs';
const t=Date.parse('2026-12-16T21:00:00Z'), now=t+30*60000;
const station=(id,lat,val,quality='G',owner='SMHI',date=t)=>({key:String(id),latitude:lat,owner,value:[{date,value:String(val),quality}]});
test('same-observation-hour station medians, coverage and cuts at 59 and 63 degrees N',()=>{
 const stationRows=[station(1,63,-7),station(2,64,-9),station(3,68,-5),station(4,62,1),station(5,59,3),station(6,61,2),station(7,58,8),station(8,57,6),station(9,56,7),station(10,66,55,'Y'),station(11,68,-50,'G','Swedavia'),station(12,56,6,'G','SMHI',t-3600000),station(13,66,60),station(13,66,-50),station(14,62,9,'G','SMHI',t+3600000)];
 assert.deepEqual(summarize({parameter:{key:'1',unit:'celsius'},station:stationRows},now),{latest:t,bands:[{total:4,used:3,median:-7},{total:4,used:3,median:2},{total:4,used:3,median:7}]});
});
test('unproven unit, insufficient observations and future rows fail closed',()=>{
 const fleet=[station(1,63,0),station(2,50,5),station(3,68,6,'G','SMHI',t+3600000)];
 assert.equal(summarize({parameter:{key:'1',unit:'fahrenheit'},station:fleet},now),null);
 assert.deepEqual(summarize({parameter:{key:'1',unit:'celsius'},station:fleet},now)?.bands[0],{total:2,used:1,median:null});
});
