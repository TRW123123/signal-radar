import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nationalGridCard } from '../../frontend/js/national-grid-cards.js';

test('frequency uses understandable units and never labels the derived deviation as raw hertz', () => {
  const s = {id:'blackout.grid.frequency_de_deviation', unit:'mHz',sourceName:'Energy-Charts (Fraunhofer ISE)',sourceUrl:'https://api.energy-charts.info/'};
  assert.match(nationalGridCard(s,'de').dimension, /Abweichung von 50 Hz/);
  assert.match(nationalGridCard(s,'en').dimension, /deviation from 50 Hz/);
  assert.equal(nationalGridCard(s,'de').source.href,s.sourceUrl);
  assert.equal(nationalGridCard({...s,unit:'Hz'},'de'),null);
});

test('load cards attribute the actual point, not the historic series or the geographic label', () => {
  const de = {id:'blackout.grid.net_load_de',unit:'MW',sourceName:'SMARD (Bundesnetzagentur)',sourceUrl:'https://www.smard.de/'};
  const fr = {id:'blackout.grid.load_fr',unit:'MW',sourceName:'RTE éCO₂mix (France)',sourceUrl:'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/'};
  assert.equal(nationalGridCard(de,'de').source.label,'Bundesnetzagentur | SMARD.de');
  assert.equal(nationalGridCard(fr,'en').source.href,fr.sourceUrl);
  assert.equal(nationalGridCard({...fr,sourceName:'Energy-Charts (Fraunhofer ISE)',sourceUrl:'https://api.energy-charts.info/'},'en').source.href,'https://api.energy-charts.info/');
  assert.equal(nationalGridCard({...de,sourceName:'Unknown'},'de').source,null);
  assert.equal(nationalGridCard({...de,sourceUrl:'https://www.smard.de.invalid/'},'de').source,null);
  assert.equal(nationalGridCard({...fr,id:'another-aggregate'},'de'),null);
});
