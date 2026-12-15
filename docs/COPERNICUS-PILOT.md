# Copernicus-Kartierung: datierter Welt-Pilot

Diese einzelne Karte zeigt einen manuellen Stand aus den ersten bis zu fünf offiziellen
[Rapid-Mapping-Aktivierungen](https://mapping.emergency.copernicus.eu/about/how-to-harvest-cems-mapping-data/emergency-response-data/).
Sie ist kein Vollständigkeitsnachweis, keine laufende Gefahrenwarnung und kein Teil von GDACS,
dem Radar-Datenalter oder dem Krisen-Score. Sie spielt keine Kartenprodukte ein und speichert
keine Koordinaten. Länder stammen aus der strukturierten Quelle, nicht aus dem Titel.

`node scripts/capture-copernicus-pilot.mjs frontend/data/copernicus-pilot.json` aktualisiert den
Pilotstand nur manuell nach erfolgreicher Erfassung. Es gibt keinen Cron und keinen
Abruf durch Besucher beim Anbieter. Bei Fehler den früheren Stand behalten; die Seite kennzeichnet
ihn nach 24 Stunden ausdrücklich als alt. Eine lesbare Datei ohne passende Aktivierung ist keine
Entwarnung. Für reproduzierbare Tests zusätzlich die öffentliche fixture und ihren tatsächlichen
Erfassungszeitpunkt als die zwei Argumente nach dem Ausgabepfad übergeben.
