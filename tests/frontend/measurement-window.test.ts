import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frequencyWindow, frequencyWindowText } from '../../frontend/js/measurement-window.js';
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
