import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frequencyWindow, frequencyWindowText, formatUtcWindow, latestAnalysedObservation, observationWindow } from '../../frontend/js/measurement-window.js';
import { FREQ_WINDOW_MIN } from '../../src/collectors/energy-charts.ts';

test('the three aggregated frequency series show the exact collector window and not the bucket timestamp', () => {
  const hour = Date.UTC(2026, 11, 7, 18);
  for (const id of ['blackout.grid.frequency_de_deviation','cyber.physical.frequency_deviation_de','cyber.physical.frequency_stddev_de']) {
    assert.deepEqual(frequencyWindow(id,hour), {start:hour + (60-FREQ_WINDOW_MIN)*60000,end:hour+3600000});
    assert.match(frequencyWindowText(id,hour,'de-DE'),/18:56–19:00 UTC/);
    assert.match(frequencyWindowText(id,hour,'en-GB'),/18:56–19:00 UTC/);
  }
  assert.equal(frequencyWindow('blackout.grid.wind_solar_infeed_de',hour),null);
  assert.equal(frequencyWindow('blackout.grid.frequency_de_deviation',hour+1),null);
  assert.equal(frequencyWindow('blackout.grid.frequency_de_deviation',NaN),null);
});

test('measurement window retains both dates across UTC midnight', () => {
  const hour = Date.UTC(2026, 11, 7, 23);
  assert.equal(frequencyWindowText('blackout.grid.frequency_de_deviation',hour,'en-GB'),'7 Dec 2026, 23:56–8 Dec 2026, 00:00 UTC');
});

test('latest observation compares completed windows and actual point times, not bucket labels', () => {
  const hour = Date.UTC(2026, 11, 8, 6);
  const at = hour + 96*60_000;
  const frequency = 'blackout.grid.frequency_de_deviation';
  const power = 'blackout.grid.load_fr';
  const row = (id: string, t: number, fresh=true, value=1) => ({s:{id,ts:new Date(t).toISOString(),fresh,value}});
  const r = latestAnalysedObservation([row(power,hour),row('point',hour+58*60_000),row(frequency,hour),row('forecast',at+1),row(power,hour+3600_000),row('old',at,false)], at);
  assert.equal(r?.row.s.id,frequency);
  assert.deepEqual(r?.window, {start:hour+56*60_000,end:hour+3600_000});
  assert.equal(latestAnalysedObservation([row(frequency,hour),row('point',hour+3600_001,true,0)], at)?.row.s.id,'point');
  assert.equal(latestAnalysedObservation([row(frequency,hour)],hour+59*60_000), null);
  assert.equal(latestAnalysedObservation([row('point',hour,true,NaN)],at), null);
  assert.equal(observationWindow('forecast',hour),null);
  assert.match(formatUtcWindow(observationWindow(power,hour)!,'en-GB'),/06:00–07:00 UTC/);
});
