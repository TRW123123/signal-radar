# Dot-Ledger · Signal Radar v4

Bestätigte v4-Punkte: **2 / 100**. Frühere v3-Arbeiten bleiben historisch.

| ID | Status | Umsetzung und Nachweis |
| --- | --- | --- |
| SR-V4-001 | bestaetigt | Eurostat `sts_inpr_m` B–D, DE/FR/IT/ES, `eurostat-industrial-production`. Original-Fixture, 88 Monatswerte im Replay; niemals in die Krisenwertung einbezogen. Merge 47c558f. Automatischer Push-Lauf [50008840356](https://github.com/TRW123123/signal-radar/actions/runs/50008840356) erfolgreich; Datencommit `baf338ad9f3484ea6dea0cafce4e936f0dfec835`. [Cloudflare-Deploy 50009208865](https://github.com/TRW123123/signal-radar/actions/runs/50009208865) und [kanonischer Snapshot](https://site-signal-radar.safak-t.workers.dev/data/snapshot.json) verifiziert: 08:19:14.549 UTC, SHA-256 `4e73c239b92e38e579164b58ebb39883cd0880018c94e5e285a091f509b76add`, Oktober DE 89,4 / FR 103,6 / IT 94,4 / ES 103,6 (Eurostat p). Öffentlicher Browser: Finanzkrise → Realwirtschaft → Alle aktiven, vier Karten. 701/701 Tests. Rollback-Worker `64241966-1f94-480d-a391-c1ca7f9779c8`. |
| SR-V4-002 | bestaetigt | FTA Washington: 22 Monatswerte, Oktober 2026 22.057.782 Einstiege bei 61 Meldereihen (Full Reporter; potenziell geschätzt/revidiert), ungewertet. [PR #43](https://github.com/TRW123123/signal-radar/pull/43), Merge `447f3e4`; [normaler Push-Lauf 50018645617](https://github.com/TRW123123/signal-radar/actions/runs/50018645617), Datencommit `651be536cfb0335abb06cc1e42cb86ac2924e9c6`, [Live-Primärsnapshot](https://raw.githubusercontent.com/TRW123123/signal-radar/651be536cfb0335abb06cc1e42cb86ac2924e9c6/frontend/data/snapshot.json) 09:16:35.125 UTC, SHA-256 `a1a8086f66b58a12d25e03b2afa73b7a1e8c7c79dc83ec5d0e51e7ce181f0852`. [Kanonischer Browser](https://site-signal-radar.safak-t.workers.dev/#domains): Finanzkrise → Realwirtschaft → Alle aktiven, Messwert und Primärquelle sichtbar. Ersatzkopie im Cloudflare-Worker planmäßig unverändert (Vorsprung <2 h; [Mirror-Check](https://github.com/TRW123123/signal-radar/actions/runs/50019085071)); GitHub-Rollback per Revert von #43, vorheriger Worker `09487e19-2757-4855-9c63-32758752f663`. 703/703 Tests. |

| SR-V4-003 | in_arbeit | Bestehender Messwertvergleich: Auswahl gemeinsamer Berichtsmonate und Länder für Eurostat DE/FR/IT/ES, jeweils eigene Basis 2021; keine Krisenwertung. Erst Live-Abruf und Browsernachweis zählen. |

## Modell – Runde 3/6

Runde 1: +0. Verfügbarkeits-Baseline dokumentiert; ohne verifizierte A/B-Vergleichsfenster und belegte Live-Wirkung keine Modellwertung. Runde 2: kein neuer Modell-Build fällig, +0. Runde 3: kein neuer Modell-Build fällig, +0.

## Separater Sammeltakt

17.12.2026: letzter belegter erfolgreicher natürlicher geplanter Lauf 09:40:20 UTC ([Run 50022926571](https://github.com/TRW123123/signal-radar/actions/runs/50022926571)); davor 02:47:27 UTC, Abstand 6 h 52 min 53 s ([Run 49962209738](https://github.com/TRW123123/signal-radar/actions/runs/49962209738)); vorher 22:36:41 bzw. 14:52:28 UTC am 16.12. Keine zwei Abstände bis 60 Minuten, daher kein Taktpunkt. Der normale Push-Workflow eines Releases ist kein Beleg für stabilen Stundentakt. Keine manuelle Auslösung.
