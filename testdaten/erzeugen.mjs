// Erzeugt testdaten/kontakte.json und testdaten/kontakte.csv. Aufruf: node testdaten/erzeugen.mjs
// Alles erfunden: Mails auf der reservierten Domain .example, Telefonnummern mit ungültiger Vorwahl 00.
// Datumswerte sind relativ zu REFERENZ. Die App verschiebt sie beim Laden auf heute.
// Der Verlauf jedes Kontakts entsteht mit Claudias echten Funktionen aus src/reihe.js,
// darum passen schritt, faellig und verlauf immer zur STANDARD_REIHE.
import { writeFileSync } from 'node:fs';
import { STANDARD_REIHE, plusTage } from '../src/modell.js';
import { inReiheAufnehmen, schrittErledigt } from '../src/reihe.js';

export const REFERENZ = '2026-12-01';
const ZIEL = new URL('./', import.meta.url);
const START = '2026-01-01'; // Simulationsstart, wird danach verschoben

// Fester Seed: jeder Lauf liefert dieselben Daten
let seed = 20261201;
function zufall() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ganzzahl = (min, max) => min + Math.floor(zufall() * (max - min + 1));
const wahl = (liste) => liste[ganzzahl(0, liste.length - 1)];
const hex = (n) => Array.from({ length: n }, () => Math.floor(zufall() * 16).toString(16)).join('');
const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[ganzzahl(0, 3)]}${hex(3)}-${hex(12)}`;
const tag = (offset) => plusTage(REFERENZ, offset);
const tageZwischen = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const slug = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
  .replace(/&/g, 'und').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const VORNAMEN = ['Lena', 'Marco', 'Sabine', 'Jonas', 'Petra', 'Stefan', 'Nadine', 'Reto', 'Julia', 'Thomas',
  'Miriam', 'Daniel', 'Corinne', 'Lukas', 'Sandra', 'Fabian', 'Eva', 'Simon', 'Andrea', 'Patrick',
  'Claudia', 'Martin', 'Selina', 'Beat', 'Katrin', 'Michael', 'Leonie', 'Urs', 'Tanja', 'Florian',
  'Nicole', 'Adrian', 'Manuela', 'Kevin', 'Barbara', 'Dominik', 'Yvonne', 'Roman', 'Jasmin', 'Oliver'];
const NACHNAMEN = ['Brunner', 'Keller', 'Müller', 'Huber', 'Steiner', 'Baumann', 'Graf', 'Frei', 'Jäger', 'Moser',
  'Widmer', 'Lehmann', 'Schmid', 'Zimmermann', 'Fischer', 'Gerber', 'Sutter', 'Meier', 'Bühler', 'Roth',
  'Kunz', 'Hofer', 'Wyss', 'Marti', 'Egli', 'Studer', 'Kälin', 'Bucher', 'Lüthi', 'Ammann',
  'Wenger', 'Suter', 'Weber', 'Arnold', 'Peter', 'Vogel', 'Hess', 'Koch', 'Schneider', 'Bachmann'];
const FIRMEN = ['Alpenblick Treuhand AG', 'Nordlicht IT GmbH', 'Kessler Maschinenbau AG', 'Rheintal Logistik AG',
  'Funkelwerk Agentur GmbH', 'Seeblick Hotels AG', 'Stadtgrund Immobilien AG', 'Brunnhof Gastro GmbH',
  'Fernweh Reisen AG', 'Kraftfeld Energie AG', 'Pixelpost Medien GmbH', 'Grünzeit Gartenbau GmbH',
  'Medicura Praxisgruppe AG', 'Bauwerk Ost AG', 'Zahlenwerk Treuhand GmbH', 'Cloudwiese Software AG',
  'Präzisa Feinmechanik AG', 'Transalpin Spedition AG', 'Wortschatz Kommunikation GmbH', 'Bergquelle Getränke AG',
  'Wohnwert Verwaltung AG', 'Ofenfrisch Bäckerei GmbH', 'Lernpfad Akademie GmbH', 'Sonnenhang Solar AG',
  'Datenhafen Systems AG', 'Velomotion GmbH', 'Stoffwechsel Textil AG', 'Lichtpunkt Elektro AG',
  'Feinschliff Druck GmbH', 'Klarsicht Beratung AG', 'Weitblick Consulting GmbH', 'Talwind Fitness AG',
  'Zeitlos Möbel AG', 'Hafenkran Industrie AG', 'Sternstunde Events GmbH', 'Quellwasser Labor AG',
  'Brückenbau Partner AG', 'Mosaik Personal AG', 'Wanderlust Outdoor GmbH', 'Fundament Versicherung AG'];
const POSITIONEN = ['Geschäftsführer/in', 'Leitung Einkauf', 'Marketingleitung', 'Inhaber/in',
  'Leitung Vertrieb', 'CFO', 'Office Management', 'Leitung Personal', 'Projektleitung', 'COO'];
const QUELLEN = ['Website-Anfrage', 'Empfehlung', 'Messe', 'LinkedIn', 'Kaltakquise'];

// Gezielte Verteilung (Index -> Stand). Indizes 0 bis 19 sind Dream-100.
const NEU = new Set([0, 3, 6, 8, 10, 11, 14, 19]);         // Dream-100, noch nie angeschrieben
const GEWONNEN = { 18: 2900, 33: 1200 };                    // letztes Ergebnis «gekauft», erfundener Betrag in Euro
const VERLOREN = new Set([5, 30]);                          // letztes Ergebnis «absage»
const PAUSIERT = new Set([17, 38]);                         // bewusst geparkt
const UEBERFAELLIG = { 1: -1, 4: -3, 12: -6, 22: -2, 27: -4, 35: -9 };
const HEUTE = new Set([2, 9, 21, 28, 36]);
const ANTWORT = new Set([24, 25]);                          // erreicht, meldet sich später
const TERMIN = new Set([13, 31]);                           // Termin vereinbart
// alle übrigen: später fällig, in der Wiedervorlage (letzter Schritt, alle 28 Tage)

const abstand = (s) => STANDARD_REIHE[s].tageBisNaechster;
// Schritte, bei denen der Abstand zum Vorgänger mindestens 1 Tag ist (sonst wäre der letzte Kontakt «heute»)
const SCHRITTE_MIT_PAUSE = [1, 2, 4, 6].filter((s) => s < STANDARD_REIHE.length && abstand(s - 1) > 0);

// Lässt einen Kontakt durch die Reihe laufen: «anzahl» mal nicht erreicht, danach optional ein Ergebnis.
function durchlaufen(k, anzahl, ende) {
  const daten = { kontakte: [k], reihe: STANDARD_REIHE };
  inReiheAufnehmen(k, START);
  for (let i = 0; i < anzahl; i++) schrittErledigt(daten, k.id, 'gesendet', { datum: k.faellig });
  if (ende) schrittErledigt(daten, k.id, ende.ergebnis, { datum: k.faellig, naechstesDatum: ende.naechstesDatum ? plusTage(k.faellig, ende.naechstesDatum) : '', betrag: ende.betrag ?? null });
}

// Verschiebt alle Daten eines Kontakts um `tage`
function schieben(k, tage) {
  k.erstellt = plusTage(k.erstellt, tage);
  if (k.faellig) k.faellig = plusTage(k.faellig, tage);
  k.verlauf.forEach((v) => { v.datum = plusTage(v.datum, tage); });
}

const kontakte = VORNAMEN.map((vorname, i) => {
  const firma = FIRMEN[i];
  const k = {
    id: uuid(), name: `${vorname} ${NACHNAMEN[i]}`, firma, position: wahl(POSITIONEN),
    email: `${slug(vorname)}.${slug(NACHNAMEN[i])}@${slug(firma)}.example`,
    telefon: `+41 00 555 ${String(10 + i)} ${ganzzahl(10, 99)}`,
    linkedin: '', quelle: wahl(QUELLEN), status: 'neu', schritt: 0, faellig: '', dream100: i < 20, notiz: '',
    erstellt: START, verlauf: [],
  };

  if (NEU.has(i)) { k.erstellt = tag(-ganzzahl(1, 60)); return k; }

  if (i in GEWONNEN) {
    // Kauf 1 bis 2 Tage vor dem Ladetag, damit er in der Umsatz-Anzeige im laufenden Monat zählt
    durchlaufen(k, ganzzahl(1, 4), { ergebnis: 'gekauft', betrag: GEWONNEN[i] });
    schieben(k, tageZwischen(k.verlauf.at(-1).datum, tag(-ganzzahl(1, 2))));
  } else if (VERLOREN.has(i)) {
    durchlaufen(k, ganzzahl(1, 4), { ergebnis: 'absage' });
    schieben(k, tageZwischen(k.verlauf.at(-1).datum, tag(-ganzzahl(1, 10))));
  } else if (PAUSIERT.has(i)) {
    durchlaufen(k, ganzzahl(2, 5));
    schieben(k, tageZwischen(k.verlauf.at(-1).datum, tag(-ganzzahl(3, 15))));
    Object.assign(k, { status: 'pausiert', faellig: '', notiz: 'Bewusst geparkt, meldet sich nach dem Umbau.' });
  } else if (ANTWORT.has(i) || TERMIN.has(i)) {
    const ergebnis = ANTWORT.has(i) ? 'antwort' : 'termin';
    durchlaufen(k, ganzzahl(0, 3), { ergebnis, naechstesDatum: ganzzahl(5, 20) });
    schieben(k, tageZwischen(k.verlauf.at(-1).datum, tag(-ganzzahl(1, 4))));
    if (k.faellig <= REFERENZ) schieben(k, tageZwischen(k.faellig, tag(1))); // muss in der Zukunft liegen
    k.notiz = ergebnis === 'antwort' ? 'Erreicht, will nach Budgetrunde nochmals reden.' : 'Termin für Erstgespräch vereinbart.';
  } else if (i in UEBERFAELLIG || HEUTE.has(i)) {
    const f = i in UEBERFAELLIG ? UEBERFAELLIG[i] : 0;
    durchlaufen(k, HEUTE.has(i) ? wahl(SCHRITTE_MIT_PAUSE) : ganzzahl(1, STANDARD_REIHE.length - 1));
    schieben(k, tageZwischen(k.faellig, tag(f)));
  } else {
    // Wiedervorlage: Reihe einmal ganz durch, nächster Anruf in 1 bis 27 Tagen
    durchlaufen(k, STANDARD_REIHE.length - 1);
    schieben(k, tageZwischen(k.faellig, tag(ganzzahl(1, abstand(STANDARD_REIHE.length - 2) - 1))));
  }
  k.erstellt = k.verlauf.length ? plusTage(k.verlauf[0].datum, -ganzzahl(0, 5)) : k.erstellt;
  return k;
});

// Selbstkontrolle: nichts im Verlauf liegt in der Zukunft, kein Dream-100-Kontakt startet am Referenztag
for (const k of kontakte) {
  if (k.verlauf.some((v) => v.datum > REFERENZ)) throw new Error(`${k.name}: Verlauf in der Zukunft`);
  if (k.dream100 && k.verlauf.length && k.verlauf[0].datum === REFERENZ) throw new Error(`${k.name}: belegt einen Dream-100-Platz`);
}

const daten = { kontakte, reihe: STANDARD_REIHE, einstellungen: { dream100ProTag: 5 } };
writeFileSync(new URL('kontakte.json', ZIEL), JSON.stringify(daten, null, 2) + '\n');

// CSV zum Testen des Imports (nur Felder, die ein Import mitbringt)
const SPALTEN = ['name', 'firma', 'position', 'email', 'telefon', 'quelle', 'dream100'];
const feld = (w) => (/[;"\n]/.test(String(w)) ? '"' + String(w).replace(/"/g, '""') + '"' : String(w));
const csv = '﻿' + [SPALTEN.join(';'), ...kontakte.map((k) => SPALTEN.map((s) => feld(s === 'dream100' ? (k.dream100 ? 'ja' : '') : k[s] || '')).join(';'))].join('\r\n') + '\r\n';
writeFileSync(new URL('kontakte.csv', ZIEL), csv);

const zaehle = (fn) => kontakte.filter(fn).length;
console.log(`${kontakte.length} Kontakte, Referenzdatum ${REFERENZ}`);
console.log(`  Dream-100: ${zaehle((k) => k.dream100)}, davon neu: ${zaehle((k) => k.dream100 && k.status === 'neu')}`);
console.log(`  Status: ${JSON.stringify(kontakte.reduce((a, k) => ((a[k.status] = (a[k.status] || 0) + 1), a), {}))}`);
console.log(`  aktiv überfällig: ${zaehle((k) => k.status === 'aktiv' && k.faellig < REFERENZ)}, heute fällig: ${zaehle((k) => k.status === 'aktiv' && k.faellig === REFERENZ)}`);
