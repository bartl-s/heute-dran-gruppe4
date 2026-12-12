// Selbsttest Nachfass-Reihe: node tests/reihe.test.mjs
// Alle Kontakte sind erfunden.
import assert from 'node:assert/strict';
globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const { STANDARD_REIHE } = await import('../src/modell.js');
const r = await import('../src/reihe.js');

const kontakt = (id, extra = {}) => ({
  id, name: 'Testkontakt ' + id, firma: '', position: '', email: '', telefon: '', linkedin: '',
  quelle: 'Masterclass', status: 'aktiv', schritt: 0, faellig: '2026-12-02', dream100: false,
  notiz: '', erstellt: '2026-12-02', verlauf: [], ...extra,
});
const daten = (...kontakte) => ({ kontakte, reihe: STANDARD_REIHE, einstellungen: { dream100ProTag: 5 } });
const kopie = (x) => JSON.parse(JSON.stringify(x));
const stand = (k) => [k.status, k.schritt, k.faellig];

// 1. Neuer Kontakt: am Eintragetag fällig, als Erstes wird angerufen
{
  const k = r.inReiheAufnehmen(kontakt('a', { status: 'neu', faellig: '' }), '2026-12-02');
  assert.deepEqual(stand(k), ['aktiv', 0, '2026-12-02']);
  assert.equal(r.aktuellerSchritt(daten(k), k).name, 'Anruf');
}

// 2. Niemand erreicht: die ganze Reihe ab Mi 02.12.2026 bis in die Wiedervorlage
{
  const d = daten(kontakt('b'));
  const ablauf = [
    ['2026-12-02', 1, '2026-12-03'], // Anruf: 2. Versuch am nächsten Tag
    ['2026-12-03', 2, '2026-12-04'], // 2. Versuch: 3. Versuch am nächsten Tag, andere Uhrzeit
    ['2026-12-04', 3, '2026-12-04'], // 3. Versuch: WhatsApp am selben Tag
    ['2026-12-04', 4, '2026-12-05'], // WhatsApp: Anruf am nächsten Tag
    ['2026-12-05', 5, '2026-12-05'], // Anruf: Sprachnachricht am selben Tag
    ['2026-12-05', 6, '2027-01-02'], // Sprachnachricht: Wiedervorlage nach 4 Wochen, über den Jahreswechsel
    ['2027-01-02', 6, '2027-01-30'], // Wiedervorlage wiederholt sich
    ['2027-01-30', 6, '2027-02-27'],
  ];
  for (const [am, schritt, faellig] of ablauf) {
    const k = r.schrittErledigt(d, 'b', 'gesendet', { datum: am });
    assert.deepEqual(stand(k), ['aktiv', schritt, faellig], 'erledigt am ' + am);
  }
  const k = d.kontakte[0];
  assert.equal(k.verlauf.length, ablauf.length);
  assert.deepEqual(k.verlauf[0], { datum: '2026-12-02', schritt: 0, ergebnis: 'gesendet', notiz: '' });
  assert.equal(r.aktuellerSchritt(d, k).wiedervorlage, true);
  assert.equal(new Date('2026-12-05T12:00').getDay(), new Date('2027-01-02T12:00').getDay(), 'Wiedervorlage am gleichen Wochentag');
}

// 3. Erreicht, aber noch offen: das Datum wählt der Mensch, dann wird wieder angerufen
{
  const d = daten(kontakt('c', { schritt: 4, faellig: '2026-12-05' }));
  const k = r.schrittErledigt(d, 'c', 'antwort', { datum: '2026-12-05', naechstesDatum: '2027-01-11', notiz: 'meldet sich im Januar' });
  assert.deepEqual(stand(k), ['aktiv', 0, '2027-01-11']);
  assert.deepEqual(k.verlauf.at(-1), { datum: '2026-12-05', schritt: 4, ergebnis: 'antwort', notiz: 'meldet sich im Januar' });
  assert.equal(r.aktuellerSchritt(d, k).name, 'Anruf');
  r.schrittErledigt(d, 'c', 'gesendet', { datum: '2027-01-11' }); // im Januar nicht erreicht: die Reihe läuft neu
  assert.deepEqual(stand(k), ['aktiv', 1, '2027-01-12']);
}

// 4. Termin vereinbart: der Termin wird das nächste Datum, das ist noch kein Abschluss
{
  const d = daten(kontakt('d', { schritt: 2 }));
  const k = r.schrittErledigt(d, 'd', 'termin', { datum: '2026-12-02', naechstesDatum: '2026-12-09' });
  assert.deepEqual(stand(k), ['aktiv', 0, '2026-12-09']);
}

// 5. gekauft heißt gewonnen, Absage heißt verloren; danach ändert sich nichts mehr
{
  const d = daten(kontakt('e', { schritt: 3 }), kontakt('f', { schritt: 6 }));
  const e = r.schrittErledigt(d, 'e', 'gekauft', { datum: '2026-12-02' });
  const f = r.schrittErledigt(d, 'f', 'absage', { datum: '2026-12-02' });
  assert.deepEqual([e.status, e.faellig, f.status, f.faellig], ['gewonnen', '', 'verloren', '']);
  assert.equal(r.aktuellerSchritt(d, e), null);
  assert.equal(r.schrittErledigt(d, 'e', 'gesendet', { datum: '2026-12-03' }), false);
  assert.equal(e.verlauf.length, 1);
}

// 6. Dream-100: Wunschkontakt mit Status neu, erster Schritt erledigt (gleiche Regel wie in src/dream100.js)
{
  const d = daten(kontakt('g', { status: 'neu', faellig: '', dream100: true }));
  const k = r.schrittErledigt(d, 'g', 'gesendet', { datum: '2026-12-02' });
  assert.deepEqual(stand(k), ['aktiv', 1, '2026-12-03']);
}

// 7. Eigene Reihe, deren letzter Schritt Abstand 0 hat: sie endet mit pausiert
{
  const d = { kontakte: [kontakt('h', { schritt: 1 })], reihe: [{ name: 'Mail', tageBisNaechster: 3 }, { name: 'Letzter Versuch', tageBisNaechster: 0 }] };
  const k = r.schrittErledigt(d, 'h', 'gesendet', { datum: '2026-12-02' });
  assert.deepEqual([k.status, k.faellig], ['pausiert', '']);
  assert.equal(r.aktuellerSchritt(d, k).wiedervorlage, false);
  r.schrittErledigt(d, 'h', 'antwort', { datum: '2026-12-10', naechstesDatum: '2026-12-15' }); // mit neuem Datum zurückholen
  assert.deepEqual(stand(k), ['aktiv', 0, '2026-12-15']);
}

// 8. Ältere oder unvollständige Daten: fehlender Schritt zählt als 0, zu großer als letzter
{
  const d = daten(kontakt('i', { schritt: undefined, verlauf: undefined }), kontakt('j', { schritt: 9 }));
  assert.equal(r.schrittErledigt(d, 'i', 'gesendet', { datum: '2026-12-02' }).schritt, 1);
  assert.equal(d.kontakte[0].verlauf.length, 1);
  const j = r.schrittErledigt(d, 'j', 'gesendet', { datum: '2026-12-02' });
  assert.deepEqual([j.schritt, j.faellig], [6, '2026-12-30']);
}

// 9. Ohne gespeicherte Reihe gilt die Standard-Reihe; Zeitumstellung Ende März
{
  const d = { kontakte: [kontakt('k')] };
  assert.equal(r.schrittErledigt(d, 'k', 'gesendet', { datum: '2027-03-27' }).faellig, '2027-03-28');
}

// 10. Falsche Eingaben werfen einen Fehler und ändern nichts
{
  const d = daten(kontakt('m'));
  const vorher = kopie(d.kontakte[0]);
  assert.throws(() => r.schrittErledigt(d, 'm', 'erledigt', { datum: '2026-12-02' }), /Unbekanntes Ergebnis/);
  assert.throws(() => r.schrittErledigt(d, 'm', 'termin', { datum: '2026-12-02' }), /naechstesDatum/);
  assert.throws(() => r.schrittErledigt(d, 'm', 'antwort', { datum: '2026-12-02', naechstesDatum: '2026-12-01' }), /liegt vor/);
  assert.throws(() => r.schrittErledigt(d, 'm', 'termin', { datum: '2026-12-02', naechstesDatum: '2026-02-30' }), /JJJJ-MM-TT/);
  assert.throws(() => r.schrittErledigt(d, 'm', 'gesendet', { datum: '2.12.2026' }), /JJJJ-MM-TT/);
  assert.deepEqual(d.kontakte[0], vorher);
  assert.equal(r.schrittErledigt(d, 'gibt-es-nicht', 'gesendet', { datum: '2026-12-02' }), false);
}

console.log('reihe ok');
