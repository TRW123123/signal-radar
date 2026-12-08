import { snapshotAvailability } from './snapshot-availability.js';

export function worldCountryAge(snap, locale, now = Date.now(), fallback = false) {
  const at = Date.parse(snap?.generatedAt);
  const a = snapshotAvailability(snap, now, fallback);
  if (a.live) return '';
  const de = locale.startsWith('de');
  if (!Number.isFinite(at) || at > now) return de ? 'Radarabruf nicht datiert' : 'Radar update time unavailable';
  const date = new Intl.DateTimeFormat(locale, {
    day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', timeZone:'UTC',
    timeZoneName:'short', hourCycle:'h23',
    ...(new Date(now).getUTCFullYear() === new Date(at).getUTCFullYear() ? {} : {year:'numeric'}),
  }).format(at);
  const label = a.stale ? (de?'Ältere Messwerte':'Older readings')
    : fallback ? (de?'Ersatzdaten':'Fallback data')
    : a.delayed ? (de?'Radarabruf verspätet':'Radar update delayed')
    : (de?'Aufzeichnung':'Recorded data');
  return label+' · '+date;
}
