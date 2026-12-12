// Selbsttest Dream-100 und Import: node tests/dream100.test.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const { vorschlag, ersterKontaktErledigt, erledigtRueckgaengig, dream100Umschalten, testdatenVerschieben, MAX_DREAM100 } = await import('../src/dream100.js');
const { csvLesen, leadDateiLesen, mailAuslesen, neuerKontakt, pruefen, findeDublette } = await import('../src/import.js');
const { STANDARD_REIHE, plusTage } = await import('../src/modell.js');

let anzahl = 0;
const test = (name, fn) => { fn(); anzahl++; };
const k = (name, extra = {}) => Object.assign(neuerKontakt({ name, firma: 'F', dream100: 'ja' }), { erstellt: '2026-11-01' }, extra);
const daten = (kontakte) => ({ kontakte, reihe: STANDARD_REIHE, einstellungen: { dream100ProTag: 5 } });
const TAG = '2026-12-01';

// ---------- Testdaten ----------
const td = JSON.parse(readFileSync(new URL('../testdaten/kontakte.json', import.meta.url), 'utf8'));
test('Testdaten: 30 bis 50 Kontakte, IDs eindeutig', () => {
  assert.ok(td.kontakte.length >= 30 && td.kontakte.length <= 50);
  assert.equal(new Set(td.kontakte.map((x) => x.id)).size, td.kontakte.length);
});
test('Testdaten: nur erfundene Mails und Nummern', () => {
  td.kontakte.forEach((x) => { assert.ok(x.email.endsWith('.example'), x.email); assert.ok(x.telefon.startsWith('+41 00 '), x.telefon); });
});
test('Testdaten: genau die Felder aus docs/datenmodell.md', () => {
  const felder = ['id', 'name', 'firma', 'position', 'email', 'telefon', 'linkedin', 'quelle', 'status', 'schritt', 'faellig', 'dream100', 'notiz', 'erstellt', 'verlauf'];
  td.kontakte.forEach((x) => assert.deepEqual(Object.keys(x).filter((f) => f !== 'umsatz').sort(), felder.slice().sort()));
  assert.deepEqual(Object.keys(td).sort(), ['einstellungen', 'kontakte', 'reihe']);
});
test('Testdaten: beide Käufe mit Betrag', () => {
  const g = td.kontakte.filter((x) => x.status === 'gewonnen');
  assert.equal(g.length, 2);
  g.forEach((x) => { assert.equal(x.verlauf.at(-1).ergebnis, 'gekauft'); assert.ok(x.umsatz > 0); assert.equal(x.verlauf.at(-1).betrag, x.umsatz); });
});
test('Testdaten: Vorschlag am Referenztag liefert 5', () => assert.equal(vorschlag(td, TAG).offen.length, 5));
test('Testdaten: Verschieben auf anderen Tag', () => {
  const v = testdatenVerschieben(td, TAG, '2026-12-13');
  const orig = td.kontakte.find((x) => x.faellig === TAG);
  const neu = v.kontakte.find((x) => x.id === orig.id);
  assert.equal(neu.faellig, '2026-12-13');
  assert.equal(neu.verlauf.at(-1).datum, plusTage(orig.verlauf.at(-1).datum, 12));
  assert.equal(neu.erstellt, plusTage(orig.erstellt, 12));
  assert.equal(td.kontakte.find((x) => x.id === orig.id).faellig, TAG, 'Original bleibt unverändert');
});

// ---------- Vorschlag ----------
test('Vorschlag: höchstens dream100ProTag', () => {
  assert.equal(vorschlag(daten(Array.from({ length: 12 }, (_, i) => k('K' + i))), TAG).offen.length, 5);
  const d = daten(Array.from({ length: 12 }, (_, i) => k('K' + i))); d.einstellungen.dream100ProTag = 3;
  assert.equal(vorschlag(d, TAG).offen.length, 3);
});
test('Vorschlag: nur dream100 und status neu', () => {
  const d = daten([k('ok'), k('x1', { dream100: false }), k('x2', { status: 'aktiv' }), k('x3', { status: 'gewonnen' }),
    k('x4', { status: 'verloren' }), k('x5', { status: 'pausiert' })]);
  assert.deepEqual(vorschlag(d, TAG).offen.map((x) => x.name), ['ok']);
});
test('Vorschlag: wer am längsten wartet zuerst', () => {
  const d = daten([k('neu', { erstellt: '2026-11-30' }), k('alt', { erstellt: '2026-09-01' }), k('mittel', { erstellt: '2026-10-15' })]);
  assert.deepEqual(vorschlag(d, TAG).offen.map((x) => x.name), ['alt', 'mittel', 'neu']);
});
test('Vorschlag: nach «erledigt» rückt niemand nach, Liste bleibt gleich', () => {
  const d = daten(Array.from({ length: 8 }, (_, i) => k('K' + i, { erstellt: '2026-10-0' + (i + 1) })));
  const vorher = vorschlag(d, TAG).offen.map((x) => x.id);
  assert.ok(ersterKontaktErledigt(d, vorher[0], TAG));
  const nachher = vorschlag(d, TAG);
  assert.deepEqual(nachher.erledigt.map((x) => x.id), [vorher[0]]);
  assert.deepEqual(nachher.offen.map((x) => x.id), vorher.slice(1));
});
test('Vorschlag: am nächsten Tag wieder 5 neue', () => {
  const d = daten(Array.from({ length: 12 }, (_, i) => k('K' + i)));
  vorschlag(d, TAG).offen.forEach((x) => ersterKontaktErledigt(d, x.id, TAG));
  assert.equal(vorschlag(d, TAG).offen.length, 0);
  assert.equal(vorschlag(d, '2026-12-02').offen.length, 5);
});

// ---------- Erledigt ----------
test('Erledigt: Regel aus docs/datenmodell.md', () => {
  const d = daten([k('A')]);
  ersterKontaktErledigt(d, d.kontakte[0].id, TAG);
  const a = d.kontakte[0];
  assert.equal(a.status, 'aktiv'); assert.equal(a.schritt, 1); assert.equal(a.faellig, plusTage(TAG, STANDARD_REIHE[0].tageBisNaechster));
  assert.deepEqual(a.verlauf, [{ datum: TAG, schritt: 0, ergebnis: 'gesendet', notiz: '' }]);
});
test('Erledigt: nur bei status neu', () => {
  const d = daten([k('A', { status: 'aktiv' })]);
  assert.equal(ersterKontaktErledigt(d, d.kontakte[0].id, TAG), false);
});
test('Rückgängig: stellt Ausgangszustand her', () => {
  const d = daten([k('A')]); const vorher = JSON.stringify(d);
  ersterKontaktErledigt(d, d.kontakte[0].id, TAG);
  assert.ok(erledigtRueckgaengig(d, d.kontakte[0].id, TAG));
  assert.equal(JSON.stringify(d), vorher);
});
test('Plätze: wer schon in der Reihe läuft, belegt keinen Platz', () => {
  // war früher schon dran (Antwort, jetzt wieder Schritt 0) und hat heute einen neuen Eintrag
  const alt = k('Alt', { status: 'aktiv', verlauf: [{ datum: '2026-11-20', schritt: 0, ergebnis: 'gesendet', notiz: '' }, { datum: TAG, schritt: 1, ergebnis: 'antwort', notiz: '' }] });
  const d = daten([alt, ...Array.from({ length: 8 }, (_, i) => k('K' + i))]);
  const v = vorschlag(d, TAG);
  assert.equal(v.offen.length, 5); assert.equal(v.erledigt.length, 0);
});
test('Plätze: Kontakt ohne Stern zählt nie', () => {
  const ohne = neuerKontakt({ name: 'Ohne', firma: 'F' });
  ohne.verlauf.push({ datum: TAG, schritt: 0, ergebnis: 'gesendet', notiz: '' });
  const d = daten([ohne, ...Array.from({ length: 8 }, (_, i) => k('K' + i))]);
  assert.equal(vorschlag(d, TAG).offen.length, 5);
});
test('Stern entfernen: neuer Kontakt kommt sofort in die Reihe', () => {
  const d = daten([k('A')]);
  assert.equal(dream100Umschalten(d, d.kontakte[0].id).ok, true);
  const a = d.kontakte[0];
  assert.equal(a.dream100, false); assert.equal(a.status, 'aktiv'); assert.equal(a.schritt, 0); assert.ok(a.faellig);
});
test('Dream-100: höchstens 100', () => {
  const d = daten(Array.from({ length: MAX_DREAM100 }, (_, i) => k('K' + i)).concat(k('Neu', { dream100: false })));
  assert.equal(dream100Umschalten(d, d.kontakte.at(-1).id).ok, false);
  assert.equal(dream100Umschalten(d, d.kontakte[0].id).ok, true);
});

// ---------- Import ----------
test('Neuer Kontakt: Format des Datenmodells', () => {
  const n = neuerKontakt({ vorname: 'Anna', nachname: 'Muster', firma: 'Muster AG', dream100: 'ja' });
  assert.equal(n.name, 'Anna Muster'); assert.equal(n.status, 'neu'); assert.equal(n.schritt, 0);
  assert.equal(n.faellig, ''); assert.deepEqual(n.verlauf, []); assert.equal(n.dream100, true);
  assert.match(n.id, /^[0-9a-f-]{36}$/);
});
test('Neuer Kontakt ohne Stern: direkt in der Nachfass-Reihe, heute fällig', () => {
  const n = neuerKontakt({ name: 'Ben Test', firma: 'T AG', quelle: 'Messe' });
  assert.equal(n.status, 'aktiv'); assert.equal(n.schritt, 0); assert.equal(n.faellig, n.erstellt); assert.equal(n.quelle, 'Messe');
  assert.deepEqual(n.verlauf, []);
});
test('LinkedIn: nur https-Links', () => {
  assert.equal(neuerKontakt({ name: 'A', firma: 'F', linkedin: 'javascript:alert(1)' }).linkedin, '');
  assert.equal(neuerKontakt({ name: 'A', firma: 'F', linkedin: 'https://www.linkedin.com/in/test' }).linkedin, 'https://www.linkedin.com/in/test');
});
test('CSV: Spalte Quelle', () => assert.equal(csvLesen('Name;Firma;Herkunft\nA;F;Empfehlung\n').kontakte[0].quelle, 'Empfehlung'));
test('Prüfen: nur Name Pflicht, Firma optional (Privatpersonen)', () => {
  assert.deepEqual(pruefen(neuerKontakt({ firma: 'X' })), ['Name fehlt']);
  assert.deepEqual(pruefen(neuerKontakt({ name: 'A' })), []);
});
test('Ohne Firma: Dublette nur bei gleichem Namen ohne Firma', () => {
  const bestand = [neuerKontakt({ name: 'Eva Roth' })];
  assert.ok(findeDublette(neuerKontakt({ name: 'eva roth' }), bestand));
  assert.equal(findeDublette(neuerKontakt({ name: 'Eva Roth', firma: 'Roth AG' }), bestand), null);
});
test('CSV: Privatperson ohne Firma', () => {
  const r = csvLesen('Name;Firma;Quelle\nLea Frei;;ReflexCheck Eltern\n');
  assert.equal(r.fehler.length, 0); assert.equal(r.kontakte[0].firma, ''); assert.equal(r.kontakte[0].quelle, 'ReflexCheck Eltern');
});
test('CSV: Testdaten-CSV vollständig', () => {
  const r = csvLesen(readFileSync(new URL('../testdaten/kontakte.csv', import.meta.url), 'utf8'));
  assert.equal(r.kontakte.length, 40); assert.deepEqual(r.unbekannteSpalten, []); assert.equal(r.kontakte.filter((x) => x.dream100).length, 20);
});
test('CSV: Semikolon, BOM, Umlaute, Vor- und Nachname', () => {
  const r = csvLesen('﻿Vorname;Nachname;Firma;E-Mail\nJürg;Bühler;Käserei AG;J@K.example\n');
  assert.equal(r.kontakte[0].name, 'Jürg Bühler'); assert.equal(r.kontakte[0].email, 'j@k.example');
});
test('CSV: Komma, Anführungszeichen, Zeilenumbruch', () => {
  const r = csvLesen('name,company,notes\r\nAnna Meier,"Meier, Söhne & Co","Zeile 1\nZeile 2"\r\n');
  assert.equal(r.kontakte[0].firma, 'Meier, Söhne & Co'); assert.equal(r.kontakte[0].notiz, 'Zeile 1\nZeile 2');
});
test('CSV: Fehler und Dubletten (Bestand und in der Datei)', () => {
  const bestand = [k('B', { email: 'da@x.example' })];
  const r = csvLesen('Name;Firma;Email\n;F;a@x.example\nC;F;DA@x.example\nE;G;e@x.example\nE2;G;E@x.example\n', { bestand });
  assert.equal(r.fehler.length, 1); assert.equal(r.dubletten.length, 2); assert.equal(r.kontakte.length, 1);
});
test('CSV: ohne Haken kommen alle in die Nachfass-Reihe', () => {
  const x = csvLesen('Name;Firma\nA;F\n').kontakte[0];
  assert.equal(x.dream100, false); assert.equal(x.status, 'aktiv');
});
test('CSV: alle als Dream-100', () => assert.equal(csvLesen('Name;Firma\nA;F\n', { alleDream100: true }).kontakte[0].dream100, true));
test('Lead-Datei: Liste und Objekt, kaputtes JSON', () => {
  assert.equal(leadDateiLesen('[{"name":"A","firma":"F"}]').kontakte.length, 1);
  assert.equal(leadDateiLesen('{"kontakte":[{"name":"A","firma":"F"},{"firma":"B"}]}').fehler.length, 1);
  assert.equal(leadDateiLesen('kein json').fehler.length, 1);
});

// ---------- Mail ----------
test('Mail: Von-Zeile, Signatur, Telefon, Betreff', () => {
  const v = mailAuslesen(['Von: Petra Lehmann <p.lehmann@sonnental-bau.example>', 'Betreff: Anfrage Zusammenarbeit', '',
    'Guten Tag', 'Wir interessieren uns für Ihr Angebot.', '', 'Freundliche Grüsse', 'Petra Lehmann', 'Leitung Einkauf',
    'Sonnental Bau AG', 'Tel. +41 00 555 12 34'].join('\n'));
  assert.deepEqual([v.name, v.firma, v.position, v.email, v.telefon, v.notiz],
    ['Petra Lehmann', 'Sonnental Bau AG', 'Leitung Einkauf', 'p.lehmann@sonnental-bau.example', '+41 00 555 12 34', 'Mail-Anfrage: Anfrage Zusammenarbeit']);
});
test('Mail: ohne Von-Zeile, Firma aus Domain', () => {
  const v = mailAuslesen('Hallo\n\nBitte rufen Sie mich an: 044 555 12 34\n\nBeste Grüsse\nThomas Graf\nthomas.graf@nordwind-reisen.example');
  assert.deepEqual([v.name, v.firma, v.telefon], ['Thomas Graf', 'Nordwind Reisen', '044 555 12 34']);
});
test('Mail: Freemail gibt keine Firma, «Nachname, Vorname»', () => {
  const v = mailAuslesen('From: "Muster, Max" <max.muster@gmail.example>\n\nHi\n\nKind regards\nMax');
  assert.deepEqual([v.name, v.firma], ['Max Muster', '']);
});
test('Mail: englische Signatur mit GmbH', () => {
  const v = mailAuslesen('Dear team,\n\nplease send an offer.\n\nBest regards\nAnna Weber\nHead of Marketing\nPixelwerk GmbH\n+49 00 5551234');
  assert.deepEqual([v.name, v.firma, v.position], ['Anna Weber', 'Pixelwerk GmbH', 'Head of Marketing']);
});

console.log(`dream100 ok (${anzahl} Tests)`);
