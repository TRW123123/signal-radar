const scope = {
  'finance.money_market.fed_btfp_other_credit': {
    series: 'WLCFLL',
    de: ['Fed-Kredite: Gesamtbestand','Gesamtbestand der Fed-Kredite am Mittwoch. Enthält den Primärkredit; nicht die separate Position „Sonstige Kreditgewährungen“.'],
    en: ['Fed loans: total outstanding','Total Fed loans outstanding as of Wednesday. Includes primary credit; not the separate “Other credit extensions” line.'],
  },
  'finance.money_market.fed_discount_window': {
    series: 'WLCFLPCL',
    de: ['Fed Discount Window: Primärkredit','Ausstehender Primärkredit am Mittwoch. Er ist im Gesamtbestand der Fed-Kredite enthalten und kein zusätzlicher Betrag.'],
    en: ['Fed discount window: primary credit','Primary credit outstanding as of Wednesday. Included in total Fed loans, not an additional amount.'],
  },
};
export function fedLoanReading(signal, lang='de') {
  const d = Object.hasOwn(scope,signal.id) ? scope[signal.id] : null;
  if (!d) return signal;
  const [name,plain] = d[lang==='en'?'en':'de'];
  return {...signal,name,plain,sourceName:'Federal Reserve H.4.1 via FRED ('+d.series+')',sourceUrl:'https://fred.stlouisfed.org/series/'+d.series};
}
