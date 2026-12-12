// Selbsttest Umsatz-Anzeige: node tests/umsatz.test.mjs
// Alle Kontakte und Beträge sind erfunden.
import assert from 'node:assert/strict';
globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const { STANDARD_REIHE } = await import('../src/modell.js');
const u = await import('../src/umsatz.js');
const { schrittErledigt } = await import('../src/reihe.js');
const { neuerKontakt, pruefen, csvLesen } = await import('../src/import.js');
const { ergebnisEintragen, rueckmeldung } = await import('../src/heute.js');

const TAG = '2026-12-09';
const kontakt = (id, extra = {}) => ({
  id, name: 'Testkontakt ' + id, firma: 'Test GmbH', position: '', email: '', telefon: '', linkedin: '',
  quelle: '', status: 'aktiv', schritt: 0, faellig: TAG, dream100: false, notiz: '', erstellt: '2026-12-01',
  verlauf: [], ...extra,
});
const daten = (kontakte, standardWert) => ({
  kontakte, reihe: STANDARD_REIHE, einstellungen: { dream100ProTag: 5, ...(standardWert === undefined ? {} : { standardWert }) },
});
let n = 0;
const test = (name, f) => { try { f(); n++; } catch (e) { console.error('FEHLER in: ' + name); throw e; } };

test('Beträge lesen, wie man sie tippt', () => {
  assert.equal(u.betragLesen('1500'), 1500);
  assert.equal(u.betragLesen('1.500'), 1500);
  assert.equal(u.betragLesen('12.000'), 12000);
  assert.equal(u.betragLesen('1.500,50'), 1500.5);
  assert.equal(u.betragLesen('99,9'), 99.9);
  assert.equal(u.betragLesen(' 2 400 € '), 2400);
  assert.equal(u.betragLesen('750 EUR'), 750);
  assert.equal(u.betragLesen('19.99'), 19.99);
  assert.equal(u.betragLesen(0), 0);
  assert.equal(u.betragLesen(''), null);
  assert.equal(u.betragLesen(undefined), null);
});

test('Unsinn ist kein Betrag', () => {
  for (const x of ['abc', '-5', '1,2,3', '1.5.0', '12a', '1,234', NaN, -1, Infinity]) {
    assert.ok(Number.isNaN(u.betragLesen(x)), String(x));
  }
});

test('Euro-Anzeige auf Deutsch', () => {
  assert.equal(u.euro(1500), '1.500 €');
  assert.equal(u.euro(99.5), '99,50 €');
  assert.equal(u.euro(0), '0 €');
});

test('Vorbelegte Eingabefelder lassen sich wieder lesen', () => {
  assert.equal(u.zahlText(0), '');
  for (const x of [1, 99.5, 1200, 1234.56, 12000, 1000000]) assert.equal(u.betragLesen(u.zahlText(x)), x, String(x));
  assert.equal(u.zahlText(1200), '1.200');
});

test('Erwarteter Betrag: eigener Wert vor Standardwert', () => {
  const d = daten([], 1500);
  assert.equal(u.erwarteterWert(d, kontakt('a')), 1500);
  assert.equal(u.erwarteterWert(d, kontakt('b', { wert: 3000 })), 3000);
  assert.equal(u.erwarteterWert(daten([]), kontakt('c')), 0);
});

test('Standardwert setzen, ändern und löschen', () => {
  const d = daten([]);
  assert.equal(u.standardWertSetzen(d, '1.200'), true);
  assert.equal(d.einstellungen.standardWert, 1200);
  assert.equal(d.einstellungen.dream100ProTag, 5, 'andere Einstellungen bleiben');
  assert.equal(u.standardWertSetzen(d, 'viel'), false);
  assert.equal(d.einstellungen.standardWert, 1200, 'bei Unsinn bleibt der alte Wert');
  assert.equal(u.standardWertSetzen(d, ''), true);
  assert.equal(u.standardWert(d), 0);
});

test('Offen in der Reihe: nur aktive Kontakte, mit eigenem oder Standardwert', () => {
  const d = daten([
    kontakt('a'), kontakt('b', { wert: 2500 }),
    kontakt('c', { status: 'neu', faellig: '' }), // Dream-100, noch nicht in der Reihe
    kontakt('d', { status: 'pausiert', faellig: '' }),
    kontakt('e', { status: 'gewonnen', faellig: '' }),
    kontakt('f', { status: 'verloren', faellig: '' }),
  ], 1000);
  const z = u.umsatzZahlen(d, TAG);
  assert.equal(z.anzahlOffen, 2);
  assert.equal(z.offen, 3500);
});

test('Gekauft mit Betrag: Verlauf, Kontakt und Monatssumme', () => {
  const d = daten([kontakt('a'), kontakt('b')], 1000);
  const k = schrittErledigt(d, 'a', 'gekauft', { datum: TAG, betrag: 1750 });
  assert.equal(k.status, 'gewonnen');
  assert.equal(k.umsatz, 1750);
  assert.deepEqual(k.verlauf.at(-1), { datum: TAG, schritt: 0, ergebnis: 'gekauft', notiz: '', betrag: 1750 });
  const z = u.umsatzZahlen(d, TAG);
  assert.deepEqual([z.abgeschlossen, z.anzahlKaeufe, z.ohneBetrag, z.offen, z.anzahlOffen], [1750, 1, 0, 1000, 1]);
});

test('Gekauft ohne Betrag: zählt als Kauf ohne Betrag, kein Feld umsatz', () => {
  const d = daten([kontakt('a')]);
  const k = schrittErledigt(d, 'a', 'gekauft', { datum: TAG });
  assert.equal('umsatz' in k, false);
  assert.equal('betrag' in k.verlauf.at(-1), false);
  const z = u.umsatzZahlen(d, TAG);
  assert.deepEqual([z.abgeschlossen, z.anzahlKaeufe, z.ohneBetrag], [0, 1, 1]);
});

test('Falscher Betrag beim Kauf: Fehler, Kontakt bleibt unverändert', () => {
  const d = daten([kontakt('a')]);
  const vorher = JSON.stringify(d);
  assert.throws(() => schrittErledigt(d, 'a', 'gekauft', { datum: TAG, betrag: -5 }), /betrag/);
  assert.throws(() => schrittErledigt(d, 'a', 'gekauft', { datum: TAG, betrag: '1500' }), /betrag/);
  assert.equal(JSON.stringify(d), vorher);
});

test('Betrag zählt nur bei gekauft', () => {
  const d = daten([kontakt('a')]);
  const k = schrittErledigt(d, 'a', 'gesendet', { datum: TAG, betrag: 500 });
  assert.equal('betrag' in k.verlauf.at(-1), false);
  assert.equal('umsatz' in k, false);
});

test('Monatssumme: nur Käufe aus dem Monat des Stichtags', () => {
  const d = daten([
    kontakt('a', { status: 'gewonnen', umsatz: 900, verlauf: [{ datum: '2026-11-30', schritt: 0, ergebnis: 'gekauft', notiz: '', betrag: 900 }] }),
    kontakt('b', { status: 'gewonnen', umsatz: 1200, verlauf: [{ datum: '2026-12-01', schritt: 2, ergebnis: 'gekauft', notiz: '', betrag: 1200 }] }),
    kontakt('c', { status: 'gewonnen', umsatz: 300, verlauf: [{ datum: '2027-12-05', schritt: 0, ergebnis: 'gekauft', notiz: '', betrag: 300 }] }),
  ]);
  const z = u.umsatzZahlen(d, TAG);
  assert.deepEqual([z.abgeschlossen, z.anzahlKaeufe], [1200, 1]);
  assert.equal(u.umsatzZahlen(d, '2026-11-15').abgeschlossen, 900);
});

test('Über die Heute-Ansicht: Dream-100-Kontakt kauft beim ersten Anruf', () => {
  const d = daten([kontakt('a', { status: 'neu', faellig: '', dream100: true })], 800);
  assert.equal(u.umsatzZahlen(d, TAG).anzahlOffen, 0);
  const k = ergebnisEintragen(d, 'a', 'gekauft', { datum: TAG, betrag: 950 });
  assert.equal(k.umsatz, 950);
  assert.equal(u.umsatzZahlen(d, TAG).abgeschlossen, 950);
  assert.equal(rueckmeldung(d, k, 'gekauft', TAG), 'Testkontakt a hat gekauft (950 €). Glückwunsch!');
});

test('Neuer Kontakt: eigener Betrag aus Formular, CSV oder Lead-Datei', () => {
  assert.equal(neuerKontakt({ name: 'A', firma: 'F', wert: '2.000' }).wert, 2000);
  assert.equal('wert' in neuerKontakt({ name: 'A', firma: 'F' }), false, 'ohne Angabe gilt der Standardwert');
  assert.equal('wert' in neuerKontakt({ name: 'A', firma: 'F', wert: '0' }), false);
  assert.deepEqual(pruefen(neuerKontakt({ name: 'A', firma: 'F', wert: 'viel' })), ['Erwarteter Betrag ist keine Zahl']);
  const csv = csvLesen('Name;Firma;Erwarteter Betrag\nAnna Test;Test AG;1.800\nBen Test;Test AG;\n');
  assert.deepEqual(csv.kontakte.map((k) => k.wert), [1800, undefined]);
  assert.deepEqual(csv.unbekannteSpalten, []);
});

test('Leiste: zwei Zahlen und Hinweis, wenn kein Standardwert gesetzt ist', () => {
  const ohne = u.umsatzLeiste(daten([kontakt('a')]), TAG);
  assert.match(ohne, /Abgeschlossen im Dezember/);
  assert.match(ohne, /Offen in der Nachfass-Reihe/);
  assert.match(ohne, /Erwarteten Betrag je Kontakt festlegen/);
  assert.match(ohne, /1 Kontakt, noch ohne Betrag/);
  const mit = u.umsatzLeiste(daten([kontakt('a'), kontakt('b')], 1500), TAG);
  assert.match(mit, /3\.000 €/);
  assert.match(mit, /2 Kontakte/);
  assert.match(mit, /Erwarteter Betrag je Kontakt: 1\.500 €/);
});

console.log(`umsatz ok (${n} Tests)`);
