# DIVI-Intensivregister: Quellenwechsel November 2026

Das RKI entfernte am 26.11.2026 die COVID-spezifischen Intensivvariablen
aus dem laufenden Datensatz. Der Collector lädt die nationale Kapazitätsdatei
vom neuen [RKI-Repository](https://github.com/robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland)
vollständig und liest Spalten nach Namen. Die historischen COVID-Intensivwerte
bleiben in `data/series/bio.clinical.icu_covid_current.jsonl`, ohne Ablauf
durch `--prune-days` und ohne Einfluss auf das aktuelle Scoring.

Am 04.12.2026 lieferte der gezielte CLI-Test 58,0 % PICU-Belegung und 2.387
freie invasive Beatmungsplätze. Test ohne Änderung an Produktionsdaten:

```sh
testdir=$(mktemp -d)
node src/cli.ts run --only rki-intensivregister-github --data "$testdir/data" --out "$testdir/snapshot.json" --history-days 0
npm test
```

[Ankündigung des RKI](https://github.com/orgs/robert-koch-institut/discussions/1):
Die alten Datenreihen zu COVID-Hospitalisierung und 7-Tage-Inzidenz enden
am 18.12.2026. Beide stehen hier nur als geplant im Katalog; es gibt dafür
keine implementierten Collector-Module. Nicht als neue Live-Quellen anbinden.
