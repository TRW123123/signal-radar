const finance='finance.crypto.stablecoin_depeg', cyber='cyber.finance.stablecoin_peg_deviation';
const source='https://defillama.com/docs/api';
export function stablecoinReading(signal,lang,snapshot) {
  if(signal.id!==finance && signal.id!==cyber)return signal;
  const en=lang==='en';
  const base=en
    ? 'Largest absolute distance from USD 1 among USDT, USDC and DAI, using DeFiLlama quotes. These three prices alone do not establish panic, a cyber incident or a market-wide problem.'
    : 'Größte absolute Abweichung von 1 US-Dollar unter USDT, USDC und DAI, nach DeFiLlama-Kursen. Diese drei Kurse allein belegen weder Panik noch einen Cybervorfall oder ein marktweites Problem.';
  const peerId=signal.id===finance?cyber:finance;
  const peer=snapshot?.scenarios?.flatMap(s=>s.domains??[]).flatMap(d=>d.signals??[]).find(x=>x.id===peerId);
  const ts=Date.parse(signal.ts??''), other=Date.parse(peer?.ts??''), capture=Date.parse(snapshot?.generatedAt??'');
  let extra='';
  if(signal.sourceUrl===source && peer?.sourceUrl===source && peer.status==='active' && peer.unit==='%' && Number.isFinite(peer.value) &&
     Number.isFinite(ts) && Number.isFinite(other) && Number.isFinite(capture) && Math.max(ts,other)<=capture){
    const fmt=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
    const value=peer.value.toLocaleString(en?'en-US':'de-DE',{maximumFractionDigits:4});
    const area=peerId===finance?'Finance':'Cyber';
    extra=en ? ` Last recorded from the same source in ${area}: ${value}% at ${fmt(other)}; this series: ${fmt(ts)}. Not independent confirmation.`
      : ` Zuletzt aus derselben Quelle in ${area}: ${value} % um ${fmt(other)}; diese Reihe: ${fmt(ts)}. Keine unabhängige Bestätigung.`;
  }
  return {...signal,name:en?'Stablecoins: largest distance from USD 1':'Stablecoins: größte Abweichung von 1 US-Dollar',plain:base+extra};
}
