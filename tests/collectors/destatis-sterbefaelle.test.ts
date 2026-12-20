import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import collector, { csvLink, nationalWeeks, LANDING, PAGE_FIXTURE, CSV_FIXTURE } from '../../src/collectors/destatis-sterbefaelle.ts';
import type { CollectContext, ScenarioView } from '../../src/core/types.ts';

const now = new Date('2026-12-07T15:45:00Z');
const fixture = (name: string) => new URL('./fixtures/'+name, import.meta.url);
const html = readFileSync(fixture(PAGE_FIXTURE), 'utf8');
const body = readFileSync(fixture(CSV_FIXTURE), 'utf8');

test('Destatis index accepts only the unique official chart path and a current/previous report year', () => {
  const valid = csvLink(html, now);
  assert.equal(valid.year, 2026);
  assert.match(valid.url, /^https:\/\/www\.destatis\.de\/.+jahr-2026\.csv\?__blob=value&v=30$/);
  for (const unsafe of [
    html.replaceAll('www.destatis.de/', 'www.destatis.de.invalid/'),
    html.replaceAll('www.destatis.de/', 'user@www.destatis.de/'),
    html.replaceAll('www.destatis.de/', 'www.destatis.de:444/'),
    html.replaceAll('https://', 'http://'),
    html.replace('jahr-2026', 'jahr-2027'),
    html.replace('v=30', 'v=30#fragment'),
    html+html.replace('v=30','v=31'),
  ]) assert.throws(() => csvLink(unsafe, now), /kein eindeutiger/);
  const old = html.replace('jahr-2026', 'jahr-2025');
  assert.equal(csvLink(old+html, now).year, 2026);
  assert.equal(csvLink(old, new Date('2026-01-03T00:00:00Z')).year, 2025);
  assert.throws(() => csvLink(html.repeat(100_000), now), /zu große/);
});

test('official CSV yields 47 completed national totals only, including ISO year rollover', () => {
  const rows = nationalWeeks(body, 2026, now);
  assert.equal(rows.length, 47);
  assert.deepEqual(rows[0], {start: Date.UTC(2025,11,29), end: Date.UTC(2026,0,4), value: 22071});
  assert.deepEqual(rows.at(-1), {start: Date.UTC(2026,10,16), end: Date.UTC(2026,10,22), value: 19584});
  assert.equal(nationalWeeks(body.replace('20107;24125;','20107;24125;20000'), 2026, new Date('2026-12-02T00:00:00Z')).length, 47);
  assert.throws(() => nationalWeeks(body.replace('Sterbefälle','Erwartungswerte'), 2026, now), /Spalten/);
  assert.throws(() => nationalWeeks(body.replace('2026/11/16','2026/11/17'), 2026, now), /ISO-Woche/);
  assert.throws(() => nationalWeeks(body.replace('19584','x'), 2026, now), /ungültige/);
});

test('collector yields exactly one dated source context, no scored observations; disables redirects', async () => {
  const options = [];
  const ctx = {now, http: {async text(url: string, opt: unknown) {
    options.push([url,opt]); return url===LANDING ? html : body;
  }}} as unknown as CollectContext;
  const r = await collector.collect(ctx);
  assert.deepEqual(collector.signals, []);
  assert.deepEqual(r.observations, []);
  assert.deepEqual(options, [
    [LANDING, {fixture: PAGE_FIXTURE, redirect:'error'}],
    [csvLink(html,now).url, {fixture: CSV_FIXTURE, redirect:'error'}],
  ]);
  assert.equal(r.context?.length, 1);
  assert.equal(r.context?.[0].scenario,'bio');
  assert.equal(r.context?.[0].url,LANDING);
  assert.equal(r.context?.[0].ts,'2026-11-22T00:00:00.000Z');
  assert.match(r.context?.[0].title ?? '', /19\.584.*vorläufig.*kein Hinweis auf eine Ursache/);
  assert.match(r.context?.[0].source ?? '', /Statistisches Bundesamt \(Destatis\)/);
  assert.deepEqual(await collector.collect({ now, http: { mode:'replay', hasFixture:()=>false }} as CollectContext), {observations:[]});
});

test('production CLI adds only one national source context and cannot alter scoring, coverage or history', t => {
  const root = mkdtempSync(join(tmpdir(),'sr-destatis-'));
  t.after(() => rmSync(root,{force:true,recursive:true}));
  const cli = fileURLToPath(new URL('../../src/cli.ts',import.meta.url));
  function run(out: string, ...args: string[]) {
    const env = {...process.env};
    delete env.SR_FIXTURES;
    const dest = join(root,out);
    const r = spawnSync(process.execPath,[...args,'--now',now.toISOString(),'--data',join(root,'data'),'--out',dest,'--history-days','1','--seed',join(root,'no-seed')],{env,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr+r.stdout);
    return JSON.parse(readFileSync(dest,'utf8'));
  }
  const old = run('old.json',cli,'snapshot');
  const preload = join(root,'mock-fetch.mjs');
  writeFileSync(preload,`import assert from 'node:assert/strict';
globalThis.fetch = async (input, init) => {
  assert.equal(init.redirect,'error');
  if (input === ${JSON.stringify(LANDING)}) return new Response(${JSON.stringify(html)});
  assert.equal(input,${JSON.stringify(csvLink(html,now).url)});
  return new Response(${JSON.stringify(body)});
};`);
  const next = run('new.json','--import',pathToFileURL(preload).href,cli,'run','--only','destatis-sterbefaelle');
  const bio = next.scenarios.find((s: ScenarioView)=>s.id==='bio');
  assert.equal(bio.context.length,1);
  assert.match(bio.context[0].title,/19\.584/);
  assert.deepEqual({...next,scenarios:next.scenarios.map((s: ScenarioView)=>s.id==='bio'?{...s,context:[]}:s)},old);
});
