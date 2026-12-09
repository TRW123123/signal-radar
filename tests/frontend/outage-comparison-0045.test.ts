import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../../frontend/',import.meta.url);
const stem='faelle/stromausfaelle-vergleich/';
const site='https://site-signal-radar.safak-t.workers.dev/';
const read=(path:string)=>readFileSync(new URL(path,root),'utf8');

test('civil outage comparison keeps sources, measures and limits separate in both locales',()=>{
 for (const [loc,suffix] of [['de',''],['en','en/']]){
  const h=read(stem+suffix+'index.html');
  assert.match(h,new RegExp('<html lang="'+loc+'">'));
  assert.ok(h.includes('rel="canonical" href="'+site+stem+suffix+'"'));
  for(const name of ['iberien-2025','brasilien-2023'])assert.ok(h.includes('href="/faelle/'+name+'/'+suffix+'"'));
  for(const source of ['www.entsoe.eu','www.ons.org.br','dados.ons.org.br','IODA'])assert.ok(h.includes(source));
  assert.equal((h.match(/<dt>/g)||[]).length,6);
  assert.match(h,loc==='de'?/keine Ausfallleistung.*keine Rangliste/s:/not a measure of load lost.*not a ranking/s);
  assert.doesNotMatch(h,/<script\b|\sstyle=/i);
 }
});

test('both language pages are discoverable and link to local CSS',()=>{
 const map=read('sitemap.xml');
 for(const suffix of ['','en/']){
   assert.ok(map.includes('<loc>'+site+stem+suffix+'</loc>'));
   assert.ok(read(stem+suffix+'index.html').includes('href="/'+stem+'vergleich.css"'));
 }
 assert.match(read(stem+'vergleich.css'),/@media\(max-width:44rem\)/);
});
