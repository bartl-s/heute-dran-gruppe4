# CLAUDE.md: Heute dran

Team „Gruppe 4“, SKAILE Building Challenge #5. Abgabe So 13.12.2026 bis 20:00
(Demo höchstens 5 Minuten plus Repo-Link als Kommentar unter dem Abgabe-Post in Skool).

## Was wir bauen

„Heute dran“ ist ein Follow-up-Tool für Selbständige und kleine Vertriebsteams. Es zeigt
jeden Morgen, bei wem man heute nachfassen muss. Jeder Kontakt läuft durch eine feste
Nachfass-Reihe, nach jedem erledigten Schritt setzt das Tool den nächsten mit Datum.
Dazu kommt eine Dream-100-Liste, aus der das Tool höchstens 5 Namen pro Tag vorschlägt.

## Harte Regeln

1. **Lokale Browser-App ohne eigenen Server.** Start siehe README (Doppelklick geht nicht, Chrome
   blockiert ES-Module bei `file://`). Kein Backend,
   keine Datenbank im Netz, kein Build-Schritt, keine npm-Pakete. Plain HTML, CSS und
   JavaScript (ES-Module). Daten liegen im `localStorage` des Browsers.
2. **Nur erfundene Kontakte im Repo.** Echte Namen, Mails oder Nummern nie committen.
   Eigene echte Daten gehören in `privat/` (steht in `.gitignore`).
3. **Kein API-Key in der App.** Die KI bekommt nur geschwärzten Text über die Datenschleuse
   (siehe `docs/datenmodell.md`). In Version 1 läuft das über die Zwischenablage:
   geschwärzten Prompt kopieren, Antwort zurück einfügen.
4. **Nichts geht ohne Klick raus.** Das Tool schreibt Entwürfe, gesendet wird nur durch einen
   Menschen.
5. **Datenmodell ist fix.** Felder stehen in `docs/datenmodell.md` und `src/modell.js`.
   Wer ein Feld braucht, fragt in der Gruppe, statt es still dazuzubauen.
6. **Einfach vor clever.** Die kleinste Lösung, die funktioniert. Keine Frameworks.
7. **Sprache:** Oberfläche und Doku auf Deutsch, Code-Namen gerne Deutsch (`kontakt`, `faellig`).

## Wer baut was (jeder arbeitet in seinen Dateien)

| Wer | Bereich | Dateien |
| --- | --- | --- |
| Bartl | Datenmodell, Speicher, Abnahme | `src/modell.js`, `docs/datenmodell.md`, `CLAUDE.md` |
| Luca | Heute-Ansicht (Startbildschirm) | `index.html`, `src/heute.js`, `style.css` |
| Claudia | Nachfass-Reihe, Testlauf, Demo | `src/reihe.js` |
| Christian | Datenschleuse, README Recht | `src/schleuse.js`, README-Abschnitt „Datenschutz“ |
| Andreas | Dream-100, CSV-Import, Testdaten | `src/dream100.js`, `src/import.js`, `testdaten/kontakte.json` |

## Arbeitsweise

- Eigener Branch je Person (`luca/heute-ansicht`, `claudia/reihe` …), dann Pull Request.
  Bartl schaut drüber und merged. Nie direkt auf `main` pushen.
- Vor jedem PR: App lokal starten (siehe README), mit `testdaten/kontakte.json` durchklicken,
  Konsole ohne Fehler.
- Kleine PRs, lieber zwei am Tag als einer am Ende.

## Zeitplan

- Di 01.12.: Repo, CLAUDE.md, Datenmodell stehen
- Mi 02.12.: Call, jeder zeigt den ersten Stand
- So 06.12.: Kern läuft (Heute-Ansicht, Nachfass-Reihe, Testdaten)
- Fr 11.12.: Datenschleuse, Dream-100, README, Testlauf
- So 13.12. 20:00: Demo und Repo-Link in Skool
