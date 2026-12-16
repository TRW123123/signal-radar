# Signal Radar: Ausfallreserve für die Datensammlung

`node ops/collect-watchdog/measure.mjs` misst Runner-Laufzeit, Abstände der
Runner-Starts und der Daten-Commits unabhängig. GitHub meldet keine IDs für
ausgefallene Solltermine; die Messung behauptet keine exakte Queue-Verzögerung.

Der separate Cloudflare Worker prüft alle 30 Minuten beide Snapshot-Kopien.
Nur die primäre zählt für die Entscheidung. Ist sie mindestens 45 Minuten alt
und GitHub meldet weder laufende noch kürzlich gestartete Jobs, fordert der
Worker den vorhandenen `collect.yml` auf `master` an. Eine Annahme ist keine Veröffentlichung. Die API-Version 2026-03-10 liefert bei HTTP 200 eine Workflow-Lauf-ID; der Status enthält dann einen sicheren Link zum Lauf. Bei einer erfolgreichen Antwort ohne verwertbare ID wird nicht erneut gestartet. Erst ein neuer, live ausgewählter Snapshot belegt Erholung.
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

## Alternative zum belegten Cron-Kontingent

Wenn kein Workers-Free-Cron-Slot verfügbar ist, kann der vorhandene stündliche
Check stattdessen eine **private Queue** mit `{"kind":"collect-watchdog-check"}`
anstoßen. Keine öffentliche Route und kein neuer periodischer Cloudflare-Cron.
Den Queue-Consumer mit Batchgröße 1, maximaler Parallelität 1 und 0 Retries
betreiben. Dasselbe Worker-Skript erwartet für diesen Modus eine separate
private D1-Bindung `WATCHDOG_STATE`, initialisiert mit `lease.sql`. Die
atomare 45-Minuten-Lease verhindert doppelte Anstöße auch bei überlappenden
oder wiederholten Benachrichtigungen. Bei fehlender Datenbank wird nichts
ausgelöst. Die letzte Entscheidung kann am privaten D1-Eintrag geprüft werden.
Höchstgrenzen, freie Worker/Queue/D1-Kapazität und Token vor Aktivierung prüfen.
Ohne passendes Repo-Token kann die Queue nur beobachten. Ein akzeptierter
Dispatch bleibt eine Anforderung, keine bestätigte Datenveröffentlichung.

## Beleg für drei echte Veröffentlichungen

`node ops/collect-watchdog/prove-cadence.mjs` prüft die letzten kanonischen
Marker-Dateiänderungen am jeweiligen unveränderlichen Commit: Live-Modus,
Dateigröße, SHA-256 und übereinstimmende Snapshot-Zeit. Die zwei neuesten
Abstände müssen positiv und höchstens 60 Minuten sein. Korrekturen zur
gleichen Messzeit zählen nicht; bei fehlendem Beleg wird keine Lücke
übersprungen. Ergänzend den neuesten Snapshot am öffentlichen Ziel und den
auslösenden Lauf prüfen. Der Helfer misst nur; er ändert nichts am Datentakt.
