import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(p:string)=>readFileSync('frontend/'+p,'utf8');
const caseRoot='faelle/brasilien-2023/';
test('Brazil case aligns bilingual chart, downloadable national aggregate, table and timestamp caveat',()=>{
 const csv=read(caseRoot+'ons-aggregate.csv').trim().split(/\r?\n/);
 assert.equal(csv[0],'ons_hour_label,2023-08-14_gw,2023-08-15_gw');
 const values=csv.slice(1).map(l=>l.split(','));
 assert.deepEqual(values.map(r=>r[0]),Array.from({length:12},(_,i)=>String(i+5).padStart(2,'0')+':00'));
 const at09=values[4];
 assert.equal(at09[1],'74.59');
 assert.equal(at09[2],'62.13');
 assert.equal((Number(at09[1])-Number(at09[2])).toFixed(1),'12.5');
 for(const [lang,p] of [['de',''],['en','en/']]){
  const h=read(caseRoot+p+'index.html');
  assert.match(h,new RegExp('<html lang="'+lang+'">'));
  assert.ok(h.includes('href="/?lang='+lang+'#welt"'));
  assert.ok(h.includes('datetime="2023-08-15T08:31:00-03:00"'));
  assert.match(h,/nennt keine Zeitzone|file does not specify a time zone/);
  assert.match(h,/keine Ausfallleistung|does not measure lost supply/);
  assert.ok(!/<script\b/.test(h));
  assert.ok(h.includes('href="/'+caseRoot+'ons-aggregate.csv"'));
  assert.ok(h.includes('https://dados.ons.org.br/dataset/curva-carga/resource/1b486d1c-815e-4bc7-a958-c2536e8c5eca'));
  assert.match(h,/CC BY/);
  for(const [t,a,b] of values){
   const fmt=(n:string)=>lang==='de'?n.replace('.',','):n;
   assert.ok(h.includes('<th scope="row">'+t+'</th><td>'+fmt(a)+'</td><td>'+fmt(b)+'</td>'));
  }
  for(const [series,column] of [['previous',1],['event',2]] as const) {
   const points=h.match(new RegExp('data-series="'+series+'" points="([^"]*)"'))?.[1].split(' ');
   assert.equal(points?.length,12);
   for(const [i,pair] of points!.entries()) {
    const [x,y]=pair.split(',').map(Number);
    assert.equal(x,48+i*25);
    assert.ok(Math.abs(y-(22+(80-Number(values[i][column]))*6.8))<.041);
   }
  }
 }
 assert.ok(read('index.html').includes('/faelle/brasilien-2023/') || read('app.js').includes('/faelle/brasilien-2023/'));
 assert.ok(read('sitemap.xml').includes('/faelle/brasilien-2023/en/'));
});
