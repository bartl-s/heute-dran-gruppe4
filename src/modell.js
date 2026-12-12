// Datenmodell und Speicher. Felder: docs/datenmodell.md
const SCHLUESSEL = 'heute-dran:v1';

// Standard-Nachfass-Reihe (Claudia). tageBisNaechster 0 = am selben Tag.
// Der letzte Schritt ist die Wiedervorlage: Er wiederholt sich alle 28 Tage
// (gleicher Wochentag), bis gekauft oder abgesagt. Regeln: src/reihe.js
export const STANDARD_REIHE = [
  { name: 'Anruf', tageBisNaechster: 1 },
  { name: 'Anruf, 2. Versuch', tageBisNaechster: 1 },
  { name: 'Anruf, 3. Versuch: andere Uhrzeit probieren', tageBisNaechster: 0 },
  { name: 'WhatsApp schreiben', tageBisNaechster: 1 },
  { name: 'Anruf nach der WhatsApp', tageBisNaechster: 0 },
  { name: 'Sprachnachricht per WhatsApp', tageBisNaechster: 28 },
  { name: 'Wiedervorlage: Anruf', tageBisNaechster: 28 },
];

export function laden() {
  const roh = localStorage.getItem(SCHLUESSEL);
  return roh ? JSON.parse(roh) : { kontakte: [], reihe: STANDARD_REIHE, einstellungen: { dream100ProTag: 5 } };
}

export function speichern(daten) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
}

export const heute = () => new Date().toLocaleDateString('sv'); // JJJJ-MM-TT in Ortszeit

export function plusTage(datum, tage) {
  const d = new Date(datum + 'T12:00:00');
  d.setDate(d.getDate() + tage);
  return d.toLocaleDateString('sv');
}
