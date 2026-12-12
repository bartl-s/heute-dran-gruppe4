// Selbsttest Heute-Ansicht (Logik ohne DOM): node tests/heute.test.mjs
// Braucht src/reihe.js (Claudia), src/dream100.js und testdaten/ (Andy), src/schleuse.js (Christian).
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const h = await import('../src/heute.js');
const { testdatenVerschieben } = await import('../src/dream100.js');
const { plusTage } = await import('../src/modell.js');

const TAG = '2026-12-01'; // Stichtag der Testdaten
const frisch = () => testdatenVerschieben(JSON.parse(readFileSync(new URL('../testdaten/kontakte.json', import.meta.url), 'utf8')), TAG, TAG);
let n = 0;
const test = (name, f) => { f(); n++; };

test('Testdaten: 6 überfällig, 5 heute, 5 Dream-100', () => {
  const r = h.heuteDran(frisch(), TAG);
  assert.equal(r.ueberfaellig.length, 6);
  assert.equal(r.faellig.length, 5);
  assert.equal(r.dream100.length, 5);
});

test('Überfälliges zuerst, am längsten überfällig ganz oben', () => {
  const r = h.heuteDran(frisch(), TAG);
  const daten = r.ueberfaellig.map((k) => k.faellig);
  assert.deepEqual(daten, [...daten].sort());
  assert.ok(daten.every((d) => d < TAG));
  assert.ok(r.faellig.every((k) => k.faellig === TAG));
});

test('Gewonnen, verloren und pausiert erscheinen nirgends', () => {
  const r = h.heuteDran(frisch(), TAG);
  assert.ok(r.offen.every((k) => k.status === 'aktiv' || k.status === 'neu'));
  assert.ok(r.erledigt.every((k) => !r.offen.includes(k)));
});

test('„Nicht erreicht“ bei Dream-100: kommt in die Reihe, Platz bleibt belegt', () => {
  const d = frisch();
  const id = h.heuteDran(d, TAG).dream100[0].id;
  const k = h.ergebnisEintragen(d, id, 'gesendet', { datum: TAG });
  assert.equal(k.status, 'aktiv');
  assert.equal(k.verlauf.length, 1);
  assert.equal(k.verlauf[0].schritt, 0);
  assert.ok(k.faellig >= TAG);
  const r = h.heuteDran(d, TAG);
  assert.equal(r.dream100.length, 4, 'niemand rückt nach');
  assert.equal(r.dream100Erledigt, 1);
  assert.match(h.rueckmeldung(d, k, 'gesendet', TAG), /^.+: weiter mit „.+“ (heute|morgen|am .+\.)$/);
  assert.ok(r.erledigt.some((x) => x.id === id) || r.offen.some((x) => x.id === id));
});

test('Fehler beim Eintragen: Kontakt bleibt unverändert (auch bei neu)', () => {
  const d = frisch();
  const id = h.heuteDran(d, TAG).dream100[0].id;
  const vorher = JSON.stringify(d.kontakte.find((k) => k.id === id));
  assert.throws(() => h.ergebnisEintragen(d, id, 'antwort', { datum: TAG })); // Datum fehlt
  assert.equal(JSON.stringify(d.kontakte.find((k) => k.id === id)), vorher);
});

test('Gekauft und Absage: Kontakt verschwindet aus Heute', () => {
  const d = frisch();
  const [a, b] = h.heuteDran(d, TAG).ueberfaellig;
  assert.equal(h.ergebnisEintragen(d, a.id, 'gekauft', { datum: TAG }).status, 'gewonnen');
  assert.equal(h.ergebnisEintragen(d, b.id, 'absage', { datum: TAG }).status, 'verloren');
  const r = h.heuteDran(d, TAG);
  assert.equal(r.ueberfaellig.length, 4);
  assert.equal(r.erledigt.length, 2);
  assert.equal(h.ergebnisEintragen(d, a.id, 'gekauft', { datum: TAG }), false, 'schon abgeschlossen');
});

test('Termin: Kontakt ist bis zum Termin weg', () => {
  const d = frisch();
  const k = h.heuteDran(d, TAG).faellig[0];
  h.ergebnisEintragen(d, k.id, 'termin', { datum: TAG, naechstesDatum: '2026-12-10' });
  assert.ok(!h.heuteDran(d, TAG).offen.some((x) => x.id === k.id));
  assert.ok(h.heuteDran(d, '2026-12-10').offen.some((x) => x.id === k.id));
});

test('Unbekannte id', () => {
  assert.equal(h.ergebnisEintragen(frisch(), 'gibt-es-nicht', 'gesendet'), false);
});

test('Texte', () => {
  assert.equal(h.tageZwischen('2026-11-28', TAG), 3);
  assert.equal(h.wannText('2026-11-30', TAG), 'seit 1 Tag überfällig');
  assert.equal(h.wannText('2026-11-22', TAG), 'seit 9 Tagen überfällig');
  assert.equal(h.wannText(TAG, TAG), 'heute');
  assert.equal(h.wannText('2026-12-02', TAG), 'morgen');
  assert.equal(h.datumKurz('2026-12-04'), 'Fr, 04.12.');
  assert.equal(h.knopfText('Anruf, 2. Versuch'), 'Nicht erreicht');
  assert.equal(h.knopfText('WhatsApp schreiben'), 'Gesendet');
  assert.equal(h.knopfText('Erstkontakt'), 'Erledigt');
});

test('Demnächst', () => {
  const r = h.demnaechst(frisch(), TAG);
  assert.ok(r.morgen <= r.woche);
  assert.deepEqual(h.demnaechst({ kontakte: [] }, TAG), { morgen: 0, woche: 0 });
});

test('Nur https-Links werden klickbar', () => {
  assert.equal(h.sichererLink('https://www.linkedin.com/in/max-muster'), true);
  assert.equal(h.sichererLink('javascript:alert(1)'), false);
  assert.equal(h.sichererLink('JaVaScRiPt:alert(1)'), false);
  assert.equal(h.sichererLink('http://linkedin.com/in/x'), false);
  assert.equal(h.sichererLink('https://x.example/" onmouseover="alert(1)'), false);
  assert.equal(h.sichererLink(''), false);
  assert.equal(h.sichererLink(undefined), false);
});

test('Notiz nach dem Gespräch wird gespeichert und bleibt sichtbar', () => {
  const d = frisch();
  const k = h.heuteDran(d, TAG).faellig[0];
  h.ergebnisEintragen(d, k.id, 'antwort', { datum: TAG, naechstesDatum: '2026-12-05', notiz: 'Ruft nach den Ferien zurück' });
  assert.equal(k.verlauf.at(-1).notiz, 'Ruft nach den Ferien zurück');
  h.ergebnisEintragen(d, k.id, 'gesendet', { datum: '2026-12-05' }); // ohne Notiz
  assert.deepEqual(h.letzteNotiz(k), { datum: TAG, notiz: 'Ruft nach den Ferien zurück' });
  assert.equal(h.letzteNotiz({ verlauf: [{ datum: TAG, notiz: '  ' }] }), null);
  assert.equal(h.letzteNotiz({}), null);
});

test('Diesmal nicht: Kontakt bleibt in der Reihe und kommt nach 90 Tagen wieder', () => {
  const d = frisch();
  const k = h.heuteDran(d, TAG).ueberfaellig[0];
  const spaeter = plusTage(TAG, h.SPAETER_TAGE);
  h.ergebnisEintragen(d, k.id, 'antwort', { datum: TAG, naechstesDatum: spaeter, notiz: 'Diesmal nicht' });
  assert.equal(k.status, 'aktiv');
  assert.equal(k.faellig, spaeter);
  assert.ok(!h.heuteDran(d, TAG).offen.some((x) => x.id === k.id));
  assert.ok(h.heuteDran(d, spaeter).offen.some((x) => x.id === k.id));
});

test('Firma ist freiwillig', () => {
  assert.equal(h.firmaZeile({ firma: 'Alpenblick AG', position: 'Inhaberin' }), 'Alpenblick AG · Inhaberin');
  assert.equal(h.firmaZeile({ firma: '', position: 'Mutter von Lena' }), 'Mutter von Lena');
  assert.equal(h.firmaZeile({ firma: '  ' }), '');
  assert.equal(h.firmaZeile({}), '');
});

test('„Testdaten neu laden“ nur, solange ausschließlich Testkontakte gespeichert sind', () => {
  const roh = JSON.parse(readFileSync(new URL('../testdaten/kontakte.json', import.meta.url), 'utf8'));
  const ids = new Set(roh.kontakte.map((k) => k.id));
  const d = frisch(); // testdatenVerschieben behält die IDs
  assert.equal(h.nurTestdaten(d, ids), true);
  assert.equal(h.nurTestdaten(d, null), false, 'Test-IDs noch unbekannt: lieber nicht anbieten');
  d.kontakte.push({ id: 'eigener-kontakt', name: 'Eigene Person', status: 'neu' });
  assert.equal(h.nurTestdaten(d, ids), false);
});

test('Leere Daten', () => {
  const r = h.heuteDran({ kontakte: [] }, TAG);
  assert.equal(r.offen.length + r.erledigt.length, 0);
});

console.log(`heute ok (${n} Tests)`);
