const publicationId='ai.supply_chain.cve_ai_keywords';

export function aiPublicationEvidence(scenario, assessment, lang) {
  if(scenario?.id!=='ai'||scenario.level!==1||assessment?.capturedLevel!==1||scenario.activeDomains!==1)return null;
  const domains=scenario.domains??[];
  const flagged=domains.filter(d=>d.active===true);
  if(flagged.length!==1||flagged[0].id!=='supply_chain')return null;
  const positive=domains.flatMap(d=>d.signals??[]).filter(s=>Number.isFinite(s.contribution)&&s.contribution>0);
  if(positive.length!==1)return null;
  const [reading]=positive;
  if(reading.id!==publicationId||reading.status!=='active'||!Number.isSafeInteger(reading.value)||reading.value<1||
     !/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(reading.ts??'')||!Number.isFinite(Date.parse(reading.ts)))return null;
  const en=lang==='en', current=assessment.state==='assessed';
  const date=reading.ts.slice(0,10);
  return {
    title:current ? (en?'AI: unusual database publication count':'KI: auffällige Datenbank-Veröffentlichungen') : null,
    text:en
      ? `${current?'This assessment':'The recorded level'} was driven only by ${reading.value} NVD database publications for ${date} (UTC), selected by keyword. A publication count does not establish a current provider outage, compromised systems or an attack.`
      : `${current?'Diese Bewertung':'Die gespeicherte Stufe'} beruht allein auf ${reading.value} NVD-Datenbankveröffentlichungen für den ${date} (UTC), per Stichwort ausgewählt. Die Anzahl belegt weder einen aktuellen Anbieterausfall noch kompromittierte Systeme oder einen Angriff.`,
  };
}
