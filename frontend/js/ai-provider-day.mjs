export const STATUS_LINKS = [
  {name:'OpenAI', href:'https://status.openai.com/'},
  {name:'Anthropic / Claude', href:'https://status.claude.com/'},
];
const src = {
  'ai.platforms.ai_provider_incident_starts':'OpenAI + Anthropic',
  'ai.platforms.openai_incident_starts':'OpenAI',
  'ai.platforms.anthropic_incident_starts':'Anthropic',
};
export function providerDayReading(sig, lang='de', now=Date.now()) {
  const who = src[sig.id];
  if (!who) return sig;
  const en = lang === 'en';
  const day = /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(sig.ts ?? '') &&
    Date.parse(sig.ts) + 86400000 <= now ? sig.ts.slice(0,10) : null;
  const ref = day ? (en ? `Reporting day: ${day} (UTC).` : `Berichtstag: ${day} (UTC).`)
                  : (en ? 'Reporting day unverified.' : 'Berichtstag nicht verifiziert.');
  return {...sig,
    name: en ? `${who}: reported incident starts` : `${who}: gemeldete Störungsbeginne`,
    plain: ref + (en ? ' Counts starts on that completed day, not ongoing incidents or current availability.'
                     : ' Zählt neue Meldungen des abgeschlossenen Tages, nicht laufende Störungen oder die aktuelle Verfügbarkeit.'),
  };
}
