import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMeteoalarmAtom } from '../../src/collectors/layer-meteoalarm.ts';

const FEED = { slug: 'germany', country: 'Deutschland', lat: 51.16, lon: 10.45 };

test('parseMeteoalarmAtom keeps active Severe/Extreme alerts and ignores Moderate/expired ones', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom" xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">
    <entry>
      <cap:severity>Moderate</cap:severity>
      <cap:event>Wind</cap:event>
      <cap:expires>2026-12-12T12:00:00Z</cap:expires>
    </entry>
    <entry>
      <cap:severity>Severe</cap:severity>
      <cap:event>Sturmböen</cap:event>
      <cap:areaDesc>Schleswig-Holstein</cap:areaDesc>
      <cap:sent>2026-12-11T09:00:00Z</cap:sent>
      <cap:expires>2026-12-12T12:00:00Z</cap:expires>
      <link href="https://meteoalarm.org/de/1"/>
    </entry>
    <entry>
      <cap:severity>Extreme</cap:severity>
      <cap:event>Sturmböen</cap:event>
      <cap:areaDesc>Nordsee</cap:areaDesc>
      <cap:sent>2026-12-11T10:00:00Z</cap:sent>
      <cap:expires>2026-12-12T12:00:00Z</cap:expires>
      <link href="https://meteoalarm.org/de/2"/>
    </entry>
    <entry>
      <cap:severity>Extreme</cap:severity>
      <cap:event>Alt</cap:event>
      <cap:expires>2026-12-10T00:00:00Z</cap:expires>
    </entry>
  </feed>`;

  const pts = parseMeteoalarmAtom(xml, FEED, Date.parse('2026-12-11T11:00:00Z'));
  assert.equal(pts.length, 1);
  assert.equal(pts[0].strength, 1.0);
  assert.match(pts[0].label, /Deutschland: Sturmböen/);
  assert.equal(pts[0].url, 'https://meteoalarm.org/de/2');
});
