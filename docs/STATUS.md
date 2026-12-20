# Status

Automatisch erzeugt von `scripts/status_report.py` am 2026-12-20 15:30 UTC. Nicht von Hand ändern; neu erzeugen mit `python3 -I scripts/status_report.py`.

Quellen der Zahlen: `catalog/scenarios.json`, `catalog/signals/*.json`, die geladenen Collectors (`src/collectors/*.ts`) und deren Kopfkommentar (`VERIFIED:`). Aufgezeichnete echte Antworten unter `fixtures/` stammen vom 2026-11-17T00:16:13Z.

Signale eines Szenarios = Katalog-Einträge plus Signale, die ein Collector zusätzlich deklariert (so verfährt auch die Engine). Ein Signal, das mehreren Szenarien dient, zählt in jeder Szenario-Zeile, in den Gesamtsummen nur einmal.

## Szenarien

| Szenario | Titel | Bereiche | Signale | davon mit Collector | davon nur katalogisiert | davon Klasse D (Aufmerksamkeit, nie gewertet) |
|---|---|---:|---:|---:|---:|---:|
| `cyber` | Cyberangriff | 9 | 304 | 117 | 187 | 37 |
| `war` | Kriegseskalation | 7 | 178 | 65 | 113 | 30 |
| `blackout` | Blackout und Energiekrise | 7 | 105 | 50 | 55 | 3 |
| `ai` | KI-Vorfall | 6 | 77 | 19 | 58 | 16 |
| `finance` | Finanzkrise und Bankenstress | 7 | 115 | 68 | 47 | 6 |
| `nuclear` | Nuklearer Zwischenfall | 6 | 79 | 28 | 51 | 10 |
| `bio` | Pandemie und Ausbrüche | 8 | 85 | 25 | 60 | 11 |

Summe (je Signal einmal): **943 Signale**, davon **372 mit Collector**, 571 nur katalogisiert. Davon stehen 832 in den Katalog-Dateien und 111 nur im Collector.

## Signale je Szenario und Bereich

### Cyberangriff (`cyber`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `routing` | Internet-Routen | 1 | 17 | 5 | 0 |
| `outages` | Gemessene Ausfälle | 1 | 34 | 17 | 0 |
| `dns_core` | Kern-Dienste | 0.9 | 19 | 3 | 0 |
| `threat` | Angriffs-Telemetrie | 0.9 | 43 | 23 | 2 |
| `vuln` | Schwachstellen | 0.7 | 27 | 15 | 0 |
| `finance` | Zahlungsverkehr | 1 | 23 | 9 | 0 |
| `services` | Dienste und Firmenmeldungen | 0.8 | 23 | 7 | 0 |
| `markets` | Märkte und Insider | 0.6 | 30 | 12 | 0 |
| `physical` | Strom, Verkehr, Funk | 0.9 | 45 | 15 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 35 | 10 | 35 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 8 | 1 | 0 |

### Kriegseskalation (`war`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `military` | Militär in Luft, See und All | 1 | 32 | 2 | 0 |
| `conflict` | Gemessene Kampfhandlungen | 1 | 24 | 13 | 0 |
| `shipping` | Schifffahrt und Meerengen | 0.9 | 14 | 2 | 0 |
| `connectivity` | Internet und Strom in Konfliktgebieten | 0.9 | 14 | 11 | 0 |
| `government` | Verhalten von Staaten | 0.8 | 21 | 1 | 0 |
| `energy` | Energieversorgung | 0.6 | 5 | 3 | 0 |
| `markets` | Märkte und Wetten | 0.6 | 37 | 23 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 30 | 10 | 30 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 1 | 0 | 0 |

### Blackout und Energiekrise (`blackout`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `grid` | Stromnetz | 1 | 26 | 14 | 0 |
| `gas` | Gasversorgung | 1 | 15 | 7 | 0 |
| `prices` | Energiepreise | 0.8 | 10 | 4 | 0 |
| `weather` | Wetter | 0.9 | 18 | 10 | 0 |
| `plants` | Kraftwerke und Pegel | 0.9 | 9 | 1 | 0 |
| `outages` | Gemessene Stromausfälle | 1 | 19 | 12 | 0 |
| `markets` | Märkte | 0.6 | 4 | 2 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 3 | 0 | 3 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 1 | 0 | 0 |

### KI-Vorfall (`ai`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `platforms` | Modell-Plattformen | 1 | 16 | 4 | 0 |
| `supply_chain` | Software-Lieferkette | 1 | 15 | 7 | 0 |
| `agents` | Aktivität autonomer Agenten | 0.9 | 13 | 2 | 0 |
| `incidents` | Vorfall-Sammlungen | 0.6 | 5 | 1 | 1 |
| `compute` | Rechenleistung und Strom | 0.7 | 7 | 1 | 0 |
| `markets` | Märkte und Wetten | 0.6 | 6 | 2 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 14 | 2 | 14 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 1 | 0 | 1 |

### Finanzkrise und Bankenstress (`finance`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `money_market` | Geldmarkt | 1 | 17 | 10 | 0 |
| `credit` | Kreditaufschläge | 1 | 14 | 9 | 0 |
| `banks` | Banken | 1 | 15 | 5 | 0 |
| `volatility` | Schwankungen | 0.8 | 5 | 2 | 0 |
| `crypto` | Krypto | 0.5 | 8 | 3 | 0 |
| `real_economy` | Realwirtschaft | 0.6 | 41 | 35 | 0 |
| `markets` | Märkte | 0.5 | 8 | 4 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 6 | 0 | 6 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 1 | 0 | 0 |

### Nuklearer Zwischenfall (`nuclear`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `radiation` | Strahlung in der Umwelt | 1 | 19 | 2 | 0 |
| `seismic` | Erdbeben und Explosionen | 0.9 | 12 | 8 | 0 |
| `plants` | Kraftwerke | 0.7 | 11 | 1 | 0 |
| `alerts` | Amtliche Warnungen | 0.3 | 7 | 3 | 0 |
| `military` | Militär und Luftraum | 0.6 | 7 | 2 | 0 |
| `markets` | Märkte, Wetten und Vorsorgekäufe | 0.5 | 9 | 8 | 2 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 8 | 4 | 8 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 6 | 0 | 0 |

### Pandemie und Ausbrüche (`bio`)

| Bereich | Titel | Gewicht | Signale | mit Collector | Klasse D |
|---|---|---:|---:|---:|---:|
| `wastewater` | Abwasser | 1 | 17 | 8 | 0 |
| `clinical` | Arztbesuche und Krankenhäuser | 1 | 27 | 13 | 0 |
| `outbreaks` | Ausbruchsmeldungen | 0.4 | 5 | 0 | 0 |
| `animal` | Tierseuchen | 0.9 | 9 | 0 | 0 |
| `genomic` | Erbgut-Überwachung | 0.8 | 4 | 0 | 0 |
| `mortality` | Sterbefälle | 0.8 | 4 | 0 | 0 |
| `behaviour` | Verhalten und Versorgung | 0.5 | 3 | 0 | 0 |
| `markets` | Märkte | 0.4 | 4 | 1 | 0 |
| `attention` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 11 | 2 | 11 |
| `context` | (kein Szenario-Bereich: Aufmerksamkeit oder Kontext, nie gewertet) | – | 1 | 1 | 0 |

## Collectors

`VERIFIED` kommt aus dem Kopfkommentar der Datei: **ja** = Parser gegen eine echte aufgezeichnete Antwort geprüft, **teilweise** = nur ein Teil der Abrufe oder Felder geprüft, **nein** = nur nach Dokumentation oder Erinnerung gebaut. Der Grund steht so im Kopfkommentar (gekürzt).

| Collector | VERIFIED | Grund (aus dem Kopfkommentar) | Key nötig | Signale | Intervall (min) | Test |
|---|---|---|---|---:|---:|---|
| `adsb-lol` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 3 | 15 | ja |
| `agsi` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752) für die EU-Signale (36 Werte, war.energy.eu_gas_storage, cyber.physical.storage_level_anomaly_eu). Teilsignal blackout.gas.storage_by_site_critical: Live-Abruf mit der alten EIC sch… | `SR_AGSI_KEY` | 3 | 360 | ja |
| `ai-hf-hub` | ja | (Live-Lauf 24.11.2026, 1 Beobachtungen) | nein | 1 | 60 | ja |
| `ai-provider-incidents` | ja | (Live-Lauf 24.11.2026, 135 Beobachtungen) | nein | 3 | 360 | ja |
| `aisstream` | nein | (ungeprüft bis Key). Nachrichtenformat nach Doku; Fixture fixtures/aisstream/doc-sample-messages.json ist nach der Doku nachgebaut, keine echte Aufzeichnung. | `SR_AISSTREAM_KEY` | 3 | 60 | ja |
| `alerts-in-ua` | nein | (ungeprüft bis Key). Ohne Token HTTP 401; Format nach offizieller Doku (Beispiel und Modell "Alert"). | `SR_ALERTS_IN_UA_KEY` | 2 | 15 | ja |
| `alsi` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752): 72 Werte. | `SR_ALSI_KEY` | 4 | 360 | ja |
| `bfs-odl` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 2 | 60 | nein |
| `bis-japan-neer` | ja | (official BIS EER bounded CSV captured 18.12.2026 and replayed). | nein | 1 | 1440 | ja |
| `bitnodes` | ja | (17.11.2026, echte Antwort; 100 Snapshots, 17 680 bis 20 385 Knoten, Zeitstempel unregelmäßig) | nein | 1 | 60 | ja |
| `blackout-energy-prices-github` | ja | (17.11.2026, echte Antwort) | nein | 2 | 1440 | ja |
| `blackout-grid-bridge` | fehlt | kein VERIFIED-Vermerk im Kopfkommentar | nein | 10 | 60 | ja |
| `blackout-open-meteo` | ja | (Live-Lauf 24.11.2026, 30 Beobachtungen) | nein | 1 | 1440 | ja |
| `boc-fx-usdcad` | ja | (original Valet API answer 17.12.2026 and replay; real collection verified separately). | nein | 1 | 1440 | ja |
| `bts-freight-tsi` | ja | (official 17.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `chromiumdash` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 1 | 360 | ja |
| `cisa-ics` | ja | (17.11.2026, echte Antwort) | nein | 1 | 1440 | ja |
| `cisa-kev` | ja | (17.11.2026, echte Antwort) | nein | 2 | 1440 | ja |
| `cloudflare-radar` | ja | (Live-Lauf 24.11.2026, 510 Beobachtungen) Hint for the orchestrator: the catalog entry lists this source as `cf-radar`; the file/collector id is `cloudflare-radar`. Not built: DNS signals (servfail_rate, dnssec_failures), ranking… | `SR_CLOUDFLARE_KEY` | 7 | 60 | ja |
| `coingecko` | ja | (20.11.2026, echte Antworten ohne Key: fixtures/coingecko/bitcoin-30d.json, pax-gold-30d.json, tether-2d.json). Mit Demo-Key-Header noch nicht gelaufen (gleicher Endpunkt, gleiche Form laut Doku). | `SR_COINGECKO_KEY` | 2 | 60 | ja |
| `ct-logs` | ja | (17.11.2026, echte Antwort): tree_size in the billions (3.0 to 6.8 billion), STH timestamp matches the capture time. | nein | 3 | 60 | ja |
| `cvelist-delta` | ja | (17.11.2026, echte Antwort) | nein | 2 | 360 | ja |
| `defillama` | ja | (17.11.2026, echte Antworten; 56 Tageswerte 0,03-0,08 %, aktueller Wert 0,081 % (USDT 0,99919), plausibel) | nein | 1 | 15 | ja |
| `destatis-sterbefaelle` | fehlt | kein VERIFIED-Vermerk im Kopfkommentar | nein | 0 | 1440 | ja |
| `destatis-unternehmensinsolvenzen` | fehlt | kein VERIFIED-Vermerk im Kopfkommentar | nein | 0 | 1440 | ja |
| `dwd-de-monthly-temperature` | ja | (official 17.12.2026 files and replay). | nein | 1 | 1440 | ja |
| `ec-eu-diesel-price` | ja | (official 17.12.2026 workbook and replay). | nein | 1 | 1440 | ja |
| `ecb-data` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 2 | 720 | ja |
| `ecb-ea-m3-growth` | ja | (official ECB BSI bounded CSV captured 18.12.2026 and replayed). | nein | 1 | 1440 | ja |
| `ecb-finance-rates` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 2 | 720 | ja |
| `ecb-house-purchase-loan-rate` | ja | (official ECB MIR bounded CSV captured 18.12.2026 and replayed). | nein | 1 | 1440 | ja |
| `eia-regular-gasoline-us` | ja | (official 17.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `eia` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752): 76 Werte mit dem eigenen Key; zuvor Fixtures mit DEMO_KEY (fixtures/eia/*.json, Fehlerform error-rate-limit.json). | `SR_EIA_KEY` | 3 | 60 | ja |
| `elexon-indo` | ja | (Original-BMRS-Antworten für 46, 50 und laufenden Tag; Produktion separat). | nein | 1 | 30 | ja |
| `energy-charts-cbet` | ja | (11.12.2026 live gegen api.energy-charts.info/cbet?country=de geprüft) | nein | 1 | 60 | ja |
| `energy-charts` | fehlt | kein VERIFIED-Vermerk im Kopfkommentar | nein | 3 | 60 | ja |
| `eurostat-accommodation-nights-eu` | ja | (official 18.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-bankruptcy-declarations-eu` | ja | (official 18.12.2026 Eurostat JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-business-services-volume-eu` | ja | (official 17.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-construction-volume` | ja | (Original-API-Antwort 18.12.2026; Replay und Parser-Test. Öffentliche Pipeline separat nachweisen.) | nein | 2 | 1440 | ja |
| `eurostat-gas-consumption-de` | ja | (Original-API-Fixur vom 17.12.2026, Replay lokal geprüft; Produktivlauf separat). | nein | 1 | 1440 | ja |
| `eurostat-house-price-index-eu` | ja | (official 18.12.2026 Eurostat JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-household-saving-rate-ea21` | ja | (official 18.12.2026 Eurostat JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-industrial-production` | ja | (Original-API-Antwort 17.12.2026; Replay und Parser-Test. Öffentliche Pipeline separat nachweisen.) | nein | 4 | 1440 | ja |
| `eurostat-job-vacancy-rate-eu` | ja | (official 18.12.2026 Eurostat JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-milk-deliveries` | ja | (official 18.12.2026 Eurostat JSON-stat replay). | nein | 3 | 1440 | ja |
| `eurostat-municipal-waste-eu` | ja | (official 17.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-producer-prices-eu` | ja | (official 17.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-retail-volume-eu` | ja | (official 17.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `eurostat-road-freight-eu` | ja | (official 17.12.2026 original and JSON-stat replay). | nein | 1 | 1440 | ja |
| `faa-nas` | ja | (17.11.2026, echte Antwort; LGA Ground Stop, SFO Ground Delay, 4 gelistete Sperr-NOTAMs). Ändert sich das Schema, wirft der Parser bei fehlender Wurzel, liefert aber 0 bei leeren Listen. | nein | 3 | 15 | ja |
| `faa-notam` | nein | (ungeprüft bis Key). Ohne Key HTTP 401 ({"message":"Unauthorized"}); offizielle Spec nicht öffentlich. | `SR_FAA_NOTAM_USER` + `SR_FAA_NOTAM_PASS` | 3 | 60 | ja |
| `fao-ffpi` | ja | (official FAO nominal composite, original first two columns, replay). | nein | 1 | 1440 | ja |
| `fdic-bankfind` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 1 | 720 | ja |
| `finance-money-market` | ja | (17.11.2026, Replay mit echten Antworten: SOFR-Streuung 7 bp, SOFR-Volumen 3092 Mrd. USD am 13.11., Stablecoin 0,081 %) | nein | 5 | 720 | ja |
| `fingrid` | nein | (ungeprüft bis Key). Antwortform gegen echte keyfreie Portal-Antwort geprüft, Endpunkt mit Key nicht. | `SR_FINGRID_KEY` | 2 | 60 | ja |
| `firehol-blocklists` | ja | (17.11.2026) | nein | 7 | 360 | ja |
| `first-epss` | ja | (17.11.2026, echte Antwort; sieben Tage 10.–16.11. liefern 4382–4387, sehr stabil) | nein | 1 | 1440 | ja |
| `fred-eggs` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752): 35 Werte. Zuvor: Serie am 20.11.2026 über fredgraph.csv ohne Key geprüft (2026-10-01 = 2.320 USD). | `SR_FRED_KEY` | 1 | 1440 | ja |
| `fred` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752): 1326 Werte. Zuvor: Antwortformat aus der offiziellen Doku (Beispielantwort GNPCA) und Fehlerformat echt (ohne Key, 20.11.2026). Alle 31 Serien-IDs am 20.11.2026 gegen https://fred.… | `SR_FRED_KEY` | 31 | 360 | ja |
| `fta-washington-boardings` | ja | (official 17.12.2026 actual response and replay; public delivery recorded separately). | nein | 1 | 1440 | ja |
| `gdelt-doc` | teilweise | (17.11.2026, echte Antwort aus Node und curl): Form { timeline: [{ series, data: [{ date, value }] }] } stimmt, Sprachfilter sourcelang:english / sourcelang:german gilt. GDELT antwortet langsam (12 bis 23 s) und begrenzt auf eine… | nein | 7 | 720 | ja |
| `gfw` | nein | (ungeprüft bis Key). Ohne Token {"error":"invalid token"}; Format nach offizieller Doku (OpenAPI-Beispiel). Offen: ob mehrere regionIds im GET als ODER verknüpft werden (Doku nennt Liste, Semantik nicht beschrieben). | `SR_GFW_KEY` | 2 | 720 | ja |
| `ghsa` | ja | (20.11.2026 ohne Token gegen echte Antworten; Fixtures fixtures/ghsa/*.json sind gekürzt: je Eintrag nur ghsa_id, type, severity, published_at, vulnerabilities[].package; reviewed.json 40 von 74 Einträgen; malware-w0..w3 aus der… | `SR_GITHUB_KEY` | 4 | 1440 | ja |
| `github-air-raid-sirens` | ja | (17.11.2026) | nein | 2 | 1440 | ja |
| `github-deepstate` | ja | (17.11.2026) | nein | 1 | 1440 | ja |
| `github-gas-henry-hub` | ja | (17.11.2026) | nein | 1 | 1440 | ja |
| `github-gas-storage` | ja | (17.11.2026, echte Antwort) | nein | 3 | 1440 | ja |
| `github-oil-prices-finance` | ja | (17.11.2026, echte Antwort) | nein | 1 | 1440 | ja |
| `github-oil-prices` | ja | (17.11.2026) | nein | 3 | 1440 | ja |
| `github-rest` | ja | (20.11.2026 ohne Token gegen echte Antworten; Fixtures fixtures/github-rest/*.json, gekürzt: Suche ohne items, Commit-Listen nur sha und commit.committer.date; Feld _trimmed bzw. Kommentar im Test vermerkt das). | `SR_GITHUB_KEY` | 4 | 60 | ja |
| `github-ukraine-losses` | ja | (17.11.2026) | nein | 2 | 1440 | ja |
| `grip` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 1 | 60 | ja |
| `hn-algolia` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 3 | 720 | ja |
| `ioda` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 22 | 60 | ja |
| `ipsum` | ja | (17.11.2026) | nein | 2 | 360 | ja |
| `layer-eonet` | ja | (Live-Lauf 24.11.2026, 14 Punkte) | nein | 0 | 30 | nein |
| `layer-gdacs` | teilweise | (läuft fehlerfrei, liefert aber nichts; Format prüfen) | nein | 0 | 30 | nein |
| `layer-ioda-outages` | ja | (Live-Lauf 24.11.2026, 25 Punkte) | nein | 0 | 30 | nein |
| `layer-meteoalarm` | ja | (11.12.2026 live gegen feeds.meteoalarm.org geprüft) | nein | 0 | 60 | ja |
| `layer-usgs-quakes` | ja | (Live-Lauf 24.11.2026, 50 Punkte) | nein | 0 | 30 | nein |
| `malwarebazaar` | ja | (Live-Lauf 24.11.2026, 47 Beobachtungen) | `SR_ABUSECH_KEY` | 1 | 60 | ja |
| `mastodon-trends` | ja | (17.11.2026, echte Antwort): history[] mit day (Unix-Sekunden, String), uses, accounts bestätigt; ohne Login abrufbar. Replay: 6 vollständige Tage (laufender Tag verworfen), Summe 834 bis 2909/Tag, Wochenende niedriger. | nein | 1 | 720 | ja |
| `mempool-space` | ja | (17.11.2026, echte Antworten: fastestFee 2 sat/vB, Warteschlange 76 535 Transaktionen / 32,65 MvB; die Pool-Antwort enthält ein langes fee_histogram, die Werte sind plausibel). | nein | 2 | 15 | ja |
| `met-office-hadcet` | ja | (official 2026-12-17 complete response, header + original 125-row captured tail replay). | nein | 1 | 1440 | ja |
| `met-office-hadewp` | ja | (official 2026-12-17 bulletin; unchanged header + original 125-row tail replay). | nein | 1 | 1440 | ja |
| `metaculus` | nein | (ungeprüft bis Key). Format aus der OpenAPI-Spezifikation; 403 ohne Token echt geprüft. | `SR_METACULUS_KEY` | 1 | 360 | ja |
| `msrc-cvrf` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 2 | 1440 | ja |
| `mta-daily-ridership` | ja | (official 17.12.2026 anonymous response, 58 long-format rows, replay). | nein | 2 | 1440 | ja |
| `nasa-firms` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752): 10 Werte mit Key; Area-Endpunkt damit bestätigt. Welche der Signale im Einzelnen Werte hatten, ist im Lauf-Log nachzusehen (Summe 10). | `SR_FIRMS_KEY` | 5 | 360 | ja |
| `nasa-gistemp-loti` | ja | (official 17.12.2026 original and bounded replay). | nein | 1 | 1440 | ja |
| `neso-intensity-gb` | ja | (original NESO ranges and fixture replay; live run separately verified). | nein | 1 | 30 | ja |
| `netztransparenz` | ja | (13.12.2026, echte Antworten mit Client-Token, fixtures/netztransparenz/*.csv). | `SR_NETZTRANSPARENZ_CLIENT_ID` + `SR_NETZTRANSPARENZ_CLIENT_SECRET` | 4 | 60 | ja |
| `nina-warnings` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 3 | 15 | nein |
| `noaa-conus-precipitation` | ja | (official 17.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `noaa-cpc-roni-history` | ja | (official CPC original; version, temporal boundaries and replay tested; live separately). | nein | 1 | 1440 | ja |
| `noaa-gml-global-methane` | ja | (official 18.12.2026 file and local replay). | nein | 1 | 1440 | ja |
| `noaa-swpc` | ja | (17.11.2026, echte Antwort: Array von Objekten { time_tag "2026-11-10T00:00:00" (UTC ohne Z), Kp, a_running, station_count }, 56 Einträge = 7 Tage, Kp 0-3,7). | nein | 1 | 180 | ja |
| `nsidc-arctic-extent` | ja | (official G02135 V4, exact original scalar subset replay). | nein | 1 | 1440 | ja |
| `nvd-cve-api` | ja | (Live-Lauf Actions 20.11.2026, Run 44717048752: 4 Werte mit Key; 20.11.2026 zuvor ohne Key gegen echte Antworten; Fixtures fixtures/nvd-cve-api/*.json, Keyword-Antworten gekürzt: je CVE nur id, published, vulnStatus, descriptions… | nein (optional: `SR_NVD_KEY`) | 2 | 1440 | ja |
| `nyfed-markets` | teilweise | (SOFR: ja, 17.11.2026, echte Antwort; SRF-Suche lieferte 400 mit dem Pfad /rp/repo/all/results/search, neuer Pfad /rp/results/search?operationTypes=Repo nach Gedächtnis, Aufzeichnung steht aus; schlägt auch er fehl, wird der Teil… | nein | 3 | 720 | ja |
| `ons-gb-internet-retail-share` | ja | (official 18.12.2026 ONS JSON; monthly J4MC/DRSI replay). | nein | 1 | 1440 | ja |
| `ons-uk-gva` | ja | (official 18.12.2026 ONS JSON; monthly ECY2/MGDP replay). | nein | 1 | 1440 | ja |
| `ooni` | ja | (17.11.2026, echte Antwort mit 75 Tagen): 2 bis 5 % anomal, über 60 000 Messungen je Tag; Antwort mit 30 Tagen steht zur Aufzeichnung aus. | nein | 10 | 720 | ja |
| `oref-github` | ja | (17.11.2026) | nein | 2 | 1440 | ja |
| `otx` | nein | (ungeprüft bis Key). Antwortform laut Doku/SDK: { count, next, previous, results: [ { id, name, created: "2026-11-19T12:34:56.123000", modified, tags[], ... } ] }. | `SR_OTX_KEY` | 2 | 1440 | ja |
| `polymarket-gamma` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 6 | 360 | ja |
| `pypi` | ja | (17.11.2026, echte Antwort) | nein | 4 | 15 | nein |
| `ransomware-live` | ja | (17.11.2026, echte Antwort) | nein | 2 | 360 | ja |
| `rba-cash-rate-target` | ja | (official F1 RBA-owned FIRMMCRTD, projected original rows, 18.12.2026). | nein | 1 | 1440 | ja |
| `reddit-json` | nein | (ungeprüft bis Key). Format aus der Reddit-API-Doku. | `SR_REDDIT_USER` + `SR_REDDIT_PASS` | 2 | 15 | ja |
| `ripe-atlas` | ja | (17.11.2026, echte Antwort): DE 2 038, weltweit 15 522 verbundene Probes; Antwort ca. 1 500 Zeichen. | nein | 2 | 60 | ja |
| `ripe-stat` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 2 | 60 | ja |
| `rki-amelag-github` | ja | (24.11.2026, echte Antwort: letzte Woche 2026-11-11) | nein | 9 | 1440 | ja |
| `rki-are-github` | ja | (24.11.2026, echte Antwort) | nein | 5 | 1440 | ja |
| `rki-grippeweb-github` | ja | (24.11.2026, echte Antwort) | nein | 2 | 1440 | ja |
| `rki-intensivregister-github` | fehlt | kein VERIFIED-Vermerk im Kopfkommentar | nein | 2 | 1440 | ja |
| `rki-sari-github` | ja | (24.11.2026, echte Antwort) | nein | 6 | 1440 | ja |
| `sam-gov` | nein | (ungeprüft bis Key). Antwortformat aus der Doku (Beispielantwort "totalRecords": 34). | `SR_SAM_GOV_KEY` | 2 | 1440 | ja |
| `sans-isc` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 1 | 360 | ja |
| `sec-edgar` | ja | (17.11.2026, echte Antwort: hits.total.value, hits.hits[]._id/_source{adsh, form, file_date, items[]}) | nein (optional: `SR_SEC_USER_AGENT`) | 1 | 360 | ja |
| `shadowserver` | ja | lokal (20.11.2026, echte Antworten in fixtures/shadowserver/*.json, ungekürzt); auf GitHub-Runnern NEIN (blockiert/fetch failed). | nein | 4 | 1440 | ja |
| `smard` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 1 | 60 | ja |
| `space-track` | nein | (ungeprüft bis Key). Format und Login nach offizieller Doku. | `SR_SPACE_TRACK_USER` + `SR_SPACE_TRACK_PASS` | 1 | 1440 | ja |
| `statcan-canada-cpi` | ja | (official 17.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `statcan-canada-goods-trade` | ja | (official 18.12.2026 WDS response and replay). | nein | 3 | 1440 | ja |
| `statcan-canada-unemployment-rate` | ja | (official 18.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `statcan-rail-tonnage` | ja | (official 17.12.2026 original and replay). | nein | 1 | 1440 | ja |
| `statuspage` | teilweise | (status.json: ja, 17.11.2026, 44 echte Antworten, Replay liefert Werte; incidents.json: nein, Form nach Doku, Fixtures statuspage-incidents/<host>.json stehen in der Queue; Antwortgröße ungeprüft, die Prüf-Umgebung kappt bei 24 0… | nein | 6 | 15 | ja |
| `threatfox` | ja | (Live-Lauf 24.11.2026, 718 Beobachtungen) | `SR_ABUSECH_KEY` | 1 | 60 | ja |
| `tor-metrics` | ja | (17.11.2026, echte Antwort): 73 plausible Tageswerte je Signal, letzter Tag 14.11.2026. | nein | 2 | 720 | ja |
| `tor-relays-github` | ja | (17.11.2026) | nein | 1 | 360 | ja |
| `treasury-fiscal` | ja | (17.11.2026, echte Antwort) | nein | 1 | 720 | ja |
| `tweetfeed` | ja | (17.11.2026) | nein | 2 | 360 | ja |
| `urlhaus` | ja | (Live-Lauf 24.11.2026, 721 Beobachtungen) | `SR_ABUSECH_KEY` | 1 | 60 | ja |
| `usgs-quakes` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 8 | 60 | nein |
| `wikimedia-pageviews` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 8 | 360 | ja |
| `yahoo-chart` | ja | (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel) | nein | 24 | 720 | ja |

## Summen

- Szenarien: 7 (cyber, war, blackout, ai, finance, nuclear, bio)
- Signale gesamt: 943, davon mit Collector 372, nur katalogisiert 571
- Collectors: 138, davon mit Pflicht-Key 24 (SR_ABUSECH_KEY, SR_AGSI_KEY, SR_AISSTREAM_KEY, SR_ALERTS_IN_UA_KEY, SR_ALSI_KEY, SR_CLOUDFLARE_KEY, SR_COINGECKO_KEY, SR_EIA_KEY, SR_FAA_NOTAM_PASS, SR_FAA_NOTAM_USER, SR_FINGRID_KEY, SR_FIRMS_KEY, SR_FRED_KEY, SR_GFW_KEY, SR_GITHUB_KEY, SR_METACULUS_KEY, SR_NETZTRANSPARENZ_CLIENT_ID, SR_NETZTRANSPARENZ_CLIENT_SECRET, SR_OTX_KEY, SR_REDDIT_PASS, SR_REDDIT_USER, SR_SAM_GOV_KEY, SR_SPACE_TRACK_PASS, SR_SPACE_TRACK_USER)
- Von Collectors deklarierte Signale (Summe über Collectors): 372

| VERIFIED | Collectors | Signale dieser Collectors |
|---|---:|---:|
| ja | 119 | 321 |
| teilweise | 4 | 16 |
| nein | 10 | 20 |
| fehlt | 5 | 15 |

Collectors mit `VERIFIED: nein` oder `teilweise` sind die offenen Prüfaufgaben: Antwort aufzeichnen (`fixtures/queue/<collector>.json`), Parser dagegen testen, Vermerk ändern.
