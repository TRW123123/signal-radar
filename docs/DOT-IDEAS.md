# Dot-Ideen · Signal Radar v4

Neue Ideen sind keine bestätigten Punkte. Kein neuer Proxy und keine neuen Einzel-Quellenseiten.

| ID | Status | Idee und nächste Prüfung |
| --- | --- | --- |
| SR-V4-001 | bestaetigt | Eurostat-Industrieproduktion als echte Financial-Zeitreihe; 88 Monatswerte via Pipeline und vier sichtbare Karten bestätigt; siehe Ledger. |
| SR-I-002 | bestaetigt | [FTA National Transit Database](https://www.transit.dot.gov/ntd): ausgewählte WA-Monatsaggregate; Offizieller Abruf `8bui-9xvu`, Oktober 2026 22.057.782 Einstiege bei 61 Meldereihen; über die echte Pipeline und das öffentliche Radar bestätigt; siehe SR-V4-002. |
| SR-I-003 | offen | [NOAA PSL RONI](https://psl.noaa.gov/data/timeseries/month/data/roni.csv): amtliche beobachtungsgestützte Monatsserie, November 2,090; Dezember-Sentinel −9999; Dreimonatsfenster, fehlende Sentinelwerte und Publikationsverzug explizit; nur geeigneter ungewerteter Kontext, keine Vorhersage. |
| SR-I-004 | offen | EIA-Keystatus am echten Repository prüfen; vorhandenen Collector erst bei nachgewiesen geeignetem bestehenden Zugang als aktiviert führen. Keine Werte oder Tokens aus Chat übernehmen. |
| SR-I-005 | bestaetigt | Ein portabler Einzelmesswertbeleg mit Primärquellenlink, Original-Radar-Zeile und Kennzeichen, zunächst für Eurostat-Industrie und FTA-Washington; kein Gleichwert im Sammel-CSV oder im Strom-Zeitpunktvergleich. |
| SR-I-006 | offen | Modell-/Backtestabdeckung: gemeinsam beobachtete ruhige Zeit exakt zählen und ohne ausreichende Nenner ausdrücklich nicht evaluieren; separat und nicht mit einer Collector-Aufnahme vermischen. |
| SR-I-007 | bestaetigt | Industrieproduktion in einem gewählten Monat im vorhandenen Vergleich zeigen; Basisjahr 2021 immer ländereigen, nicht als Mengenvergleich auslegen. Fehlende Monate und Eurostat-Kennzeichen erhalten. |
| SR-I-008 | offen | [PSE Polen](https://api.raporty.pse.pl/api/his-wlk-cal): zivile nationale gemessene Netzlast, Viertelstunden; API belegt. Einheit, UTC/DST, zukünftige Nullwerte und spezifische Wiederverwendung erst klären. |
| SR-I-009 | offen | [Energinet Energiedataservice](https://www.energidataservice.dk/): CC BY 4.0, potenzieller dänischer Strom-Kontext. PowerSystemRightNow und ProductionConsumptionSettlement antworteten im Test HTTP 200 ohne Datenkörper; echten Zugriff und passende Felder erst verifizieren. |
| SR-I-010 | offen | [ECCC GeoMet Kanada](https://api.weather.gc.ca/collections/hydrometric-realtime): öffentlich gemessene regionale Flusspegel, Live-Abfrage Québec/Ontario mit 112 Treffern; [ECCC End-Use Licence](https://eccc-msc.github.io/open-data/licence/readme_en/). Nur breite zivile Vergleiche mit nachvollziehbarer Standortstichprobe, vergleichbaren Baselines und ausgewiesenen Lücken. Keine personenbezogene Verfolgung, keine Standortverfolgung kritischer Anlagen, keine Summierung überlappender Einzugsgebiete. |
| SR-I-011 | offen | [Eurostat nrg_cb_gasm](https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_gasm/default/table?lang=en): amtlicher monatlicher Verbrauch in Deutschland, 23 Monatswerte im Original, November 316.447,400 TJ (Brennwert); ungewerteter Energieversorgungskontext. Einheit TJ_GCV und Produkt G3000 fest pinnen und vom vorhandenen wöchentlichen Gasverbrauch abgrenzen. Siehe [Quellen](DOT-QUELLEN.md). |
