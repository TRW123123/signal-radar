# Dot-Ledger · Signal Radar v4

Bestätigte v4-Punkte: **1 / 100**. Frühere v3-Arbeiten bleiben historisch.

| ID | Status | Umsetzung und Nachweis |
| --- | --- | --- |
| SR-V4-001 | bestaetigt | Eurostat `sts_inpr_m` B–D, DE/FR/IT/ES, `eurostat-industrial-production`. Original-Fixture, 88 Monatswerte im Replay; niemals in die Krisenwertung einbezogen. Merge 47c558f. Automatischer Push-Lauf [50008840356](https://github.com/TRW123123/signal-radar/actions/runs/50008840356) erfolgreich; Datencommit `baf338ad9f3484ea6dea0cafce4e936f0dfec835`. [Cloudflare-Deploy 50009208865](https://github.com/TRW123123/signal-radar/actions/runs/50009208865) und [kanonischer Snapshot](https://site-signal-radar.safak-t.workers.dev/data/snapshot.json) verifiziert: 08:19:14.549 UTC, SHA-256 `4e73c239b92e38e579164b58ebb39883cd0880018c94e5e285a091f509b76add`, Oktober DE 89,4 / FR 103,6 / IT 94,4 / ES 103,6 (Eurostat p). Öffentlicher Browser: Finanzkrise → Realwirtschaft → Alle aktiven, vier Karten. 701/701 Tests. Rollback-Worker `64241966-1f94-480d-a391-c1ca7f9779c8`. |
| SR-V4-002 | in_arbeit | FTA Washington, monatliche Einstiege (Full Reporter). Echter Fixture und ungewerteter Finance-Kontext; Veröffentlichung erst mit echten öffentlich geprüften Daten bestätigen. |

## Modell – Runde 2/6

Runde 1: +0. Verfügbarkeits-Baseline dokumentiert; ohne verifizierte A/B-Vergleichsfenster und belegte Live-Wirkung keine Modellwertung. Runde 2: kein neuer Modell-Build fällig, +0.

## Separater Sammeltakt

17.12.2026: letzter belegter erfolgreicher natürlicher geplanter Lauf 02:47:27 UTC ([Run 49962209738](https://github.com/TRW123123/signal-radar/actions/runs/49962209738)); vorher 22:36:41 bzw. 14:52:28 UTC am 16.12. Keine zwei Abstände bis 60 Minuten, daher kein Taktpunkt. Der normale Push-Workflow eines Releases ist kein Beleg für stabilen Stundentakt. Keine manuelle Auslösung.
