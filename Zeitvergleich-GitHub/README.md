# Zeitvergleich

Zwei Zeitzonen vergleichen und Uhrzeiten in beide Richtungen umrechnen. Berlin ist fest eingestellt, die zweite Stadt ist frei wählbar. Beide Uhren haben einen Schieberegler und lassen sich auch direkt bearbeiten.

Die App verwendet HTML, CSS und JavaScript. Alle benötigten Dateien liegen in diesem Ordner. Uhrzeiten, Datum und Zeitumstellungen berechnet der Browser anhand seiner IANA-Zeitzonendaten. Die zuletzt ausgewählte Stadt wird auf dem Gerät gespeichert.

## Auf GitHub veröffentlichen

1. Das ZIP auf deinem Computer entpacken.
2. Auf GitHub ein öffentliches Repository erstellen, zum Beispiel mit dem Namen zeitvergleich.
3. Über „Add file“ und „Upload files“ die entpackten Dateien und den Ordner Tests hochladen. Die Datei index.html muss direkt im Hauptverzeichnis des Repositorys liegen.
4. Die Änderungen mit „Commit changes“ speichern.
5. Im Repository „Settings“ und anschließend „Pages“ öffnen.
6. Unter „Build and deployment“ als „Source“ die Option „Deploy from a branch“ wählen.
7. Den Branch main und den Ordner /(root) wählen und mit „Save“ speichern.
8. Sobald GitHub Pages die Veröffentlichung abgeschlossen hat, wird unter „Pages“ der öffentliche Link angezeigt.

Die App ist danach unter der von GitHub angegebenen HTTPS-Adresse erreichbar. Für Besucher ist keine Anmeldung erforderlich. Alle App-Pfade sind relativ, damit auch eine Adresse mit Repository-Unterordner funktioniert.

Die Anleitung folgt der offiziellen GitHub-Dokumentation. [GitHub Pages konfigurieren](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Auf dem iPhone installieren

Die veröffentlichte GitHub-Pages-Adresse in Safari öffnen. Im Teilen-Menü „Zum Home-Bildschirm“ auswählen. Die App hat ein eigenes Icon und öffnet sich anschließend als eigenständige Web-App.

Nach dem ersten vollständigen Laden steht die App auch offline zur Verfügung. Beim Veröffentlichen späterer Änderungen die Versionsnummer in sw.js erhöhen, damit der Offline-Speicher aktualisiert wird.

## Lokal ausprobieren

In diesem Ordner einen lokalen Webserver starten, zum Beispiel mit Python.

```sh
python3 -m http.server 8000
```

Anschließend http://localhost:8000 im Browser öffnen. Zum Testen der installierbaren Version die HTTPS-Adresse von GitHub Pages verwenden.

## Tests

Mit installiertem Node.js ab Version 20 im Projektordner ausführen.

```sh
node --test Tests/*.test.cjs
```

Die Tests prüfen beide Umrechnungsrichtungen, Datumswechsel, Sommerzeitumstellungen und den Offline-Ladepfad.
