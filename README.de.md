# Signal Radar

[English README](README.md) · **Live-Seite:** [https://radar.st-automatisierung.de/](https://radar.st-automatisierung.de/)

Signal Radar ist ein offenes Anomalie-Radar ohne externe Abhängigkeiten: Es liest öffentliche, passive Messdaten (Netzwerke, Stromnetze, Märkte, Meldungen) und zeigt je Thema, ob die Messwerte gerade ungewöhnlich sind — und in wie vielen voneinander unabhängigen Bereichen gleichzeitig. Es ist ein Messinstrument, keine Vorhersage.

![Signal Radar, Desktop-Ansicht](frontend/design/renders/r4/desktop.png)

## Was man auf der Seite sieht

- **Antwort je Thema.** Sieben Themen (Cyberangriff, Kriegseskalation, Blackout und Energiekrise, KI-Vorfall, Finanzkrise und Bankenstress, nuklearer Zwischenfall, Pandemie und Ausbrüche), jeweils mit einer Stufe von 0 (Ruhig) bis 4 (Akut) und der Begründung bis zur einzelnen Messung.
- **Globus mit Messpunkten.** Jede Messung mit bekanntem Ort liegt auf dem Globus. Ruhige Punkte sind dezent, ungewöhnliche leuchten. Dazu kommen ungewertete Kartenschichten (Erdbeben, Naturereignisse, Katastrophenmeldungen), die nie in die Stufe einfließen.
- **Gerüchte-Abgleich.** Zu kursierenden Behauptungen steht neben der Aufmerksamkeit im Netz, was die Messdaten dazu zeigen. Aufmerksamkeit (Suchtrends, Seitenaufrufe, Foren) wird getrennt von der Messung geführt, die Lücke zwischen beiden wird benannt.
- **Rückblick auf echte Ereignisse.** Das Radar spielt vergangene Ereignisse (z. B. Stromausfall auf der Iberischen Halbinsel 2025, Rogers-Ausfall 2022, Facebook-Ausfall 2021) und ruhige Vergleichszeiträume ab — inklusive dokumentierter Fehlschläge.

## Grundsätze

- **Nur öffentliche, passive Messdaten.** Kein Scannen, Proben oder Testen fremder Systeme, keine Umgehung von Logins oder Bezahlschranken.
- **Keine Personen.** Nur Aggregate und Daten zu Infrastruktur, Märkten und Netzen, keine Profile, keine einzelnen Konten.
- **Misstrauen in beide Richtungen.** Offizielle Aussagen und Presse erscheinen als ungewerteter Kontext. Jede Abweichung wird mit der eigenen Vergangenheit der Messreihe verglichen (Median/MAD), auf harmlose Ursachen gedämpft und zählt für höhere Stufen erst bei gleichzeitiger Abweichung in mehreren unabhängigen Bereichen.

## Bestand

- **7 Themen** (`catalog/scenarios.json`)
- **138 Collectors** (`src/collectors/*.ts`)
- **943 Signale im Katalog**, davon **372 mit Collector** ([docs/STATUS.md](docs/STATUS.md))
- **840+ automatisierte Tests** (`npm test`)

Details zum Bewertungsmodell: [docs/SCORING.md](docs/SCORING.md) · Kalibrierung: [docs/CALIBRATION.md](docs/CALIBRATION.md) · Ehrliche Grenzen & Backtest: [backtest/REPORT.md](backtest/REPORT.md).

## Selbst betreiben

Voraussetzung: **Node.js ab 22.18**. Kein Build, keine Abhängigkeiten, kein `npm install`:

```bash
npm test                          # Tests
npm run replay                    # Collectors gegen aufgezeichnete Antworten (fixtures/) abspielen
npm run serve                     # Frontend lokal auf http://localhost:4173
npm run run                       # Live: Collectors abrufen und Snapshot bauen (braucht Internet)
npm run collect                   # nur sammeln
npm run snapshot                  # nur Snapshot aus gespeicherten Daten bauen
python3 -I scripts/status_report.py   # docs/STATUS.md neu erzeugen
```

Schlüssel sind optional ([docs/KEYS-NEEDED.md](docs/KEYS-NEEDED.md)). Betrieb über GitHub Actions + Cloudflare Workers: [docs/DEPLOY.md](docs/DEPLOY.md).

## Mitmachen, Lizenz, Betreiber

- **Mitmachen:** [CONTRIBUTING.md](CONTRIBUTING.md), [Collector-Guide](docs/COLLECTOR-GUIDE.md), [Offene Fragen](docs/OPEN-QUESTIONS.md).
- **Lizenz:** Der Code steht unter der [MIT-Lizenz](LICENSE). Schriften unter `frontend/assets/fonts/` stehen unter SIL OFL 1.1. Quellen-Nennung und Nutzungsbedingungen der Rohdaten: [docs/DATA-TERMS.md](docs/DATA-TERMS.md) und [docs/LICENSE-TODO.md](docs/LICENSE-TODO.md).
- **Betrieben & gepflegt von:** [ST-Automatisierung](https://st-automatisierung.de/) — B2B-Automatisierung, Datensysteme und KI-Engineering.
