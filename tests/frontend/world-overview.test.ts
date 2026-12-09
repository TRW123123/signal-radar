import { test } from 'node:test';
import assert from 'node:assert/strict';
import { worldOverview, worldCountryReadings, worldUpdateTime, worldReadingSource, worldUs48Window, worldRegionCountries, worldPublicReadings } from '../../frontend/js/world-overview.js';
test('world update time distinguishes previous UTC days and years without lengthening same-day time', () => {
 const stamp = Date.parse('2026-12-08T23:59:00Z');
 for (const locale of ['de-DE','en-GB']) {
   assert.equal(worldUpdateTime(stamp, stamp+59_999, locale), '23:59 UTC');
   assert.match(worldUpdateTime(stamp, stamp+60_000, locale), /8.*De[cz].*23:59 UTC/);
   assert.doesNotMatch(worldUpdateTime(stamp, stamp+60_000, locale), /2026/);
   assert.match(worldUpdateTime(stamp, Date.parse('2027-01-01T00:00:00Z'), locale), /2026.*23:59 UTC/);
 }
 assert.equal(worldUpdateTime(NaN, stamp,'de-DE'), '');
});
test('world cards credit the exact source and refuse mismatched or unrecognized provenance', () => {
 const ec={unit:'MW',sourceName:'Energy-Charts (Fraunhofer ISE)',sourceUrl:'https://api.energy-charts.info/'};
 const smard={unit:'MW',sourceName:'SMARD (Bundesnetzagentur)',sourceUrl:'https://www.smard.de/'};
 assert.equal(worldReadingSource({...smard,id:'blackout.grid.net_load_de'},'de')?.label,'Bundesnetzagentur | SMARD.de');
 assert.equal(worldReadingSource({...ec,id:'blackout.grid.net_load_de'},'de')?.label,'Fraunhofer ISE · Energy-Charts');
 assert.equal(worldReadingSource({id:'blackout.grid.load_fr',unit:'MW',sourceName:'RTE éCO₂mix (France)',
  sourceUrl:'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/'},'en')?.label,'RTE éCO₂mix');
 for(const id of ['blackout.grid.wind_solar_infeed_de','blackout.grid.load_es','blackout.grid.load_it']){
  assert.equal(worldReadingSource({...ec,id},'en')?.href,ec.sourceUrl);
  assert.equal(worldReadingSource({...ec,id,sourceUrl:'https://example.net/'},'en'),null);
  assert.equal(worldReadingSource({...ec,id,sourceName:'Other provider'},'de'),null);
  assert.equal(worldReadingSource({...smard,id},'de'),null);
 }
 assert.equal(worldReadingSource({...ec,id:'other-series'},'de'),null);
});
test('US48 displays an hour-ending national demand point only, with original EIA provenance and an age bound',()=>{
 const s={id:'cyber.physical.us_demand_balancing_authorities',collector:'eia',unit:'MW',ts:'2026-12-08T07:00:00Z',
  value:449017,status:'active',sourceName:'U.S. Energy Information Administration (EIA)',
  sourceUrl:'https://www.eia.gov/electricity/gridmonitor/',geo:{ lat:20 },anomaly:1};
 const series=(reading:object)=>({generatedAt:'2026-12-08T10:44:00Z',scenarios:[{id:'cyber',domains:[{signals:[
  reading,{...s,id:'elsewhere',value:1}
 ]}]}]});
 const now=Date.parse('2026-12-08T16:00:00Z');
 const rows=worldCountryReadings(series(s),'US',now);
 assert.equal(rows.length,1);
 assert.equal(rows[0].value,449017);
 assert.ok(!('geo' in rows[0]) && !('anomaly' in rows[0]));
 assert.deepEqual(worldUs48Window(rows[0]),{start:Date.parse('2026-12-08T06:00:00Z'),end:Date.parse(s.ts)});
 assert.equal(worldReadingSource(rows[0],'en')?.href,s.sourceUrl);
 for(const x of [{...s,collector:'other'}, {...s,sourceUrl:'https://example.net/'}, {...s,ts:'2026-12-08T07:15:00Z'},
   {...s,id:'elsewhere'}, {...s,value:0}, {...s,status:'quiet'}, {...s,ts:'2026-12-08T12:00:00Z'}]){
   assert.deepEqual(worldCountryReadings(series(x),'US',now),[]);
 }
 assert.deepEqual(worldCountryReadings(series(s),'US',Date.parse('2026-12-11T00:00:00Z')),[]);
});
const at=Date.parse('2026-12-08T10:00:00Z');
const reading={status:'active',fresh:true,value:10,ts:'2026-12-08T09:00:00Z',freshUntilMs:at+120*60_000};
const topic=(id,level,s=reading)=>({id,level,domains:[{signals:[s]}]});
const production={mode:'live',generatedAt:new Date(at).toISOString(),
  scenarios:[topic('blackout',1),topic('finance',2),topic('war',4)]};
test('overview reports topic coverage but does not add severities or infer crisis probabilities',()=>{
 const info=worldOverview(production,{blackout:'no',finance:'yes',war:'offen'},at+20*60_000);
 assert.equal(info.covered,2);
 assert.equal(info.multiple,1);
 assert.equal(info.note,1);
 assert.deepEqual(info.items,[{id:'blackout',kind:'note'},{id:'finance',kind:'multiple'}]);
});
test('fallback, missing evidence, recordings, demo, expired and future values never imply current coverage',()=>{
 assert.equal(worldOverview(production,{blackout:'no'},at+59*60_000).covered,1);
 for(const [snap,now,fallback] of [[production,at+60*60_000,false],[production,at+2*60_000,true],[production,at-1,false],[{...production,mode:'demo'},at,false],[{...production,mode:'snapshot'},at,false]] as const) {
  const x = worldOverview(snap,{blackout:'no'},now,fallback);
  assert.equal(x.covered,0); assert.equal(x.current,false);
 }
 const expired={...production,scenarios:[topic('blackout',2,{...reading,freshUntilMs:at+20*60_000})]};
 assert.equal(worldOverview(expired,{blackout:'yes'},at+30*60_000).covered,0);
});
test('country cards only select allowlisted active national grid aggregates with a valid timestamp',()=>{
 const snap={...production,scenarios:[{id:'blackout',domains:[{signals:[
  {...reading,id:'blackout.grid.frequency_de_deviation', unit:'mHz',sourceName:'Energy-Charts (Fraunhofer ISE)',sourceUrl:'https://api.energy-charts.info/'},
  {...reading,id:'blackout.grid.net_load_de',ts:'2026-12-09T10:00:00Z'},
  {...reading,id:'blackout.grid.load_fr',value:null},
  {...reading,id:'not-a-country-aggregate'},
 ]}]}]};
 assert.deepEqual(worldCountryReadings(snap,'DE',at).map(x=>x.id),['blackout.grid.frequency_de_deviation']);
 assert.deepEqual(worldCountryReadings(snap,'FR'),[]);
 assert.deepEqual(worldCountryReadings(snap,'__proto__'),[]);
});

test('region lists only available civilian national readings, never treats EU as a single measurement', () => {
 const now=Date.parse('2026-12-08T10:45:00Z');
 const eu={id:'blackout.grid.load_fr',value:79_689,unit:'MW',status:'active',ts:'2026-12-08T09:00:00Z',
  sourceName:'RTE éCO₂mix (France)',sourceUrl:'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/'};
 const us={id:'cyber.physical.us_demand_balancing_authorities',value:449_017,unit:'MW',status:'active',ts:'2026-12-08T07:00:00Z',
  collector:'eia',sourceName:'U.S. Energy Information Administration (EIA)',sourceUrl:'https://www.eia.gov/electricity/gridmonitor/'};
 const snap={generatedAt:'2026-12-08T10:44:58Z',scenarios:[
  {id:'blackout',domains:[{signals:[eu,{...eu,id:'blackout.grid.load_gb'}]}]},
  {id:'cyber',domains:[{signals:[us,{...eu,id:'cyber.other',country:'US'}]}]},
 ]};
 const codes=(region,s=snap)=>worldRegionCountries(s,region,now).map(x=>x.code);
 assert.deepEqual(codes('eu'),['FR']);
 assert.deepEqual(codes('us'),['US']);
 assert.deepEqual(codes('world'),['FR','US']);
 assert.deepEqual(codes('eu',{...snap,scenarios:snap.scenarios.slice(1)}),[]);
 assert.deepEqual(codes('unknown'),[]);
});

test('world topic markers expose vetted country or monetary-area aggregates, not raw geometries or alerts',()=>{
 const now=Date.parse('2026-12-08T17:43:00Z');
 const s={status:'active',ts:'2026-12-07T00:00:00Z',value:0.64,unit:'Prozentpunkte',id:'finance.credit.us_curve_10y3m',
  sourceName:'FRED, Federal Reserve Bank of St. Louis',sourceUrl:'https://fred.stlouisfed.org/series/T10Y3M',collector:'fred',geo:{precise:true}};
 const h={...s,id:'bio.clinical.icu_picu',value:54.7,unit:'% belegt',collector:'rki-intensivregister-github',
  sourceName:'DIVI-Intensivregister (RKI, GitHub)',
  sourceUrl:'https://github.com/robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland'};
 const snap={generatedAt:'2026-12-08T10:44:58Z',scenarios:[
  {id:'finance',domains:[{signals:[s]}]}, {id:'bio',domains:[{signals:[h]}]}
 ]};
 assert.deepEqual(worldPublicReadings(snap,'world',now).map(x=>x.id),['us-rates','de-care']);
 assert.deepEqual(worldPublicReadings(snap,'eu',now).map(x=>x.id),['de-care']);
 assert.deepEqual(worldPublicReadings(snap,'us',now).map(x=>x.id),['us-rates']);
 assert.equal(Object.hasOwn(worldPublicReadings(snap,'us',now)[0],'geo'),false);
 assert.equal(worldPublicReadings(snap,'world',now+15*86_400_000).length,0);
 assert.equal(worldPublicReadings(snap,'world',NaN).length,0);
 assert.equal(worldPublicReadings({...snap,scenarios:[{id:'finance',domains:[{signals:[{...s,sourceUrl:'https://not-fred.example'}]}]}]},'world',now).length,0);
});
