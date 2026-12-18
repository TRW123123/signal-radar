import {readingTimeState} from './measurement-age.mjs?v=tv-age-mime1';

const direct = new Set([
  'blackout.outages.dso_fault_portals_de',
  'blackout.outages.ukpn_enedis_open_data',
  'blackout.outages.us_outage_counts_eaglei',
]);
const otherInternet = new Set(['blackout.outages.cloudflare_radar_outages','blackout.outages.rtt_internet_probe_dach']);
const ioda = id => typeof id === 'string' && /^blackout\.outages\.ioda_(?:country_internet|ping_[a-z]{2})$/.test(id);
export function blackoutOutageTitle(lang) {
  return lang === 'en' ? 'Outage evidence' : 'Daten zu Ausfällen';
}
export function blackoutOutageScope(scenarioId, domain, snapshotLive, now, lang) {
  if(scenarioId!=='blackout' || domain?.id!=='outages') return null;
  const en=lang==='en';
  let directCount=0, internetCount=0, nextExpiry=Infinity;
  if(snapshotLive) for(const row of domain.signals??[]){
    if(row.status!=='active' || !Number.isFinite(row.value) || readingTimeState(row,now).status!=='within-window')continue;
    if(direct.has(row.id))directCount++;
    else if(ioda(row.id)||otherInternet.has(row.id))internetCount++;
    else continue;
    nextExpiry=Math.min(nextExpiry,row.freshUntilMs+1);
  }
  const state=directCount ? (internetCount ? 'mixed' : 'direct') : (internetCount ? 'indirect' : 'missing');
  const tag=en ? {mixed:'DIRECT + INTERNET DATA',direct:'DIRECT POWER OUTAGE DATA',indirect:'INTERNET DATA ONLY',missing:'NO CURRENT OUTAGE EVIDENCE'}
               : {mixed:'DIREKTE STROM- UND INTERNETDATEN',direct:'DIREKTE STROMAUSFALLDATEN',indirect:'NUR INTERNETDATEN',missing:'KEINE AKTUELLEN AUSFALLDATEN'};
  const detail=en
    ? `${directCount} current direct power outage series · ${internetCount} current internet reachability series. Internet reachability alone does not establish or rule out a power outage.`
    : `${directCount} aktuelle direkte Stromausfallreihen · ${internetCount} aktuelle Reihen zur Internet-Erreichbarkeit. Internet-Erreichbarkeit allein belegt oder widerlegt keinen Stromausfall.`;
  return {state,tag:tag[state],detail,directCount,internetCount,nextExpiry};
}
export function blackoutInternetReading(signal,lang) {
  if(!ioda(signal.id))return signal;
  const match=/^blackout\.outages\.ioda_ping_([a-z]{2})$/.exec(signal.id);
  const area=match ? ' ('+match[1].toUpperCase()+')' : '';
  return {...signal,name:(lang==='en' ? 'IODA: internet reachability' : 'IODA: Internet-Erreichbarkeit')+area,plain:lang==='en'
    ? 'IODA observes aggregate internet reachability. This is not a direct power-outage measurement and does not establish its cause.'
    : 'IODA beobachtet die Internet-Erreichbarkeit in aggregierter Form. Das ist keine direkte Stromausfallmessung und kein Nachweis der Ursache.'};
}
