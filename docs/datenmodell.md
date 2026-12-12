# Datenmodell

Alles liegt als ein JSON-Objekt im `localStorage` unter dem Schlüssel `heute-dran:v1`.
Lesen und Schreiben nur über `laden()` und `speichern()` aus `src/modell.js`.

```json
{
  "kontakte": [ ... ],
  "reihe": [ ... ],
  "einstellungen": { "dream100ProTag": 5, "standardWert": 0 }
}
```

## Kontakt

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `id` | Text | eindeutig, `crypto.randomUUID()` |
| `name` | Text | Vor- und Nachname |
| `firma` | Text | |
| `position` | Text | z.B. „Geschäftsführer“ |
| `email` | Text | optional |
| `telefon` | Text | optional |
| `linkedin` | Text | Profil-URL, optional |
| `quelle` | Text | woher der Kontakt kommt, frei wählbar, optional (z.B. „Masterclass“, „ReflexCheck Fachkraft“, „ReflexCheck Eltern“, „Termin gebucht“) |
| `status` | Text | `neu`, `aktiv`, `pausiert`, `gewonnen`, `verloren` |
| `schritt` | Zahl | Index in der Nachfass-Reihe, startet bei 0 |
| `faellig` | Datum | `JJJJ-MM-TT`, wann der nächste Schritt dran ist, leer bei `neu` |
| `dream100` | ja/nein | steht auf der Dream-100-Liste |
| `notiz` | Text | frei |
| `erstellt` | Datum | `JJJJ-MM-TT` |
| `verlauf` | Liste | erledigte Schritte, siehe unten |
| `wert` | Zahl | erwarteter Betrag in Euro, optional; fehlt er, gilt `einstellungen.standardWert` |
| `umsatz` | Zahl | tatsächlicher Betrag beim Kauf, nur bei `gewonnen` und nur, wenn ein Betrag eingegeben wurde |

Eintrag im `verlauf`: `{ "datum": "2026-12-03", "schritt": 0, "ergebnis": "gesendet", "notiz": "" }`
Bei `gekauft` mit Betrag kommt `betrag` dazu: `{ ..., "ergebnis": "gekauft", "notiz": "", "betrag": 1500 }`
Ergebnis ist eines von:

| Ergebnis | Bedeutung |
| --- | --- |
| `gesendet` | Schritt erledigt, aber niemanden erreicht oder keine Antwort (nicht erreicht, Nachricht raus) |
| `antwort` | erreicht, aber noch offen (z.B. „meld dich im Januar“), nächstes Datum wählt der Mensch |
| `termin` | Termin vereinbart, nächstes Datum ist der Termin |
| `gekauft` | gekauft, der Kontakt ist gewonnen |
| `absage` | Absage, der Kontakt ist verloren |

## Status-Ablauf

- `neu`: noch nie angeschrieben. Dream-100-Kontakte starten hier.
- `aktiv`: läuft durch die Reihe, hat ein `faellig`-Datum.
- `pausiert`: bewusst geparkt, oder die Reihe endet, weil der letzte Schritt Abstand 0 hat.
- `gewonnen` (nach `gekauft`) / `verloren` (nach `absage`): fertig, erscheint nicht mehr in „Heute“.

## Nachfass-Reihe

Liste von Schritten, `tageBisNaechster` 0 heißt „am selben Tag“:

```json
{ "name": "Anruf", "tageBisNaechster": 1 }
```

Die Standard-Reihe steht als `STANDARD_REIHE` in `src/modell.js`: drei Anrufversuche, WhatsApp,
Anruf, Sprachnachricht, dann Wiedervorlage. Das Datum setzt nur `schrittErledigt()` aus `src/reihe.js`,
damit es niemand doppelt setzt. Neue Kontakte kommen mit `inReiheAufnehmen()` in die Reihe
(Schritt 0, heute fällig).

Nach „erledigt“ bei Schritt n, je nach Ergebnis:

- `gesendet`: `schritt = n + 1`, `faellig = datum + tageBisNaechster` von Schritt n.
- Ist n der letzte Schritt: **Wiedervorlage**, `schritt` bleibt, `faellig = datum + tageBisNaechster`
  des letzten Schritts (Standard 28 Tage), immer wieder, bis gekauft oder abgesagt.
  Hat der letzte Schritt Abstand 0, endet die Reihe mit `status = pausiert`.
- `antwort` oder `termin`: `faellig` = das vom Menschen gewählte Datum, `schritt = 0`
  (beim nächsten Mal wird wieder angerufen; wer dann nicht erreicht wird, läuft die Reihe neu).
- `gekauft`: `status = gewonnen`, `faellig` leer.
- `absage`: `status = verloren`, `faellig` leer.

Jedes Ergebnis landet als Eintrag im `verlauf`. Später geplant (nach dem Kern): eine Reihe je Quelle,
Telefontage, Einrichtungsseite.

## Wer heute dran ist

1. Alle Kontakte mit `status = aktiv` und `faellig <= heute`, Überfälliges zuerst.
2. Dazu höchstens `dream100ProTag` Kontakte mit `dream100 = true` und `status = neu`.

## Umsatz

`src/umsatz.js` rechnet zwei Zahlen für die Heute-Ansicht:

- **Abgeschlossen im Monat:** Summe aller `betrag` aus `verlauf`-Einträgen mit `ergebnis = gekauft`
  im laufenden Monat. Käufe ohne Betrag werden mitgezählt und als „ohne Betrag“ ausgewiesen.
- **Offen in der Nachfass-Reihe:** Summe der erwarteten Beträge aller Kontakte mit `status = aktiv`.
  Erwarteter Betrag = `wert` des Kontakts, sonst `einstellungen.standardWert` (fehlt er: 0).

`standardWert` stellt man einmal in der Heute-Ansicht ein. `wert` kommt beim Anlegen dazu
(Formular „Von Hand“, CSV-Spalte „Wert“ oder „Erwarteter Betrag“, Lead-Datei). Den Betrag beim Kauf
schreibt nur `schrittErledigt()` aus `src/reihe.js` (Option `betrag`), in `verlauf` und `umsatz`.

## Datenschleuse

Vor jedem KI-Entwurf ersetzt `schleuse.js` alle personenbezogenen Felder durch Platzhalter
(`{{NAME}}`, `{{FIRMA}}`, `{{POSITION}}`, `{{EMAIL}}`, `{{TELEFON}}`). Die KI sieht nur
Platzhalter. Nach dem Einfügen der Antwort setzt die App die echten Werte lokal wieder ein,
dann klickt ein Mensch auf „Freigeben“.
