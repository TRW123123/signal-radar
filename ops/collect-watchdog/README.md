# Signal Radar: Ausfallreserve für die Datensammlung

`node ops/collect-watchdog/measure.mjs` misst Runner-Laufzeit, Abstände der
Runner-Starts und der Daten-Commits unabhängig. GitHub meldet keine IDs für
ausgefallene Solltermine; die Messung behauptet keine exakte Queue-Verzögerung.

Der separate Cloudflare Worker prüft alle 30 Minuten beide Snapshot-Kopien.
Nur die primäre zählt für die Entscheidung. Ist sie mindestens 45 Minuten alt
und GitHub meldet weder laufende noch kürzlich gestartete Jobs, fordert der
Worker den vorhandenen `collect.yml` auf `master` an. Ein HTTP-Status 204
belegt nur Annahme. Der nächste Snapshot belegt tatsächliche Erholung.
Bei unklarer Daten- oder Queue-Lage bleibt er passiv. Es gibt keinen
HTTP-Auslöser und nichts ändert das bestehende Cron-Intervall.

Betriebsvoraussetzung: Ein ausschließlich für dieses Repository berechtigter
GitHub-Zugang mit **Actions: write**, im Cloudflare-Worker als Secret
`GITHUB_ACTIONS_TOKEN`. Nicht ins Repo oder in Nachrichten eintragen. Das
vorhandene GitHub-Actions-Setup bleibt zuständig für Sammlung und Veröffentlichung.
Ohne Secret misst der Worker nur. Cron nach Test zunächst 24 Stunden
beobachten, mit Sollzeit, Start und Veröffentlichung separat protokollieren.

Tests: `node --test tests/collect-watchdog.test.ts` (keine externen Schreibzugriffe).
