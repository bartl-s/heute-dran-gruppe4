// Drehbuch: Lucas Video-Teil (02, Heute-Ansicht). Höchstens 1,5 Minuten.
// Screenshots: aufnahme.html?szene=… und handy.html, nur mit Andys erfundenen Testdaten.
// Aussprache: «Dream Hundert», «Ka I» statt «KI».
globalThis.FOLIEN = [
  {
    art: 'titel',
    titel: 'Die Heute-Ansicht',
    unter: 'Der Startbildschirm von «Heute dran»',
    fuss: 'Luca · Gruppe 4 · SKAILE Building Challenge #5',
    sprechen: 'Hallo, ich bin Luca. Ich habe die Heute-Ansicht gebaut, also den Startbildschirm von Heute dran.',
  },
  {
    marke: 'Schritt 1 · Auftrag',
    titel: 'Was ich bauen sollte',
    punkte: [
      ['Ein Blick am Morgen', 'Wer heute dran ist, Überfälliges rot ganz oben'],
      ['Ein Klick pro Kontakt', 'Ergebnis eintragen, das Tool plant den nächsten Schritt'],
      ['Alles zusammenführen', 'Reihe von Claudia, Dream-100 von Andy, Datenschleuse von Christian'],
    ],
    sprechen: 'Mein Auftrag: Wer die App morgens öffnet, sieht sofort, bei wem er heute nachfassen muss. Überfälliges steht rot ganz oben. Und die Heute-Ansicht führt die Teile der anderen an einer Stelle zusammen.',
  },
  {
    marke: 'Schritt 2 · So sieht es aus',
    titel: 'Wer heute dran ist',
    bild: 'bilder/heute.png', bildHoehe: 720,
    sprechen: 'Oben steht, wie viele Kontakte heute dran sind und wie viele schon erledigt sind. Darunter eine Karte pro Kontakt: Firma, welcher Schritt der Reihe ansteht, und Telefon und Mail zum direkten Anklicken.',
  },
  {
    marke: 'Schritt 3 · Ein Klick',
    titel: 'Ergebnis eintragen',
    bild: 'bilder/erreicht.png', bildHoehe: 720,
    sprechen: 'Niemanden erreicht? Ein Klick auf Erledigt, und Claudias Nachfass-Reihe setzt den nächsten Schritt mit Datum. Wenn jemand rangeht, wähle ich: später nachfassen, Termin, gekauft oder Absage. Und jeder Klick lässt sich rückgängig machen.',
  },
  {
    marke: 'Schritt 4 · Text mit KI',
    titel: 'Entwurf über die Datenschleuse',
    bild: 'bilder/ki.png', bildHoehe: 720,
    sprechen: 'Mit Text mit Ka I öffnet sich Christians Datenschleuse. Die Ka I sieht nur Platzhalter. Die echten Namen setzt die App erst auf meinem Gerät wieder ein, und senden muss ich selbst.',
  },
  {
    marke: 'Schritt 5 · Getestet',
    titel: 'Mit Andys Testdaten durchgeklickt',
    bilder: [['bilder/fertig.png', 'Alles erledigt: 16 von 16', 671], ['bilder/handy.png', 'Auch auf dem Handy', 820]],
    sprechen: 'Getestet habe ich mit Andys vierzig erfundenen Testkontakten, zusammen mit den Teilen aller anderen. Zwölf automatische Tests prüfen Logik und Sicherheit. Eingeschleuster Code aus Importdateien wird nicht ausgeführt, und die Ansicht passt auch aufs Handy.',
  },
  {
    marke: 'Schritt 6 · Abgabe',
    titel: 'Pull Request an Bartl',
    karte: ['Pull Request', 'Heute-Ansicht: der Startbildschirm', 'luca/heute-ansicht → main'],
    notiz: 'Damit steht der Kern: Heute-Ansicht, Nachfass-Reihe, Testdaten',
    sprechen: 'Alles liegt als Pull Request bei Bartl. Damit steht der Kern von Heute dran. Danke fürs Zuschauen!',
  },
];
if (typeof module !== 'undefined') module.exports = globalThis.FOLIEN;
