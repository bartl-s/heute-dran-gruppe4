# Heute dran

Das Follow-up-Tool, das dir jeden Morgen sagt, bei wem du heute nachfassen musst.
Team „Gruppe 4“, SKAILE Building Challenge #5.

## Starten

Im Projektordner `python3 -m http.server 8000` ausführen (Windows: `python -m http.server 8000`) und
http://localhost:8000 öffnen. Das liefert nur die Dateien an deinen eigenen Browser, deine Daten bleiben
auf deinem Gerät. Ein Doppelklick auf die HTML-Datei reicht nicht, Chrome blockiert dann die Skripte.

## Was es kann

- **Heute-Ansicht:** wer heute dran ist, Überfälliges zuerst
- **Nachfass-Reihe:** nach jedem erledigten Schritt steht der nächste mit Datum da
- **Dream-100:** höchstens 5 Wunschkunden pro Tag, damit man dranbleibt
- **Datenschleuse:** die KI schreibt Entwürfe, sieht aber nie echte Namen oder Kontaktdaten

## Datenschutz

**Kurz:** Deine Kontakte verlassen nie deinen Rechner. Die KI hilft beim Formulieren,
erfährt aber nicht, wem du schreibst. Und nichts geht raus, bevor du es freigibst.

### Was mit den Daten passiert

| Wo | Was liegt dort |
| --- | --- |
| Dein Browser (`localStorage`) | alle Kontakte, Notizen und der Verlauf |
| Unser Team, ein Server, eine Cloud | nichts, es gibt keinen Server |
| Die KI | nur ein Auftrag mit Platzhaltern wie `{{NAME}}` oder `{{FIRMA}}` |

So arbeitet die **Datenschleuse** (`src/schleuse.js`):

1. **Schwärzen:** Bevor ein Auftrag an die KI entsteht, ersetzt das Tool Name, Vorname,
   Firma, Position, Mail, Telefon und LinkedIn-Profil durch Platzhalter. Auch Formen wie
   „Lenas“ und Kurznamen der Firma („Alpenblick“ statt „Alpenblick Treuhand AG“) werden
   erkannt. Fremde Mailadressen, Links und Telefonnummern in der Notiz werden ebenfalls geschwärzt.
   Gesprächsnotizen aus dem Verlauf gibt die Schleuse gar nicht an die KI weiter, nur Datum,
   Schritt und Ergebnis. Fehlen Firma oder Position (z. B. bei Eltern), lässt der Auftrag sie weg.
2. **Prüfen:** Findet das Tool im Auftrag noch echte Daten, lässt es ihn nicht kopieren.
3. **Wieder einsetzen:** Du fügst die Antwort der KI ein. Erst jetzt, lokal auf deinem Gerät,
   setzt das Tool die echten Daten wieder ein.
4. **Freigeben:** Du liest den fertigen Text und klickst „Freigeben“. Versenden tust du selbst.

### Warum das zur DSGVO passt

- **Datenminimierung und Datenschutz durch Technik** (Art. 5 Abs. 1 lit. c, Art. 25 DSGVO):
  Die KI bekommt nur, was sie zum Formulieren braucht, und keine Angaben zur Person.
- **Keine Weitergabe an Dritte:** Da nur Platzhalter zur KI gehen, werden die Kontaktdaten
  nicht an den KI-Anbieter übermittelt. Ein Server, der Daten sammeln könnte, existiert nicht.
- **Du bleibst verantwortlich:** Ob du einen Kontakt überhaupt anschreiben darfst, entscheidest
  du (meist berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Für Werbung per Mail,
  WhatsApp oder Telefon gelten zusätzlich nationale Regeln, in Deutschland etwa § 7 UWG.

**Grenzen, ehrlich gesagt:** Die Schleuse erkennt nur die Felder des Kontakts sowie Mails,
Links und Nummern. Schreibst du in die Notiz „die Inhaberin der Bäckerei am Marktplatz“,
erkennt sie das nicht. Umgekehrt schwärzt sie lieber ein Wort zu viel: Bei „Bäckerei Weber GmbH“
wird auch das Wort „Bäckerei“ zum Platzhalter. Deshalb gilt: Notizen knapp und ohne Hinweise
auf die Person halten und den Auftrag vor dem Kopieren kurz lesen.

### Was der EU AI Act dazu sagt

- **Kein Hochrisiko-System:** Nachfass-Texte für den Vertrieb gehören nicht zu den
  Hochrisiko-Bereichen des AI Act (Anhang III). Strenge Pflichten wie Konformitätsbewertung
  entfallen.
- **Die KI steckt nicht im Tool:** „Heute dran“ selbst trifft keine KI-Entscheidungen. Du nutzt
  deine eigene KI über die Zwischenablage, das Tool bereitet nur den Auftrag vor.
- **Der Mensch entscheidet:** Kein Text geht ohne Freigabe raus. Das entspricht dem Gedanken
  der menschlichen Aufsicht im AI Act, auch wo sie nicht vorgeschrieben ist.
- **KI-Kompetenz** (Art. 4 AI Act): Wer KI beruflich einsetzt, soll wissen, was sie kann und was
  nicht. Die Schleuse zeigt genau das: was die KI sieht und was nicht.

*Hinweis: Dieser Abschnitt erklärt die Idee des Tools und ist keine Rechtsberatung für den
Einzelfall.*

## Team

Bartl, Claudia, Luca, Christian, Andreas
