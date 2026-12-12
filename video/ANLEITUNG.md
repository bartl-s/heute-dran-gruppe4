# Video: Wie «Heute dran» entstanden ist

Jede und jeder baut mit dem eigenen Claude einen kurzen Video-Teil über den eigenen Bereich.
Am Schluss hängt Bartl alle Teile mit einem Befehl aneinander.

## Regeln für jeden Teil

- **Höchstens 2 Minuten, Ziel 1,5 Minuten.** Etwa 5 bis 7 Folien.
- **Gesprochen auf Deutsch**, Schritt für Schritt: Auftrag → wie gebaut → so sieht es aus → wie getestet → Pull Request.
- **Gleicher Look:** Vorlage in `video/vorlage/` benutzen (1920x1080, grün `#2f5d50`, gleiche Schrift).
- **Nur erfundene Daten** auf den Screenshots (unsere Testdaten). Keine echten Namen, Mails, Logins, Pfade mit Benutzernamen oder Browser-Tabs mit privaten Sachen.
- **Dateiname** in `video/teile/` mit Nummer, damit die Reihenfolge stimmt:

| Nr. | Wer | Datei |
| --- | --- | --- |
| 01 | Bartl | `01-bartl-fundament.mp4` |
| 02 | Luca | `02-luca-heute-ansicht.mp4` |
| 03 | Claudia | `03-claudia-reihe.mp4` |
| 04 | Andy | `04-andy-dream100.mp4` ✔ liegt schon da |
| 05 | Christian | `05-christian-schleuse.mp4` |

- Hochladen wie Code: eigener Branch, Pull Request an Bartl.

## So geht es (mit Claude)

1. Repo aktualisieren, eigenen Branch anlegen (z. B. `luca/video`).
2. Den Prompt unten in Claude Code im Repo-Ordner einfügen und deinen Namen und Bereich eintragen.
3. Video ansehen, bei Bedarf Text in `drehbuch.js` ändern und neu bauen.
4. Pull Request an Bartl.

Was installiert sein muss: Chrome, ffmpeg, Node. Die Stimme kommt kostenlos und offline vom Betriebssystem
(Windows: «Microsoft Stefan», macOS: «Anna»). Damit alle Teile gleich klingen, bitte unter Windows Stefan nehmen. Falls er fehlt: Windows-Einstellungen > Zeit und Sprache > Sprache > Deutsch > Sprachausgabe. Es wird nichts hochgeladen und nichts kostet Geld.

## Prompt für Claude

```text
Lies video/ANLEITUNG.md und CLAUDE.md. Baue meinen Video-Teil für «Heute dran».

Ich bin: <VORNAME>, mein Bereich: <BEREICH, z. B. Heute-Ansicht>.
Meine Dateien: <z. B. index.html, src/heute.js, style.css>.
Dateiname: video/teile/<NR>-<vorname>-<bereich>.mp4

So gehst du vor:
1. Schau dir meine Dateien, meine Commits und meinen Pull Request an und finde heraus,
   wie mein Teil Schritt für Schritt entstanden ist.
2. Schreib ein Drehbuch mit 5 bis 7 Folien in eine Kopie von video/vorlage/drehbuch.js
   (Ordner video/<vorname>/, die anderen Vorlagen-Dateien dorthin kopieren).
   Gesprochener Text auf Deutsch, du-Form an die Zuschauer, kurz und konkret.
   Gesamtlänge höchstens 1,5 Minuten, auf keinen Fall über 2 Minuten.
3. Mach echte Screenshots meines Teils mit headless Chrome, nur mit den Testdaten
   aus testdaten/kontakte.json (vorher mit testdatenVerschieben auf heute schieben).
4. Starte im Repo-Ordner «python -m http.server 8000» und baue das Video mit
   bash video/<vorname>/bauen.sh <NR>-<vorname>-<bereich>
   (BASIS=http://localhost:8000/video/<vorname> setzen).
5. Prüf das Ergebnis selbst: Länge, ein paar Einzelbilder ansehen, Ton durchgehend da.
6. Prüf, dass nichts Persönliches drin ist: keine echten Namen, Mails, Logins, Tokens,
   lokale Pfade mit Benutzernamen. Commits nur mit der anonymen GitHub-Adresse.
7. Zeig mir das Video und warte auf mein OK, bevor du einen Branch pushst und den
   Pull Request an Bartl machst. Nichts direkt auf main.
```

## Für Bartl: alles zusammenfügen

Sobald alle Teile in `video/teile/` liegen:

```
bash video/zusammenfuegen.sh
```

Ergebnis: `video/heute-dran-entstehung.mp4`. Das Skript bringt alle Teile auf dasselbe Format, auch wenn jemand anders gebaut hat.

**Achtung:** 5 Teile à 1,5 Minuten ergeben rund 7,5 Minuten. Die Abgabe-Demo darf höchstens 5 Minuten lang sein.
Dieses Video ist darum ein Zusatz («so ist es entstanden»), nicht die Demo, oder jeder Teil müsste auf 1 Minute.
