// Drehbuch Teil 3: Nachfass-Reihe (Claudia). Stimme: Microsoft Stefan, darum in der dritten Person.
// `sprechen` ist für die Stimme geschrieben: „Klaudia“ für Claudia (Stefan liest „Claudias“ sonst als „Clodias“),
// „Klohd Kohd“ für Claude Code, „Dream Hundert“ für Dream-100.
globalThis.FOLIEN = [
  {
    art: 'titel',
    titel: 'Nachfass-Reihe für „Heute dran“',
    unter: 'Wie Claudias Teil entstanden ist',
    fuss: 'Claudia · Gruppe 4 · SKAILE Building Challenge #5',
    sprechen: 'Teil drei: die Nachfass-Reihe. So ist Klaudias Teil von Heute dran entstanden.',
  },
  {
    marke: 'Schritt 1 · Auftrag',
    titel: 'Wer ist heute wieder dran?',
    punkte: [
      ['Nächster Schritt mit Datum', 'nach jedem Kontakt, automatisch'],
      ['Klare Regeln', 'was bei Antwort, Termin, Kauf oder Absage passiert'],
      ['Vorlage aus der Praxis', 'Claudias eigener Ablauf am Telefon'],
    ],
    sprechen: 'Klaudias Auftrag: Nach jedem Kontakt setzt das Tool den nächsten Schritt mit Datum, damit niemand im Kopf behalten muss, wer wann wieder dran ist. Die Vorlage war ihr eigener Ablauf am Telefon.',
  },
  {
    marke: 'Schritt 2 · Die Reihe',
    titel: 'Sieben Schritte, bis jemand antwortet',
    tabelle: [
      ['Schritt', 'Wann'],
      ['1  Anruf', 'am Tag des Eintragens'],
      ['2  Anruf', 'nächster Tag'],
      ['3  Anruf, andere Uhrzeit', 'nächster Tag'],
      ['4  WhatsApp', 'gleicher Tag'],
      ['5  Anruf', 'nächster Tag'],
      ['6  Sprachnachricht', 'gleicher Tag'],
      ['7  Wiedervorlage: Anruf', 'alle 4 Wochen'],
    ],
    sprechen: 'Die Reihe hat sieben Schritte: drei Anrufversuche, beim dritten zu einer anderen Uhrzeit, dann WhatsApp, Anruf und Sprachnachricht. Wer dann noch nicht erreicht ist, kommt alle vier Wochen wieder auf die Liste, bis die Person kauft oder absagt.',
  },
  {
    marke: 'Schritt 3 · Nach jedem Klick',
    titel: 'Ein Termin ist noch kein Abschluss',
    tabelle: [
      ['Knopf', 'Was dann passiert'],
      ['nicht erreicht', 'nächster Schritt mit Datum'],
      ['Gespräch offen', 'Datum wählen, dann wieder Anruf'],
      ['Termin', 'der Termin wird das nächste Datum'],
      ['gekauft', 'gewonnen, raus aus der Liste'],
      ['Absage', 'verloren, raus aus der Liste'],
    ],
    notiz: 'Mit Bartl abgestimmt: Feld Quelle, Ergebnis gekauft, Wiedervorlage',
    sprechen: 'Nach jedem Kontakt gibt es fünf Knöpfe. Klaudia war wichtig: Ein Termin ist noch kein Abschluss, gewonnen ist erst, wer gekauft hat. Diese Erweiterung am Datenmodell hat sie vorher mit Bartl abgestimmt.',
  },
  {
    marke: 'Schritt 4 · Gebaut und getestet',
    titel: 'Eine Stelle setzt das Datum',
    zahlen: [
      ['1', 'Funktion für alle: schrittErledigt'],
      ['10', 'Testfälle'],
      ['3', 'absichtlich falsche Regeln, alle erkannt'],
      ['26', 'Dream-100-Tests mit der neuen Reihe geprüft'],
    ],
    notiz: 'Gebaut mit Claude Code: Claudia legt die Regeln fest, Claude schreibt Code und Tests',
    sprechen: 'Gebaut hat Klaudia das mit Klohd Kohd: Sie hat die Regeln festgelegt, Klohd hat Code und Tests geschrieben. Das Datum setzt nur eine Funktion; die Heute-Ansicht und Dream Hundert sollen sie nutzen. Zehn Testfälle prüfen die Reihe, und drei absichtlich eingebaute Fehler haben die Tests alle gefunden.',
  },
  {
    marke: 'Schritt 5 · Abgabe',
    titel: 'Pull Request an Bartl',
    karte: ['Pull Request #3', 'Nachfass-Reihe: schrittErledigt, Standard-Reihe, Quelle und gekauft', 'claudia/reihe → main'],
    sprechen: 'Alles liegt jetzt als Pull Request bei Bartl. Danke fürs Zuschauen!',
  },
];
if (typeof module !== 'undefined') module.exports = globalThis.FOLIEN;
