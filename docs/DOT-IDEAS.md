# Dot-Ideen · Signal Radar v4

Neue Ideen sind keine bestätigten Punkte. Historische `bestaetigt`-Einträge belegen Auslieferung nach dem früheren Maßstab, keine Frühwarnwirkung. Nach der Zielkorrektur zählen ausschließlich überprüfbare Verbesserungen an einem der sieben Szenarien; die Belege stehen im Abschnitt `SR-REL` des [Ledgers](DOT-LEDGER.md). Ungewerteter Kontext zählt nicht. Kein neuer Proxy und keine neuen Einzel-Quellenseiten.

| ID | Status | Idee und nächste Prüfung |
| --- | --- | --- |
| SR-V4-001 | bestaetigt | Eurostat-Industrieproduktion als echte Financial-Zeitreihe; 88 Monatswerte via Pipeline und vier sichtbare Karten bestätigt; siehe Ledger. |
| SR-I-002 | bestaetigt | [FTA National Transit Database](https://www.transit.dot.gov/ntd): ausgewählte WA-Monatsaggregate; Offizieller Abruf `8bui-9xvu`, Oktober 2026 22.057.782 Einstiege bei 61 Meldereihen; über die echte Pipeline und das öffentliche Radar bestätigt; siehe SR-V4-002. |
| SR-I-003 | bestaetigt | [NOAA CPC Relative ERSSTv6](https://www.cpc.ncep.noaa.gov/data/indices/index.shtml) RONI-Dreimonatswerte 1991–2020. CPC-Tabelle allein, nicht mit PSL mischen. 180 Tage Wartezeit und expliziter Saisonbeginn/-schluss; vorläufiges SON +2,15 °C nur als Fixture-Test. |
| SR-I-004 | offen | EIA-Keystatus am echten Repository prüfen; vorhandenen Collector erst bei nachgewiesen geeignetem bestehenden Zugang als aktiviert führen. Keine Werte oder Tokens aus Chat übernehmen. |
| SR-I-005 | bestaetigt | Ein portabler Einzelmesswertbeleg mit Primärquellenlink, Original-Radar-Zeile und Kennzeichen, zunächst für Eurostat-Industrie und FTA-Washington; kein Gleichwert im Sammel-CSV oder im Strom-Zeitpunktvergleich. |
| SR-I-006 | offen | Modell-/Backtestabdeckung: gemeinsam beobachtete ruhige Zeit exakt zählen und ohne ausreichende Nenner ausdrücklich nicht evaluieren; separat und nicht mit einer Collector-Aufnahme vermischen. |
| SR-I-007 | bestaetigt | Industrieproduktion in einem gewählten Monat im vorhandenen Vergleich zeigen; Basisjahr 2021 immer ländereigen, nicht als Mengenvergleich auslegen. Fehlende Monate und Eurostat-Kennzeichen erhalten. |
| SR-I-008 | offen | [PSE Polen](https://api.raporty.pse.pl/api/his-wlk-cal): zivile nationale gemessene Netzlast, Viertelstunden; API belegt. Einheit, UTC/DST, zukünftige Nullwerte und spezifische Wiederverwendung erst klären. |
| SR-I-009 | offen | [Energinet Energiedataservice](https://www.energidataservice.dk/): CC BY 4.0, potenzieller dänischer Strom-Kontext. PowerSystemRightNow und ProductionConsumptionSettlement antworteten im Test HTTP 200 ohne Datenkörper; echten Zugriff und passende Felder erst verifizieren. |
| SR-I-010 | offen | [ECCC GeoMet Kanada](https://api.weather.gc.ca/collections/hydrometric-realtime): öffentlich gemessene regionale Flusspegel, Live-Abfrage Québec/Ontario mit 112 Treffern; [ECCC End-Use Licence](https://eccc-msc.github.io/open-data/licence/readme_en/). Nur breite zivile Vergleiche mit nachvollziehbarer Standortstichprobe, vergleichbaren Baselines und ausgewiesenen Lücken. Keine personenbezogene Verfolgung, keine Standortverfolgung kritischer Anlagen, keine Summierung überlappender Einzugsgebiete. |
| SR-I-011 | bestaetigt | [Eurostat nrg_cb_gasm](https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_gasm/default/table?lang=en): amtlicher monatlicher Verbrauch in Deutschland, 23 Monatswerte im Original, November 316.447,400 TJ (Brennwert); ungewerteter Energieversorgungskontext. Einheit TJ_GCV und Produkt G3000 fest pinnen und vom vorhandenen wöchentlichen Gasverbrauch abgrenzen. Siehe [Quellen](DOT-QUELLEN.md). |
| SR-I-012 | bestaetigt | [Elexon INDO](https://data.elexon.co.uk/bmrs/api/v1/demand/outturn), offizielle aggregierte beobachtete Nachfrage für Großbritannien (nicht das gesamte Vereinigte Königreich), keylos. UTC-Intervalle und lokale Settlement Days mit 46/48/50 Perioden geprüft; nur getrennt vom ITSDO und ohne Krisenwertung. BMRS-Copyrightvermerk in Anzeige und Rohdaten; produktive Zeitreihe verifiziert (SR-V4-006). |
| SR-I-013 | bestaetigt | [Bank of Canada Valet FXUSDCAD](https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=3): 16.12.2026 1,4470 CAD/USD, amtliche indikative Tagesreferenz, kein Handelssignal. [Nutzungsbedingungen](https://www.bankofcanada.ca/terms/) und Quelle verarbeitet; keine vorhandene USD/CAD-Reihe gefunden, produktiv bestätigt (SR-V4-007). |
| SR-I-014 | offen | [Kanada AQHI Beobachtungen](https://eccc-msc.github.io/open-data/msc-data/aqhi/readme_aqhi_en/): ziviler Luftqualitätsindex, 48 öffentliche Beobachtungsberichte in begrenzter Scout-Stichprobe. Nur breiter Regionalvergleich, vorläufige Beobachtungen getrennt von Vorhersagen; Kohorte, Modellpassung und Abdeckung vor Umsetzung prüfen. Keine persönliche medizinische Empfehlung. |
| SR-I-015 | bestaetigt | INDO-Abdeckung im bestehenden Vergleich prüfen: gespeicherte vs fehlende Halbintervalle je London-Abrechnungstag, 46/48/50, echter veröffentlichter Stichtag und 15-Minuten-Puffer. |
| SR-I-016 | bestaetigt | [NESO GB Carbon Intensity](https://carbonintensity.org.uk/), 133 gCO₂/kWh (nach Revision; zuvor 134) für 14:00–14:30 UTC aus actual, nicht Forecast (125); Methodik als aus gemessenem Erzeugungsmix geschätzter Indikator. Nur nationaler ungewerteter Kontext; CC BY 4.0, kein Konflikt mit INDO oder atmosphärischer Konzentration. |
| SR-I-017 | bestaetigt | MTA New York: offizielle MTA-weite Tagesaggregate für Bus und U-Bahn, getrennt und ungewertet; amtliche SODA-API, OPEN-NY Portalbedingungen. Keine Fahrgäste als eindeutige Personen, kein Ausfallindikator. Siehe SR-V4-011. |
| SR-I-018 | offen | [TSA nationale Tageszählung](https://www.tsa.gov/travel/passenger-volumes): öffentlich gemeldete landesweite Summe; am 17.12. im gewöhnlichen Ausführungsumfeld aktueller und archivierter Abruf HTTP 403, daher kein Collector. Keine Alternativroute zur Umgehung. |
| SR-I-019 | bestaetigt | NASA GISTEMP v4: globaler Land-/Meer-Monatskontext, feste Referenz 1951–1980, mindestens 90 Tage Abstand, keine Wertung oder lokale Wetterableitung. Offizielle Originaldatei fest aufgenommen; produktiv verifiziert (SR-V4-012). |
| SR-I-020 | bestaetigt | BTS Freight TSI: offizieller US-Monatsindex für gewerbliche Gütertransport-Leistung, saisonbereinigt, Monatsmittel 2000=100. Entschärfte Aggregatnutzung, Revisionen gekennzeichnet, keine Ausfallwertung; produktiv verifiziert (SR-V4-013). |
| SR-I-021 | bestaetigt | [Eurostat sts_trtu_m](https://ec.europa.eu/eurostat/databrowser/view/sts_trtu_m/): EU27 realer Einzelhandelsindex ohne Kfz-Handel, kalender- und saisonbereinigt, 2021=100. Offizieller Dezember-Abruf Oktober 105,1 / September 104,8; Dimensionen, sparse Status und Erstaufnahme geprüft; offiziell produktiv (SR-V4-014). |
| SR-I-022 | bestaetigt | Eurostat EU-Straßengütertransport road_go_tq_tott: Gesamtleistung in Mio. Tonnenkilometern pro Quartal, ohne Malta, nicht saisonbereinigt und ungewertet. Keine Fahrzeug- oder Routeninformationen. Produktiv verifiziert (SR-V4-015). |
| SR-I-023 | bestaetigt | Eurostat EU-27 Siedlungsabfall-Aufkommen je Einwohner: historische Jahresschätzung, keine Recyclingquote, imputed-Status ausdrücklich erhalten und produktiv verifiziert (SR-V4-016). |
| SR-I-024 | bestaetigt (SR-V4-018) | [Statistics Canada Rail Total, 23-10-0216-01/v74869](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310021601): September 2026 32.622.960 Tonnen und August 32.849.419, bestätigte Originaltabelle und WDS, ungewerteter Nationalaggregate-Kandidat. Erste Radar-Aufnahme statt erfundener alter Publikationsstände; Lizenzhinweis beachten. |
| SR-I-025 | bestaetigt | [NOAA Climate at a Glance](https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/): nationales CONUS-Niederschlagsmittel monatlich, November 2,47 Zoll, Oktober 2,37; vorläufig und revidierbar, historische zivile Beobachtungen, keine Prognose oder Warnung. |

| SR-I-026 | duplikat | [FRED ICSA](https://fred.stlouisfed.org/series/ICSA): US-Erstanträge, saisonbereinigt, 181.000 am 12.12.2026 laut DOL; mögliche Revision, bereits unverändert in `src/collectors/fred.ts` als `finance.real_economy.jobless_claims` vorhanden. |
| SR-I-027 | in_arbeit | CONUS-Niederschlag im selben Kalendermonat im vorhandenen Vergleich einordnen; echte historische Abdeckung/Provenienz prüfen, keine NOAA-Normalwerte oder Warnung vortäuschen. |
| SR-I-028 | offen | [NOAA GLERL/USNIC](https://www.glerl.noaa.gov/data/ice/) tägliche historische Eisfläche aller Großen Seen; 16.12. offiziell 0,10 %, reguläre Dot-Cloud-Quelle aber zweimal HTTP 503. Erneut nur im normalen Zugriff prüfen. Keine Navigation oder Wertung. |
| SR-I-029 | bestaetigt (SR-V4-019) | [DWD CDC](https://opendata.dwd.de/climate_environment/CDC/regional_averages_DE/monthly/air_temperature_mean/) historisches Deutschland-Flächenmittel, Oktober 2026 10,62 °C; regulär veröffentlicht und öffentlich verifiziert. |
| SR-I-030 | bestaetigt (SR-V4-020) | [EIA US-Regular](https://www.eia.gov/dnav/pet/pet_pri_gnd_a_epmr_pte_dpgal_w.htm): 3,393 USD/US-gal am 14.12., 3,464 USD am 07.12.; echter ungewerteter Wochenerhebungspreis, getrennt vom EIA-Key-Thema. |

| SR-I-031 | bestaetigt (SR-V4-021) | [Eurostat sts_inppd_m](https://ec.europa.eu/eurostat/databrowser/view/sts_inppd_m/): EU-27 inländische industrielle Erzeugerpreise B–D, nicht Produktionsvolumen, Oktober 2026 142,2 (rechnerisch ergänzt); als eigene Reihe verifiziert; November ohne Wert nicht angezeigt. |

| SR-I-032 | bestaetigt (SR-V4-022) | [EU-Kommission Weekly Oil Bulletin](https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en): EU-27 gewichteter Diesel-Wochenpreis, 14.12.2026 1,90131 EUR/L. Eigenständige Reihe; Datum aus dem offiziellen Arbeitsblatt statt Dateiname, Live-Nachweis im Ledger. |
| SR-I-033 | bestaetigt (SR-V4-024) | Eurostat sts_copr_m Bauproduktion Deutschland/Frankreich, NACE F/SCA und eigenes Basisjahr 2021; keine EU-Aggregat- oder Mengenrangliste. Oktober 90,9 und 87,3. |

| SR-I-034 | bestaetigt (SR-V4-025) | [Statistics Canada nationaler Verbraucherpreisindex, 18-10-0004-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000401), Vektor 41690973, Monatsindex ohne Saisonbereinigung, Oktober/November 2026 170,4/169,3. Nicht mit Inflationsrate verwechseln; Lizenzhinweis, Quelle und Duplikate prüfen. |
| SR-I-035 | bestaetigt (SR-V4-026) | Kanada nationaler Warenhandel, amtliche drei Vektoren, BOP/SA in laufenden Mio. CAD. Keine Neuberechnung separat gerundeter Salden. |

| SR-I-036 | bestaetigt (SR-V4-027) | [Eurostat sts_sepr_m](https://ec.europa.eu/eurostat/databrowser/view/sts_sepr_m/), EU-27 gewerbliche Dienstleistungsproduktion ohne Handel, Finanz- und Versicherungsdienste, echte Zeitreihe statt vorhandener statischer Prozentübersicht. September 119,9 `i`; Oktober ohne Wert. [PR #69](https://github.com/TRW123123/signal-radar/pull/69), echte reguläre Sammlung und öffentliches Dashboard einschließlich Originalflag verifiziert. |

| SR-I-037 | bestaetigt (SR-V4-028) | [ONS ECY2/MGDP](https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/ecy2/mgdp): nationale reale britische Bruttowertschöpfung, saisonbereinigter Kettenvolumen-Monatsindex. 103,3 im September und Oktober 2026; keine Wachstumsrate, kein behauptetes Basisjahr. Neue echte Sammelreihe und öffentliches Dashboard einschließlich Monatsbeleg unter [PR #70](https://github.com/TRW123123/signal-radar/pull/70). |

| SR-I-038 | bestaetigt (SR-V4-029) | [Eurostat tour_occ_nim](https://ec.europa.eu/eurostat/databrowser/view/tour_occ_nim/) EU-27, 322.645.427 erfasste Übernachtungen im September 2026; nicht saisonbereinigt, keine eindeutigen Gäste oder Störungsmeldung. Kein Oktoberwert. [PR #71](https://github.com/TRW123123/signal-radar/pull/71), 33 echte historische Monatswerte und öffentliche Karte bestätigt; bisherige Karten unverändert erreichbar. |

| SR-I-039 | bestaetigt (SR-V4-030) | Met Office HadEWP tägliches Niederschlags-Flächenmittel England und Wales; am 15.12.2026 vorläufig 5,67 mm, ohne lokale Warnung oder Prognose. [PR #72](https://github.com/TRW123123/signal-radar/pull/72), regulär gesammelt und öffentlich verifiziert. |

| SR-I-040 | bestaetigt (SR-V4-031) | Reserve Bank of Australia F1 FIRMMCRTD ausschließlich RBA-eigene Zielzinsreihe. 17.12.2026 4,85 % p.a., 18.12. leer; wirksam seit 09.12., nicht ab Tabellentag. [PR #73](https://github.com/TRW123123/signal-radar/pull/73), Sammlung und öffentlicher Radar verifiziert. |

| SR-I-041 | bestaetigt (SR-V4-032) | NOAA/NSIDC Sea Ice Index V4 G02135, Arctic daily extent, 16.12.2026 11,104 Mio. km²; aggregiert, ohne Routen oder Gefahrenaussage. [PR #74](https://github.com/TRW123123/signal-radar/pull/74), regulär gesammelt und öffentlich mit Abrufdatum und DOI verifiziert. |

| SR-I-042 | bestaetigt (SR-V4-033) | Globaler nominaler FAO-Gesamtindex, 132,0 November 2026, 133,7 Oktober in der abgerufenen Revision, kein Dezember. Nur FAO-eigener Gesamtwert, keine Krisenwertung. [PR #75](https://github.com/TRW123123/signal-radar/pull/75), regelhaft gesammelt und öffentlich mit Abrufdatum/CC BY 4.0 verifiziert. |

| SR-I-043 | bestaetigt (SR-V4-034) | Eurostat EU27-Quote offener Stellen jvs_q_r21, B–T, alle Größen, nicht saisonbereinigt. 1,9 % Q3 2026, 2,0 % Q2, kein Q4. [PR #76](https://github.com/TRW123123/signal-radar/pull/76), regulär gesammelt und öffentlich verifiziert. |

| SR-I-044 | bestaetigt (SR-V4-035) | Eurostat EU27-Preisindex tatsächlicher Wohnimmobilienkäufe, prc_hpi_q Q/TOTAL/I15_Q: 168,56 in Q2 2026 und 166,51 in Q1; kein Q3 veröffentlicht. [PR #77](https://github.com/TRW123123/signal-radar/pull/77). Regulär gesammelt und öffentlich verifiziert. |

| SR-I-045 | bestaetigt (SR-V4-036) | NOAA GML/INSTAAR: globales Monatsmittel atmosphärischen Methans, August 2026 1933,73 ppb, Juli 1930,19 ppb laut Originaldatei. Konzentration, keine Emissionsmenge, kein lokaler Messwert. [PR #78](https://github.com/TRW123123/signal-radar/pull/78), Regulär gesammelt und öffentlich verifiziert. |

| SR-I-046 | bestaetigt (SR-V4-037) | EZB MIR Wohnimmobilienkauf-Kredite im Euroraum, tatsächliches Neugeschäft AAR/NDER, Oktober 2026 3,69 % p.a. vorläufig, September 3,62 %, kein November. [PR #79](https://github.com/TRW123123/signal-radar/pull/79), Regulär veröffentlicht und öffentlich verifiziert. |

| SR-I-047 | bestaetigt (SR-V4-038) | Met Office HadCET tägliches Mittel der Lufttemperatur für Central England, 9,8 °C am 16.12.2026 vorläufig. Keine UK-weite Messung, Anomalie oder lokale Prognose. [PR #81](https://github.com/TRW123123/signal-radar/pull/81), Regulär veröffentlicht und öffentlich verifiziert. |

| SR-I-048 | bestaetigt (SR-V4-039) | BIS Japan nominaler effektiver Wechselkurs, breiter gewichteter Korb, November 69,10 (2020=100); [PR #82](https://github.com/TRW123123/signal-radar/pull/82), Regulär veröffentlicht und öffentlich verifiziert. |

| SR-I-049 | bestaetigt (SR-V4-040) | Eurostat nationale Rohmilchlieferungen an Molkereien DE, FR, IE, monatlich in Tausend Tonnen; keine EU-Summe. [PR #83](https://github.com/TRW123123/signal-radar/pull/83), Regulär veröffentlicht und öffentlich verifiziert. |

| SR-I-050 | bestaetigt (SR-V4-041) | Eurostat EU27 formelle Insolvenzerklärungen, SCA 2021=100; Q3 193,7, Q2 195,2, keine Schließungen oder Fallzahlen. [PR #84](https://github.com/TRW123123/signal-radar/pull/84), Regulär veröffentlicht und öffentlich verifiziert. |

| SR-I-051 | bestaetigt (SR-V4-042) | ONS J4MC Online-Anteil am Einzelhandelsumsatz in Großbritannien, November 34,1 %, Vorjahresmonat 32,4 %, Oktober 29,2 %. [PR #85](https://github.com/TRW123123/signal-radar/pull/85), [Beschreibung korrigiert](https://github.com/TRW123123/signal-radar/pull/86) und regulär veröffentlicht; Karte und Detail im öffentlichen Chrome geprüft. |

| SR-I-052 | bestaetigt (SR-V4-043) | Eurostat EA21 Bruttosparquote teina500, feste 21 Länder, S14/S15, ohne Krisenwertung. Q2 14,20 %, Q1 14,43 %. [PR #87](https://github.com/TRW123123/signal-radar/pull/87), regulär veröffentlicht und im öffentlichen Chrome mit exaktem Quartal und Quelle verifiziert. |

| SR-I-053 | bestaetigt (SR-V4-044) | EZB BSI M3-Wachstum zum Vorjahr, wechselnder Euroraum, vorläufiger Oktober, kein Geldbestand. [PR #88](https://github.com/TRW123123/signal-radar/pull/88), regulär veröffentlicht und im öffentlichen Chrome mit 3,6 %, Okt 2026 / EZB P und Originalquelle verifiziert. |

| SR-I-054 | kontext_nicht_gewertet (SR-V4-045) | Statistics Canada, nationale Arbeitslosenquote (LFS), 6,4 % November, kein Dezember. Normaler Push sammelte die Reihe; keine weitere Promotion, kein nachgewiesener Szenarioeffekt. |

### Verifizierte Verfügbarkeit der Ersatzkopie

- **SR-REL-006, abgeschlossen:** Die bisherige Zwei-Stunden-Regel hätte den tatsächlich veröffentlichten, 1:34:12.602 Stunden neueren Stand übersprungen. Der [reguläre Folge-Workflow](https://github.com/TRW123123/signal-radar/actions/runs/50331821429) hat nach beiden Prüfungen das exakte öffentliche Snapshot-Paar bestätigt. [Belege und Grenzen](DOT-LEDGER.md). Keine Änderung am Sammlungstakt, keine tatsächliche Primärstörung beobachtet.

- **SR-REL-009, abgeschlossen:** Abgeschlossene Berichtstage der gemeldeten KI-Störungsbeginne von fortlaufender Verfügbarkeit getrennt; die KI-Ansicht verlinkt direkt auf beide offiziellen Statusseiten. [Belege und Grenzen](DOT-LEDGER.md). Keine neue Datenquelle oder laufende Verfügbarkeitsmessung.

- **SR-REL-010, vorläufig:** OpenAI-Archiv nicht jenseits belegter vollständiger UTC-Tage als Nullwert auslegen. Historische Daten nicht nachschreiben, Claude-Zeitraum unverändert. [Belege und Grenzen](DOT-LEDGER.md). Reguläre echte Ausführung und Prüfung am Ziel noch offen.

- **SR-REL-010, abgeschlossen:** Der [reguläre Produktionslauf](https://github.com/TRW123123/signal-radar/actions/runs/50353412133) hat 17 belegte OpenAI-Tage verarbeitet, keine früheren ergänzt und alle drei bestehenden Reihen unverändert gelassen. Unabhängige öffentliche Sichtprüfung belegt die beibehaltenen Werte. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-011, abgeschlossen:** Finanzkrisen-Rückschau zur Bankenkrise auffindbar gemacht. Der bestehende strenge Test belegt ein schwaches Signal und weist die Geldmarktlücke aus; unveränderte tatsächliche Wiedergabe. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-012, vorläufig:** Gemeinsame Zeitprüfung bei Stablecoin-Abweichung: Cyber regulär verarbeitet und öffentlich geschrieben; Finance wegen bestehendem Intervall noch nicht fällig. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-013, abgeschlossen:** Meta-Ausfall: öffentliches Archiv weist schwache Einzelevidenz und zwei frühere Ausschläge aus, bei unveränderter Wiedergabe. [Belege und Grenzen](DOT-LEDGER.md).
- **Modellprüfung SOFR/SVB, +0:** Offline-Vergleich mit gleicher Engine, 264 Schritte im Ereignis- sowie 209 im Vergleichsarchiv. Historische Veröffentlichungsuhren 08:00 und 14:30 New York separat rekonstruiert, keine zusätzlichen Stufen oder Beiträge. Nur ein Kontrollfenster, keine echten Datenvintages; keine Live-Regel oder Rückfüllung.

- **NVD-Kurzprüfung, offen (+0):** Die beobachteten 44 Einträge am abgeschlossenen UTC-Tag 17.12. sind plausibel (offizielle Aggregatantworten: 43 in einer Suchgruppe, 1 in einer anderen; Gruppenüberschneidung nicht bestätigt). Das sind Datenbankveröffentlichungen, keine aktuelle Betriebsstörung. [PR #108](https://github.com/TRW123123/signal-radar/pull/108) ist ein getesteter Entwurf gegen unvollständige Eingabedaten; kein solcher Lieferfehler beobachtet, kein Sammeltakt oder Scoring geändert. NVD-Quelle und verifizierte Live-Ausführung bleiben getrennte Nachweise.

- **SR-REL-014, abgeschlossen:** In der Nuklear-Ansicht ist der neutrale historische Prüf-Fall erreichbar. Er macht die fehlende Vergleichsabdeckung sichtbar und zeigt nur die gespeicherten Stufen. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-015, abgeschlossen:** Korrekte Fed-H.4.1-Begriffe und direkte Quellen für Gesamtbestand und enthaltenen Primärkredit; Daten, Reihen und Modell unverändert. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-016, abgeschlossen:** Kontinentaleuropäische Frequenz aus der deutschen Messreihe als Verbundmessung ohne Ortsmarke angezeigt; Vier-Minuten-Fenster und unveränderte Messwerte belegt. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-017, vorläufig:** Stundenwert für Notmaßnahmen nur bei drei getrennt belegten Produktreihen und vier exakten UTC-Viertelstunden. Originale Nullwerte bleiben erhalten; Produktionsausführung noch zu belegen. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-017, abgeschlossen:** Im regulären Produktionslauf 24 belegte Viertelstunden in sechs Stunden; tatsächliche neue vollständige Nullwerte in 20:00 und 21:00 UTC im öffentlichen Datenstand. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-018, abgeschlossen:** SOFR-Spanne aus volumengewichtetem 99. Perzentil minus Median korrekt eingeordnet; echte 7 Basispunkte, keine für sich belegte Frühwarnung. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-019, abgeschlossen:** Tatsächlich vorliegende Stromausfalldaten und bloße Internet-Erreichbarkeit werden unter Blackout getrennt. Unklare oder abgelaufene Reihen zählen nicht als direkte Evidenz. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-020, abgeschlossen:** Öffentliche Stablecoin-Karten zeigen bei übereinstimmender Quelle die jeweils letzte Vergleichsbeobachtung mit eigener Uhrzeit; aus derselben Quelle entsteht keine unabhängige Bestätigung. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-021, abgeschlossen:** Ausschlag allein bei NVD-Veröffentlichungen wird im KI-Lagebild auf seine tatsächlich gemessene Quelle begrenzt; alte Stufen bleiben ausdrücklich historisch. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-012, abgeschlossen:** In derselben regulären geplanten Erhebung für beide öffentlichen Stablecoin-Reihen drei datierte Preise belegt; beide 0,091 % um 00:15 UTC. [Belege und Grenzen](DOT-LEDGER.md). Unabhängig von der reinen Anzeige aus SR-REL-020.


- **H.8-Ausgabestand, offen (+0):** [Fed-Ausgabe 18.12.2026](https://www.federalreserve.gov/releases/h8/20261218/) Tabelle 2, Zeile „Borrowings“, zeigt 2.416,5 Mrd. USD (02.12.) und 2.430,1 Mrd. USD (09.12.): +13,6 Mrd. USD innerhalb **einer** Ausgabe. Der [eingefrorene Radar-Verlauf](https://github.com/TRW123123/signal-radar/blob/f4948c11307f276ece0a4328d4211ca8950188b0/data/series/finance.banks.h8_borrowings.jsonl) hält 2.420,928 bzw. 2.430,052; die daraus abgeleiteten +9,124 Mrd. USD sind kein Vergleich derselben Ausgabe. Erstveröffentlichungen und neue amtliche Ausgabe getrennt speichern/anzeigen; Historie und Backtests nicht rückwirkend überschreiben. Keine Live- oder Modelländerung in dieser Runde.

- **SR-REL-022, abgeschlossen:** Derselbe öffentliche Stand zeigte im natürlichen Ablauf 16 aktuelle → 16 gespeicherte Reihen, ohne eine aktuelle Bewertung vorzutäuschen. [Belege und Grenzen](DOT-LEDGER.md).

- **FDIC BankFind, Entwurf (+0):** [PR #118](https://github.com/TRW123123/signal-radar/pull/118) trennt bestätigte Bankausfälle (`RESTYPE=FAILURE`) von Unterstützungsfällen (`ASSISTANCE`) und verwirft unvollständige Antworten; die zwei jüngsten Ausfälle im rollierenden Fenster bleiben unverändert. Letzte erfolgreiche Quellenabfrage: 19.12.2026 00:24:45.135 UTC. Das nominale 720-Minuten-Intervall endet am 19.12.2026 12:24:45.135 UTC; der Sammler nutzt für die Prüfung Faktor 0,9, also technisch frühestens 11:12:45.135 UTC ohne späteren Wiederholungszeitpunkt. Kein Lauf garantiert oder ausgelöst. Index-Bauzeit und rechnerisches Fensterende sind kein amtlicher Meldestand. Keine Änderung der gespeicherten Historie, kein Merge oder Live-Nachweis.

- **SR-REL-023, abgeschlossen:** Blackout und TV zeigen Redispatch-Arbeit nach UTC-Beginn der Maßnahme, nicht saldierte Tagesarbeit, momentane Leistung oder Stromausfälle. Wert und Score unverändert. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-024, abgeschlossen:** Im öffentlichen TV-Spot bleibt der gemessene frühere Wert bei 0 MW. Er gilt nur für die drei gemeldeten Reihen in dieser Stunde und schließt weder einen Netznotfall noch einen Stromausfall aus. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-025, abgeschlossen:** Die SMARD-Stundenlast ist als Belastung des öffentlichen deutschen Stromnetzes erläutert, nicht als Echtzeit- oder Gesamtverbrauch und nicht als alleiniger Nachweis für Stromausfälle. Daten und Score bleiben unverändert. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-026, abgeschlossen:** Der Wetterwert im Blackout-Bereich zeigt die modellierten Temperatur-Tagesminima dreier Städte im Mittel für einen abgeschlossenen UTC-Tag, keine Stationsmessung, kein Deutschlandmittel und keine Messung der Stromversorgung. [Belege und Grenzen](DOT-LEDGER.md).

- **Hugging Face Status, Recherche (+0):** Die [offizielle Better-Stack-Statusseite](https://status.huggingface.co/) veröffentlicht [JSON](https://status.huggingface.co/index.json) und [RSS](https://status.huggingface.co/feed.rss), nicht die bisher im Katalog vermutete Atlassian-Schnittstelle. RSS enthält mehrere Meldungen je Ereignis und trennt Wartung von Vorfällen. Im Beispiel zwei Updates zu einem Vorfall am 13.11. und zwei Wartungsupdates am 07.10.2026. Keine lückenlose Abdeckung und keine Erlaubnis zur automatisierten Wiederveröffentlichung verifiziert; keine Integration, keine Uptime- oder Null-Aussage.
- **SR-REL-027, abgeschlossen:** DE–LU-Day-Ahead-Tagesmittel nur aus vollständigen eindeutigen UTC-Zeitrastern, inklusive zeitgewichtetem historischem Wechsel. Regulärer Lauf verarbeitete zehn vollständige Tage, neuester Wert öffentlich unverändert 159,7 EUR/MWh; Historie unverändert und kein früherer tatsächlicher Fehlwert belegt. [Belege und Grenzen](DOT-LEDGER.md).

- **Wiederherstellung (+0):** Ein offener Tab kann eine abweichende Originalkopie zum gleichen Erfassungszeitpunkt ausdrücklich übernehmen, statt den angebotenen Klick zu verwerfen. Historie, Takt und Bewertung bleiben unverändert. [Belege und Grenzen](DOT-LEDGER.md).

- **SR-REL-028, abgeschlossen:** Das öffentliche Erfassungsprotokoll weist für genau den angezeigten Datenstand Anzahl und Laufstatus der Sammler aus. Regulärer Lauf und öffentlicher Browser für 07:18 UTC stimmen überein: 52/138 liefen, davon 49 abgeschlossen und 3 fehlgeschlagen. Keine Aussage über neuere Messwerte, vollständige Abdeckung oder regelmäßigere Erfassung. [Belege und Grenzen](DOT-LEDGER.md).

- **Fingrid 209, zurückgestellt (+0):** [Amtlicher nationaler Übertragungsnetzzustand](https://data.fingrid.fi/en/datasets/209), [Zugang und Lizenz](DOT-QUELLEN.md). Fünf aufeinanderfolgende amtliche Drei-Minuten-Werte (08:09–08:24 UTC) waren normal, belegen aber keine lokale Lastversorgung oder Erstveröffentlichung. Winter 2022/23 ist laut [Fingrid-Rückblick](https://www.fingrid.fi/en/news/news/2023/enough-electricity-this-winter--mild-weather-and-energy-savings-played-a-key-role/) ein Kontrollfall mit Vorsorgewarnung, kein positiver Ausfall. Ohne unabhängiges nationales Ereignis und bekannte Erstveröffentlichung kein Score, kein neuer Abruf und kein Schlüsselantrag; Erfassungstakt bleibt vorrangig.

- **Irland, Sturm Éowyn, historischer Interpretationskontrollfall (+0):** [EirGrid-Rückblick, S. 7](https://www.eirgrid.ie/sites/default/files/publications/EirGrid-Winter-Outlook-2025-26.pdf#page=7) trennt wetterbedingte Netzwarnung und Erzeugungsadäquanz. [ESB Networks, 24.01.2025](https://esb.ie/news---insights/press-releases/article/2025/01/24/esb-networks-restore-power-to-143-000-homes--farms-and-businesses-this-afternoon--625-000-remain-without-electricity-supply) meldete nach Ende der Warnung noch rund 625.000 Anschlüsse ohne Strom. Kein landesweiter Totalausfall; Warnstatus und Verteilnetzausfälle bleiben getrennt. Die Warnlaufzeit ist kein Erstveröffentlichungszeitpunkt. Keine neue Quelle in der Pipeline, kein Rücktestsignal.

- **SR-REL-029, abgeschlossen:** Abgelaufene Blackout-Messpunkte bleiben auf dem Globus auffindbar, tragen aber keine aktuelle Warnfarbe mehr und sind als frühere Messwerte markiert. Geprüft mit unverändertem echtem Redispatch-Datenstand im Chromium-Paar und bestätigtem historischen Globus-Punkt im öffentlichen Browser. [Belege und Grenzen](DOT-LEDGER.md).

- **Blackout-Stundenkurven, öffentlicher Nachweis offen (+0):** [PR #128](https://github.com/TRW123123/signal-radar/pull/128) nutzt für bekannte Stundendaten die vorhandene UTC-Zeitachse statt gleicher Abstände. Der echte italienische Netzlastverlauf hatte zwei fehlende Stunden; im Archivpaar bleibt der Wert unangetastet, aber die bisher durchgezogene Linie wird in drei Segmente geteilt. Unbekannte oder nicht stündliche Zeitdaten bleiben unverändert. Browserpaar 390/1440 und CI bestanden; regulärer öffentlicher Nachweis steht noch aus.
