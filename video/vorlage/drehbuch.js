// Drehbuch für deinen Video-Teil (höchstens 1,5 Minuten, etwa 5 bis 7 Folien).
// Eine Folie pro Eintrag. `sprechen` ist der Text für die Stimme.
// Aussprache-Tipps: «Dream Hundert» statt «Dream-100», «C S V» statt «CSV», «Git-Hab» statt «GitHub».
//
// Folienarten (frei kombinierbar):
//   art: 'titel'                   grüne Titelfolie mit titel, unter, fuss
//   punkte: [[fett, leise], ...]   nummerierte Punkte
//   spalten: [[titel, [..]], ..]   zwei Spalten mit Listen
//   zahlen: [[zahl, text], ...]    grosse Kennzahlen (bis 5)
//   tabelle: [[kopf, kopf], [a, b], ...]
//   karte: [klein, gross, code]    hervorgehobene Karte (z. B. Pull Request)
//   bild: 'bilder/x.png', bildHoehe: 720         ein Screenshot
//   bilder: [['bilder/a.png', 'Text', 560], ...] zwei Screenshots nebeneinander
//   notiz: 'Text'                  grüner Kasten unten
globalThis.FOLIEN = [
  {
    art: 'titel',
    titel: 'DEIN BEREICH für «Heute dran»',
    unter: 'Wie mein Teil entstanden ist',
    fuss: 'DEIN VORNAME · Gruppe 4 · SKAILE Building Challenge #5',
    sprechen: 'Hallo, ich bin DEIN VORNAME. So ist mein Teil von Heute dran entstanden.',
  },
  {
    marke: 'Schritt 1 · Auftrag',
    titel: 'Was ich bauen sollte',
    punkte: [
      ['Punkt eins', 'kurze Erklärung'],
      ['Punkt zwei', 'kurze Erklärung'],
    ],
    sprechen: 'Mein Auftrag war ...',
  },
  {
    marke: 'Schritt 2 · So sieht es aus',
    titel: 'Titel zum Screenshot',
    bild: 'bilder/mein-screenshot.png', bildHoehe: 720,
    sprechen: 'Hier sieht man ...',
  },
  {
    marke: 'Schritt 3 · Abgabe',
    titel: 'Pull Request an Bartl',
    karte: ['Pull Request #?', 'Titel deines PR', 'dein-name/branch → main'],
    sprechen: 'Alles liegt jetzt als Pull Request bei Bartl. Danke fürs Zuschauen.',
  },
];
if (typeof module !== 'undefined') module.exports = globalThis.FOLIEN;
