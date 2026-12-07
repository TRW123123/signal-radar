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

## Kleiner, atomarer Checkpoint für Workers Free

Der Collector veröffentlicht `frontend/data/snapshot-freshness.json` im selben
Git-Commit wie eine geänderte Live-Datei. Der Marker enthält Zeit, Dateigröße und
SHA-256 zur Überprüfung durch den Operator. Der Watchdog benötigt nur diese
Metadaten und liest pro Marker höchstens 1024 Bytes. Ein alter statischer
Cloudflare-Marker oder ein fehlender Cloudflare-Marker löst nichts aus; vor der
ersten GitHub-Publikation bleibt der Watchdog bewusst passiv. Aktuell nimmt der
Cloudflare-Deploy beide Datendateien nur bei einem sonstigen Frontend-Deploy mit;
die Reserve wird nicht als aktuelle Messung gewertet.

Sichere Reihenfolge: (1) verifizierten Collector-Stand veröffentlichen und
echten Manifest-Hash gegen die publizierte Snapshot-Datei desselben Commits
prüfen; (2) separaten Worker ohne neue Domain ausschließlich im verifizierten
Workers-Free-Konto/mit verfügbarem Cron-Slot bereitstellen; (3) GitHub-Token
mit Actions: write nur für TRW123123/signal-radar sicher als Worker-Secret
hinterlegen, niemals im Chat; (4) die Ausfallreserve aktivieren, Cron-Slots,
Action und neue Daten für mindestens 24 Stunden beobachten. Widerruf: Cron
entfernen, Worker-Secret löschen und projektbeschränkten Token widerrufen.
Erwartung dieser Regel: Eingriff frühestens nach 45 Minuten, durch halbstündige
Checks im normalen Modell nach 45 bis unter 75 Minuten plus Sammellauf, kein
garantierter 15-Minuten-Takt. Die dispatch-204 allein ist kein Erfolg.
