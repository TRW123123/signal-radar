#!/usr/bin/env node
// Veröffentlichungsweg signal-radar (Cloudflare Worker "site-signal-radar", nur Dateien, keine Funktionen).
// Läuft in der GitHub Action .github/workflows/deploy-cloudflare.yml, geht aber auch lokal.
// Gleiche Schritte wie cf-umzug/baue.mjs mit "nurAssets": netlify.toml -> frontend/_headers und _redirects,
// wrangler.jsonc, dann Deploy. Es gibt keinen Build-Schritt: frontend/ wird so ausgeliefert, wie es eingecheckt ist.
// Deploy läuft nur auf die workers.dev-Adresse; Routen auf eine eigene Domain gibt es nicht.
//
//   node cloudflare/baue-ci.mjs              vorbereiten und deployen
//   node cloudflare/baue-ci.mjs --nur-bauen  nur vorbereiten (PR-Prüfung)
// Deploy braucht CLOUDFLARE_API_TOKEN und CLOUDFLARE_ACCOUNT_ID in der Umgebung.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { netlifyZuCloudflare } from './netlify-regeln.mjs';
import { SMARD_PREFIX } from '../frontend/js/smard-original.js';
import { RTE_NATIONAL_ENDPOINT } from '../frontend/js/rte-original.js';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HIER, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(HIER, 'seite.json'), 'utf8'));
const dist = path.join(REPO, cfg.dist);
const WRANGLER = ['--yes', 'wrangler@4.165.0'];

if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error(`${cfg.dist}/ fehlt oder leer.`); process.exit(1); }

const vorschauNoindex = `https://${cfg.worker}.safak-t.workers.dev/*\n  X-Robots-Tag: noindex\n`;
// Textdateien (Schrift-Lizenzen mit Umlauten) brauchen den Zeichensatz im Header; Netlify setzt ihn, Cloudflare nicht.
const textHeader = fs.readdirSync(dist, { recursive: true })
  .map((f) => String(f).replace(/\\/g, '/')).filter((f) => f.endsWith('.txt')).slice(0, 60)
  .map((f) => `/${f}\n  Content-Type: text/plain; charset=utf-8\n`).join('');
// The direct Assets API can persist application/octet-stream for an uploaded JavaScript file.
// Keep nosniff enabled and explicitly replace that metadata on the affected module paths.
const jsHeader = ['/app.js', '/tv.js', '/js/measurement-age.mjs']
  .map((url) => `${url}\n  ! Content-Type\n  Content-Type: text/javascript; charset=utf-8\n`).join('');
const regeln = netlifyZuCloudflare(path.join(REPO, 'netlify.toml'), { extraHeaders: vorschauNoindex + textHeader + jsHeader });
fs.writeFileSync(path.join(dist, '_redirects'), regeln.redirects);
const basisCsp = regeln.headers.match(/^  Content-Security-Policy: (.+)$/m)?.[1];
if (!basisCsp?.includes("connect-src 'self' https://raw.githubusercontent.com;")) {
  console.error('Keine erwartete CSP für die getrennten Originaldaten-Ansichten');
  process.exit(1);
}
const smardCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  `connect-src 'self' ${SMARD_PREFIX};`);
const smardHeaders = `/originale/strom/
  ! Content-Security-Policy
  Content-Security-Policy: ${smardCsp}
`;
const rteCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  `connect-src 'self' ${RTE_NATIONAL_ENDPOINT};`);
const rteHeaders = `/originale/strom-fr/
  ! Content-Security-Policy
  Content-Security-Policy: ${rteCsp}
`;
const euFlightCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/avia_tf_cm;");
const euFlightHeaders = `/originale/fluege-eu/
  ! Content-Security-Policy
  Content-Security-Policy: ${euFlightCsp}
`;
const kaubCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://pegelonline.wsv.de/webservices/rest-api/v2/stations/1d26e504-7f9e-480a-b52c-5932be6549ab/W/currentmeasurement.json https://pegelonline.wsv.de/webservices/rest-api/v2/stations/1d26e504-7f9e-480a-b52c-5932be6549ab/W/measurements.json;");
const kaubHeaders = `/originale/kaub/
  ! Content-Security-Policy
  Content-Security-Policy: ${kaubCsp}
`;
const nyTideCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://api.tidesandcurrents.noaa.gov/api/prod/datagetter;");
const nyTideHeaders = `/originale/new-york-tide/
  ! Content-Security-Policy
  Content-Security-Policy: ${nyTideCsp}
`;
const smhiTempCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://opendata-download-metobs.smhi.se/api/version/1.0/parameter/1/station-set/all/period/latest-hour/data.json;");
const smhiTempHeaders = `/originale/schweden-temperatur/
  ! Content-Security-Policy
  Content-Security-Policy: ${smhiTempCsp}
`;
const missGaugeCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://api.water.noaa.gov/nwps/v1/gauges/memt1 https://api.water.noaa.gov/nwps/v1/gauges/vckm6 https://api.water.noaa.gov/nwps/v1/gauges/btrl1;");
const missGaugeHeaders = `/originale/mississippi-hochwasserpegel/
  ! Content-Security-Policy
  Content-Security-Policy: ${missGaugeCsp}
`;
const railEuCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/rail_pa_quartal;");
const railEuHeaders = `/originale/bahn-eu/
  ! Content-Security-Policy
  Content-Security-Policy: ${railEuCsp}
`;
const frGroundCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://hubeau.eaufrance.fr;");
const frGroundHeaders = `/originale/frankreich-grundwasser/
  ! Content-Security-Policy
  Content-Security-Policy: ${frGroundCsp}
`;
const frPowerCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://odre.opendatasoft.com;");
const frPowerHeaders = `/originale/frankreich-strommix/
  ! Content-Security-Policy
  Content-Security-Policy: ${frPowerCsp}
`;
const airEuCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://ec.europa.eu;");
const airEuHeaders = `/originale/eu-flugverkehr/
  ! Content-Security-Policy
  Content-Security-Policy: ${airEuCsp}
`;
const co2Csp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://gml.noaa.gov;");
const co2Headers = `/originale/co2-atmosphaere/
  ! Content-Security-Policy
  Content-Security-Policy: ${co2Csp}
`;
const laborUsCsp = basisCsp.replace("connect-src 'self' https://raw.githubusercontent.com;",
  "connect-src 'self' https://api.bls.gov;");
const laborUsHeaders = `/originale/usa-arbeitsmarkt/
  ! Content-Security-Policy
  Content-Security-Policy: ${laborUsCsp}
`;
fs.writeFileSync(path.join(dist, '_headers'), regeln.headers + smardHeaders + rteHeaders + euFlightHeaders + kaubHeaders + nyTideHeaders + smhiTempHeaders + missGaugeHeaders + railEuHeaders + frGroundHeaders + frPowerHeaders + airEuHeaders + co2Headers + laborUsHeaders);
for (const w of regeln.warnungen) console.log('WARNUNG', w);
const dateien = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).length;
console.log(`${dateien} Dateien, ${regeln.anzahl} Weiterleitungen`);
if (dateien > 20000) { console.error('Über 20.000 Dateien: Cloudflare-Gratisgrenze'); process.exit(1); }
if (!/Content-Security-Policy/.test(regeln.headers)) { console.error('Sicherheits-Header fehlen: netlify.toml nicht gelesen?'); process.exit(1); }

const wrangler = {
  name: cfg.worker,
  compatibility_date: '2026-11-01',
  workers_dev: true,
  preview_urls: false,
  assets: { directory: `../${cfg.dist}`, html_handling: 'auto-trailing-slash', not_found_handling: 'none' },
  observability: { enabled: true },
  ...(cfg.routes ? { routes: cfg.routes } : {}),
};
fs.writeFileSync(path.join(HIER, 'wrangler.jsonc'), JSON.stringify(wrangler, null, 2));
console.log(`Modus: ${cfg.vorschau}${cfg.routes ? ` (${cfg.routes.length} Route(n))` : ' (keine Routen)'}`);

if (process.argv.includes('--nur-bauen')) { console.log('vorbereitet, nicht deployt'); process.exit(0); }
if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) {
  console.error('CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID fehlen.'); process.exit(1);
}
const r = spawnSync('npx', [...WRANGLER, 'deploy'], { cwd: HIER, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const aus = (r.stdout || '') + (r.stderr || '');
console.log(aus.split(/\r?\n/).filter((z) => /Uploaded|https:\/\/|Current Version|Total Upload|assets|ERROR|error/i.test(z)).join('\n'));
if (r.status !== 0) { console.error('wrangler deploy fehlgeschlagen'); process.exit(1); }
