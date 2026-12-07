import { test } from 'node:test';
import assert from 'node:assert/strict';
import collector, { LANDING, latestRelease, chartUrl, corporateCount } from '../../src/collectors/destatis-unternehmensinsolvenzen.ts';

const NOW = new Date('2026-12-07T16:30:00Z');
const RELEASE = 'https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/11/PD26_398_52411.html';
const LATER = 'https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/12/PD26_444_52411.html';
const CSV_URL = 'https://www.destatis.de/DE/Presse/Pressemitteilungen/Grafiken/Unternehmen-Gewerbemeldungen-Insolvenzen/2026/_Interaktiv/_Daten/20261113-unternehmensinsolvenzen.csv?__blob=value&v=2';
const card = (date:string,title:string,url:string) => `<h3><small>${date}</small>${title}</h3><p><a href="${url}">Mehr erfahren</a></p>`;
const THEME = card('13. November 2026','Unternehmensinsolvenzen im August&nbsp;2026: Beispiel',RELEASE);
const PRESS = `<p data-chart-param="{&quot;text&quot;:&quot;Anzahl, in Tausend&quot;}" data-chart-csvurl="${CSV_URL.replace('&','&amp;')}"></p>`;
const CSV = '﻿"Jahr";"Unternehmensinsolvenzen"\r\n2026/06/01;1,94\r\n2026/07/01;2\r\n2026/08/01;2,067\r\n';

test('only latest regular named corporate card, exact official origin and release date',()=>{
  const retired = card('12. Januar 2026','Beantragte Regelinsolvenzen im Dezember 2025','https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/01/PD26_012_52411.html');
  const older = card('9. Oktober 2026','Unternehmensinsolvenzen im Juli 2026','https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/10/PD26_362_52411.html');
  assert.deepEqual(latestRelease(older+retired+THEME,NOW),{url:RELEASE,month:8,year:2026,published:Date.UTC(2026,10,13)});
  assert.throws(()=>latestRelease(retired,NOW));
  assert.throws(()=>latestRelease(THEME.replace('www.destatis.de','www.destatis.de.evil.test'),NOW));
  assert.throws(()=>latestRelease(THEME.replace('13. November','13. Oktober'),NOW));
  assert.throws(()=>latestRelease(THEME+card('13. Dezember 2026','Unternehmensinsolvenzen im September 2026',LATER),NOW));
});
test('date-bound CSV attribute requires exact corporate chart and thousands unit',()=>{
  const release=latestRelease(THEME,NOW);
  assert.equal(chartUrl(PRESS,release),CSV_URL);
  for(const x of [PRESS.replace('Anzahl, in Tausend','Anzahl'),PRESS.replace('20261113','20261114'),PRESS.replace('www.destatis.de','evil.test'),PRESS.replace('unternehmensinsolvenzen','verbraucherinsolvenzen')]) assert.throws(()=>chartUrl(x,release));
});
test('strict month coverage and decimal thousands, never guessed from consumer/total or next row',()=>{
  const release=latestRelease(THEME,NOW);
  assert.equal(corporateCount(CSV,release),2067);
  assert.equal(corporateCount(CSV.replace('2,067','1,94'),release),1940);
  assert.equal(corporateCount(CSV.replace('2,067','2'),release),2000);
  for(const x of [CSV.replace('Unternehmens','Verbraucher'),CSV.replace('2026/08','2026/09'),CSV.replace('2026/08','2026/06'),CSV.replace('2,067','2.067'),CSV.replace('2,067','')]) assert.throws(()=>corporateCount(x,release));
});
test('context only, real direct press URL, read only and older replay unchanged',async()=>{
  const calls:string[] = [];
  const sources=new Map([[LANDING,THEME],[RELEASE,PRESS],[CSV_URL,CSV]]);
  const http={text:async (url:string,options:{fixture:string; redirect:string})=>{
    calls.push(url);assert.equal(options.redirect,'error');assert.match(options.fixture,/^destatis-insolvenz\//);return sources.get(url)!;
  }} as never;
  const got=await collector.collect({now:NOW,http,key:()=>undefined,log:()=>{}});
  assert.deepEqual(calls,[LANDING,RELEASE,CSV_URL]);
  assert.deepEqual(collector.signals,[]);
  assert.deepEqual(got.observations,[]);
  assert.equal(got.context?.[0].scenario,'finance');
  assert.equal(got.context?.[0].ts,'2026-08-31T00:00:00.000Z');
  assert.equal(got.context?.[0].url,RELEASE);
  assert.match(got.context?.[0].title??'',/2\.067 registrierte Unternehmensinsolvenzen im August 2026 \(zeitverzögert; Erfassung nach erster Gerichtsentscheidung\)/);
  assert.deepEqual(await collector.collect({now:NOW,http:{mode:'replay',hasFixture:()=>false} as never,key:()=>undefined,log:()=>{}}),{observations:[]});
});
