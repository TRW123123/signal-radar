const ids = new Set(['finance.money_market.sofr_tail','cyber.finance.sofr_tail']);
const method = 'https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates';
export function sofrTailReading(signal,lang='de') {
  if(!ids.has(signal.id)) return signal;
  const en=lang==='en';
  return {...signal,
    name:en ? 'SOFR spread: 99th percentile minus median' : 'SOFR: Spreizung 99. Perzentil minus Median',
    plain:en
      ? 'Difference between the volume-weighted 99th percentile and median of rates on overnight repos secured by U.S. Treasury securities. Neither an average nor the highest rate; not an early warning on its own.'
      : 'Differenz zwischen volumengewichtetem 99. Perzentil und Median der Zinssätze für Übernacht-Repos mit US-Staatsanleihen als Sicherheit. Kein Durchschnitt und kein Höchstzins; für sich genommen keine Frühwarnung.',
    sourceName:'New York Fed · SOFR',
    sourceUrl:method,
  };
}
