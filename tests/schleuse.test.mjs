// Selbsttest Datenschleuse: node tests/schleuse.test.mjs  (nur erfundene Daten)
import assert from 'node:assert';
const s = await import('../src/schleuse.js');

const kontakt = {
  name: 'Lena Brunner',
  firma: 'Alpenblick Treuhand AG',
  position: 'Marketingleitung',
  email: 'lena.brunner@alpenblick.example',
  telefon: '+41 00 555 10 62',
  linkedin: 'https://www.linkedin.com/in/lena-brunner-beispiel',
  schritt: 1,
  notiz: 'Lena mag kurze Mails. Assistenz: max@muster.example, Tel. 0171 1234567. Brunner war im Urlaub.',
  verlauf: [{ datum: '2026-12-01', schritt: 0, ergebnis: 'gesendet', notiz: '' }],
};
const reihe = [{ name: 'Anruf', tageBisNaechster: 1 }, { name: 'WhatsApp schreiben', tageBisNaechster: 1 }];

// 1. Auftrag enthält keine echten Daten, aber Schritt, Datum und Platzhalter
const auftrag = s.auftragBauen(kontakt, reihe);
assert.deepEqual(s.lecksFinden(auftrag, kontakt), [], 'Leck im Auftrag:\n' + auftrag);
for (const echt of ['Lena', 'Brunner', 'Alpenblick', 'Marketingleitung', '555', 'max@', '1234567', 'linkedin.com']) {
  assert.ok(!auftrag.includes(echt), `"${echt}" steht noch im Auftrag`);
}
assert.match(auftrag, /WhatsApp schreiben/);
assert.match(auftrag, /2026-12-01/, 'Datum darf nicht geschwärzt werden');
assert.match(auftrag, /\{\{VORNAME\}\} mag kurze Mails/);
assert.match(auftrag, /\{\{NAME\}\} war im Urlaub/);
assert.equal(auftrag.match(/\{\{GESCHWAERZT\}\}/g).length, 2, 'fremde Mail und Nummer geschwärzt');

// 2. Ganze Wörter: „Li“ darf nicht in „Liebe“ ersetzt werden
assert.equal(s.schwaerzen('Liebe Li', { name: 'Li' }), 'Liebe {{NAME}}');

// 3. Einsetzen: echte Werte zurück, Unbekanntes bleibt offen
const antwort = 'Hallo {{VORNAME}}, kurz zu {{FIRMA}}: Darf ich Sie unter {{TELEFON}} anrufen? {{GESCHWAERZT}}';
const { text, offen } = s.einsetzen(antwort, kontakt);
assert.equal(text, 'Hallo Lena, kurz zu Alpenblick Treuhand AG: Darf ich Sie unter +41 00 555 10 62 anrufen? {{GESCHWAERZT}}');
assert.deepEqual(offen, ['{{GESCHWAERZT}}']);

// 4. Leeres Feld wird nicht mit „undefined“ gefüllt
assert.deepEqual(s.einsetzen('{{EMAIL}}', { name: 'Ohne Mail' }).offen, ['{{EMAIL}}']);

// 5. Ohne Notiz und Verlauf läuft es auch
const leer = s.auftragBauen({ name: 'Tom Test', schritt: 0 }, reihe);
assert.match(leer, /noch kein Kontakt/);
assert.deepEqual(s.lecksFinden(leer, { name: 'Tom Test' }), []);

// 6. Bartls Wunsch: Genitiv und Firmenkurzname
const formen = s.schwaerzen("Lenas Termin, Brunners Büro, Lena's Mail. Alpenblick und Alpenblick Treuhand.", kontakt);
assert.equal(formen, "{{VORNAME}}s Termin, {{NAME}}s Büro, {{VORNAME}}'s Mail. {{FIRMA}} und {{FIRMA}}.");
assert.equal(s.einsetzen('{{VORNAME}}s Termin', kontakt).text, 'Lenas Termin', 'Genitiv bleibt beim Einsetzen');
assert.equal(s.schwaerzen("Hans' Idee", { name: 'Hans Meier' }), "{{VORNAME}}' Idee");
// Kein Treffer mitten im Wort: „Lenasee“ ist nicht „Lenas“
assert.equal(s.schwaerzen('Urlaub am Lenasee', kontakt), 'Urlaub am Lenasee');

// 7. Rechtsformen fallen weg, Füllwörter bleiben stehen
const firmen = [
  ['Nordlicht IT GmbH', 'Termin bei Nordlicht IT, Nordlicht zahlt', 'Termin bei {{FIRMA}}, {{FIRMA}} zahlt'],
  ['Weber & Söhne GmbH & Co. KG', 'Weber & Söhne liefert', '{{FIRMA}} liefert'],
  ['Die Gartenprofis UG (haftungsbeschränkt)', 'Die Gartenprofis haben angerufen', '{{FIRMA}} haben angerufen'],
  ['Die Gartenprofis UG', 'die Gartenprofis-Leute, Gartenprofis eben', '{{FIRMA}}-Leute, {{FIRMA}} eben'],
];
for (const [firma, text, soll] of firmen) assert.equal(s.schwaerzen(text, { name: 'X Y', firma }), soll, firma);

// 8. Die feste Vorlage wird nie geschwärzt, auch wenn die Firma „Deutsch“ heißt
const deutsch = { name: 'Eva Roth', firma: 'Deutsch Consulting GmbH', schritt: 0, notiz: 'Deutsch Consulting will Rückruf' };
const a2 = s.auftragBauen(deutsch, reihe);
assert.match(a2, /auf Deutsch/);
assert.match(a2, /Notiz: \{\{FIRMA\}\} will Rückruf/);
assert.deepEqual(s.lecksFinden(a2, deutsch), []);

// 9. Ohne Firma oder Position (z. B. Eltern): kein offener Platzhalter im Auftrag
const privat = { name: 'Erika Beispiel', firma: '', position: '', schritt: 0 };
const a3 = s.auftragBauen(privat, reihe);
assert.ok(!/\{\{(FIRMA|POSITION)\}\}/.test(a3), 'Firma/Position fehlen, Platzhalter darf nicht stehen:\n' + a3);
assert.match(a3, /Vorname für die Anrede: \{\{VORNAME\}\}\)\./);
assert.deepEqual(s.lecksFinden(a3, privat), []);
assert.match(s.auftragBauen({ ...privat, position: 'Mutter' }, reihe), /arbeitet als \{\{POSITION\}\}\./);
assert.match(s.auftragBauen({ ...privat, firma: 'Nordlicht IT GmbH' }, reihe), /arbeitet bei \{\{FIRMA\}\}\./);
assert.match(auftrag, /arbeitet als \{\{POSITION\}\} bei \{\{FIRMA\}\}\./, 'mit allen Feldern wie bisher');

console.log('schleuse ok');
