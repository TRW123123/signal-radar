// Kartenschicht "EU-Unwetterwarnungen" (nicht gewertet, nur als Kontext auf dem Globus).
// Quelle: EUMETNET Meteoalarm (Atom/CAP 1.2 Feeds), https://feeds.meteoalarm.org/ , kein Key.
// Lizenz: CC BY 4.0 (MeteoAlarm.Org / EUMETNET), Quelle nennen.
// Zeigt nur aktive Warnungen der Stufen Severe (Orange, 0.7) und Extreme (Rot, 1.0),
// damit wetterbedingte Strom- oder Netzausfälle sofort als solche erkennbar sind.
// VERIFIED: ja (11.12.2026 live gegen feeds.meteoalarm.org geprüft)

import type { Collector, MapPoint } from '../core/types.ts';
import { isoOrNull, newestTs, topPoints } from './_layer-util.ts';

export interface MeteoFeed {
  slug: string;
  country: string;
  lat: number;
  lon: number;
}

export const METEO_FEEDS: MeteoFeed[] = [
  { slug: 'germany', country: 'Deutschland', lat: 51.16, lon: 10.45 },
  { slug: 'france', country: 'Frankreich', lat: 46.60, lon: 2.40 },
  { slug: 'spain', country: 'Spanien', lat: 40.20, lon: -3.60 },
  { slug: 'italy', country: 'Italien', lat: 42.50, lon: 12.60 },
  { slug: 'poland', country: 'Polen', lat: 52.00, lon: 19.40 },
  { slug: 'austria', country: 'Österreich', lat: 47.60, lon: 14.10 },
  { slug: 'switzerland', country: 'Schweiz', lat: 46.80, lon: 8.20 },
  { slug: 'netherlands', country: 'Niederlande', lat: 52.20, lon: 5.30 },
];

function tagText(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim() : '';
}

/** Parst einen Meteoalarm Atom/CAP-Feed und liefert nur aktive Severe/Extreme-Warnungen (dedupliziert je Land+Event). */
export function parseMeteoalarmAtom(xml: string, feed: MeteoFeed, nowMs = Date.now()): MapPoint[] {
  if (typeof xml !== 'string' || !xml.includes('<feed')) throw new Error('unerwartete Antwort: kein Atom-Feed');
  const entries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  const bestByKey = new Map<string, MapPoint>();

  for (const entry of entries) {
    const severity = tagText(entry, 'cap:severity').toLowerCase();
    if (severity !== 'severe' && severity !== 'extreme') continue;

    const expires = isoOrNull(tagText(entry, 'cap:expires'));
    if (expires && Date.parse(expires) < nowMs) continue;

    const event = tagText(entry, 'cap:event') || tagText(entry, 'title') || 'Unwetterwarnung';
    const area = tagText(entry, 'cap:areaDesc');
    const sent = isoOrNull(tagText(entry, 'cap:sent')) ?? isoOrNull(tagText(entry, 'updated')) ?? new Date(nowMs).toISOString();
    const linkMatch = entry.match(/<link[^>]+href="([^"]+)"/i);
    const strength = severity === 'extreme' ? 1.0 : 0.7;
    const key = `${feed.slug}:${event.toLowerCase()}`;
    const label = area ? `${feed.country}: ${event} (${area.slice(0, 42)})` : `${feed.country}: ${event}`;

    const prev = bestByKey.get(key);
    if (!prev || strength > prev.strength) {
      bestByKey.set(key, {
        lat: feed.lat,
        lon: feed.lon,
        label,
        strength,
        t: sent,
        ...(linkMatch?.[1]?.startsWith('http') ? { url: linkMatch[1] } : {}),
      });
    }
  }

  return [...bestByKey.values()];
}

const collector: Collector = {
  id: 'layer-meteoalarm',
  title: 'Kartenschicht: EU-Unwetterwarnungen (Meteoalarm)',
  sourceUrl: 'https://meteoalarm.org/',
  intervalMinutes: 60,
  signals: [],
  async collect(ctx) {
    const all: MapPoint[] = [];
    const nowMs = ctx.now.getTime();
    for (const feed of METEO_FEEDS) {
      try {
        const url = `https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-${feed.slug}`;
        const xml = await ctx.http.text(url, { fixture: `layers/meteoalarm-${feed.slug}.xml` });
        all.push(...parseMeteoalarmAtom(xml, feed, nowMs));
      } catch (e) {
        ctx.log(`meteoalarm ${feed.slug} übersprungen: ${(e as Error).message}`);
      }
    }
    const points = topPoints(all, 40);
    return {
      observations: [],
      layers: [{
        id: 'meteoalarm',
        title: 'EU-Unwetterwarnungen (Orange & Rot)',
        title_en: 'EU Severe Weather Alerts (Orange & Red)',
        plain: 'Offizielle europäische Unwetterwarnungen von Meteoalarm (Stufen Orange und Rot). Nur zur Einordnung wetterbedingter Störungen, fließt nicht in die Stufen ein.',
        plain_en: 'Official European severe weather warnings from Meteoalarm (Orange and Red levels). Orientation context only, does not affect radar levels.',
        scenarios: ['blackout'],
        sourceName: 'EUMETNET Meteoalarm',
        sourceUrl: 'https://meteoalarm.org/',
        license: 'CC BY 4.0 (MeteoAlarm.Org / EUMETNET)',
        ts: newestTs(points, ctx.now),
        points,
      }],
    };
  },
};

export default collector;
