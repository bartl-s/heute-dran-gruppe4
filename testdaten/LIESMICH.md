# Testdaten: Anleitung für Luca und Claudia

40 erfundene Kontakte im Format aus `docs/datenmodell.md`. Damit testen wir alle und machen die Demo.

## Was drin ist

| Datei | Inhalt |
| --- | --- |
| `kontakte.json` | Komplettes Datenobjekt (`kontakte`, `reihe`, `einstellungen`), so wie es im `localStorage` liegt |
| `kontakte.csv` | Dieselben 40 Kontakte als CSV, nur zum Testen des Imports |
| `erzeugen.mjs` | Erzeugt beide Dateien neu: `node testdaten/erzeugen.mjs` (immer dasselbe Ergebnis) |

Stand am Referenzdatum **01.12.2026**:

| Status | Anzahl | Wofür gut |
| --- | --- | --- |
| `aktiv`, überfällig | 6 (1 bis 9 Tage) | Luca: rot und ganz oben |
| `aktiv`, heute fällig | 5 | Luca: normale Liste |
| `aktiv`, später fällig | 15 | taucht heute nicht auf (11 in der Wiedervorlage, 2 nach `antwort`, 2 nach `termin`) |
| `neu` | 8, alle Dream-100 | Dream-100-Vorschlag (höchstens 5) |
| `gewonnen` / `verloren` | je 2 | dürfen nirgends erscheinen |
| `pausiert` | 2 | bewusst geparkt |

Der Verlauf jedes Kontakts entsteht mit Claudias echten Funktionen `inReiheAufnehmen` und `schrittErledigt`
aus `src/reihe.js`. Darum passen `schritt`, `faellig` und `verlauf` immer zur `STANDARD_REIHE` (7 Schritte).
Ändert sich die Reihe, einfach `node testdaten/erzeugen.mjs` neu laufen lassen.
Kontakte ohne Dream-100-Stern sind nie `neu`: Sie kommen beim Speichern direkt in die Reihe.

Alles ist erfunden: Mails enden auf `.example` (reservierte Domain), Telefonnummern haben die ungültige Vorwahl `00`.

## Wichtig: Datum auf heute schieben

Alle Daten sind relativ zum 01.12.2026. Lädt man sie an einem anderen Tag unverändert, ist alles überfällig. Darum beim Laden verschieben:

```js
import { testdatenVerschieben } from './src/dream100.js';

const roh = await (await fetch('./testdaten/kontakte.json')).json();
const daten = testdatenVerschieben(roh, '2026-12-01'); // schiebt faellig, erstellt und verlauf auf heute
speichern(daten);
```

## Luca: Heute-Ansicht

1. Testdaten wie oben laden (z. B. hinter einem Knopf «Testdaten laden»).
2. Erwartung an jedem Tag nach dem Verschieben: 6 überfällige oben in Rot, darunter 5 heute fällige, dazu 5 Dream-100-Vorschläge.
3. Dream-100 einbauen:
   - Nur die Auswahl: `vorschlag(daten)` liefert `{ offen, erledigt, proTag }`. `offen` sind die Namen für heute.
   - Oder die ganze Ansicht: `dream100Ansicht(element)` rendert Vorschlag, Liste und Import in ein Element. Die Stile mit Präfix `d100-` stehen in `style.css`.
4. Kein Problem, wenn Dream-100-Kontakte auch bei dir als «erledigt» geklickt werden: `vorschlag()` merkt sich über den `verlauf`, wer heute schon dran war, darum rückt niemand nach.

## Claudia: Nachfass-Reihe

Gute Testfälle in den Daten:
- aktive Kontakte in Schritt 7 (Wiedervorlage, alle 28 Tage)
- je 2 Kontakte mit letztem Ergebnis `antwort` und `termin` (wieder bei Schritt 1, Datum in der Zukunft)
- `gewonnen` (letztes Ergebnis `gekauft`, mit Betrag 2.900 € und 1.200 €, Kauf 1 bis 2 Tage vor dem Ladetag) und `verloren` (letztes Ergebnis `absage`)

Dream-100 nutzt deine Funktionen: `ersterKontaktErledigt()` ruft `inReiheAufnehmen` und `schrittErledigt` auf.

## Ausprobieren

ES-Module laden in Chrome nicht per Doppelklick (`file://`). Darum einen lokalen Server im Repo-Ordner starten:

```
python -m http.server 8000
```

Dann `http://localhost:8000/` öffnen und «Testdaten laden» klicken.
Tests: `node tests/dream100.test.mjs` (alle: jede Datei in `tests/` mit `node` starten)

Fragen: Andy
