// Nachfass-Reihe: was nach jedem Kontakt passiert. Regeln: docs/datenmodell.md
// Nur hier wird `schritt` und `faellig` nach einem Kontakt gesetzt, damit es niemand doppelt tut.
// Die Funktionen ändern nur das übergebene Datenobjekt; speichern(daten) ruft der Aufrufer.
import { heute, plusTage, STANDARD_REIHE } from './modell.js';

export const ERGEBNISSE = ['gesendet', 'antwort', 'termin', 'gekauft', 'absage'];

const OFFEN = ['neu', 'aktiv', 'pausiert'];
const DATUM = /^\d{4}-\d\d-\d\d$/;

const reiheVon = (daten) => (daten && Array.isArray(daten.reihe) && daten.reihe.length ? daten.reihe : STANDARD_REIHE);

function pruefeDatum(wert, was) {
  // plusTage(x, 0) gibt nur bei einem echten Kalenderdatum denselben Text zurück (kein 30.02.)
  if (typeof wert !== 'string' || !DATUM.test(wert) || plusTage(wert, 0) !== wert) {
    throw new Error(`${was} muss ein Datum im Format JJJJ-MM-TT sein, war: ${wert}`);
  }
}

// Aktueller Schritt, auf die Reihe begrenzt (ältere Daten können mehr Schritte haben).
function schrittIndex(kontakt, reihe) {
  const n = Number.isInteger(kontakt.schritt) && kontakt.schritt > 0 ? kontakt.schritt : 0;
  return Math.min(n, reihe.length - 1);
}

const abstand = (schritt) => Math.max(0, Number(schritt.tageBisNaechster) || 0);

/**
 * Neuen Kontakt in die Reihe aufnehmen: Schritt 0, am Eintragetag fällig.
 * Gibt den Kontakt zurück.
 */
export function inReiheAufnehmen(kontakt, datum = heute()) {
  pruefeDatum(datum, 'datum');
  Object.assign(kontakt, { status: 'aktiv', schritt: 0, faellig: datum });
  if (!Array.isArray(kontakt.verlauf)) kontakt.verlauf = [];
  return kontakt;
}

/**
 * Welcher Schritt ist bei diesem Kontakt dran?
 * Gibt { index, name, tageBisNaechster, wiedervorlage } zurück, oder null, wenn der Kontakt fertig ist
 * (gewonnen oder verloren).
 */
export function aktuellerSchritt(daten, kontakt) {
  if (!kontakt || !OFFEN.includes(kontakt.status)) return null;
  const reihe = reiheVon(daten);
  const index = schrittIndex(kontakt, reihe);
  const letzter = index === reihe.length - 1;
  return { index, ...reihe[index], wiedervorlage: letzter && abstand(reihe[index]) > 0 };
}

/**
 * Ein Schritt ist erledigt. Setzt status, schritt und faellig und schreibt einen Eintrag in den verlauf.
 *
 * ergebnis:
 *   'gesendet'  niemanden erreicht oder keine Antwort: nächster Schritt; im letzten Schritt Wiedervorlage
 *   'antwort'   erreicht, aber noch offen: faellig = naechstesDatum, schritt = 0
 *   'termin'    Termin vereinbart: faellig = naechstesDatum (der Termin), schritt = 0
 *   'gekauft'   status = gewonnen
 *   'absage'    status = verloren
 *
 * optionen: { datum = heute(), naechstesDatum (Pflicht bei antwort und termin), notiz = '',
 *             betrag (nur bei gekauft, freiwillig: tatsächlicher Umsatz in Euro, Zahl ab 0) }
 *
 * Gibt den geänderten Kontakt zurück, oder false, wenn es den Kontakt nicht gibt oder er schon
 * gewonnen oder verloren ist. Wirft einen Fehler bei unbekanntem Ergebnis, falschem Datum oder
 * falschem Betrag; dann bleibt alles unverändert.
 */
export function schrittErledigt(daten, id, ergebnis, { datum = heute(), naechstesDatum = '', notiz = '', betrag = null } = {}) {
  if (!ERGEBNISSE.includes(ergebnis)) {
    throw new Error(`Unbekanntes Ergebnis "${ergebnis}", erlaubt: ${ERGEBNISSE.join(', ')}`);
  }
  pruefeDatum(datum, 'datum');
  const mitBetrag = ergebnis === 'gekauft' && betrag !== null && betrag !== undefined;
  if (mitBetrag && !(typeof betrag === 'number' && Number.isFinite(betrag) && betrag >= 0)) {
    throw new Error(`betrag muss eine Zahl ab 0 sein, war: ${betrag}`);
  }
  const mitDatum = ergebnis === 'antwort' || ergebnis === 'termin';
  if (mitDatum) {
    pruefeDatum(naechstesDatum, 'naechstesDatum');
    if (naechstesDatum < datum) throw new Error(`naechstesDatum ${naechstesDatum} liegt vor ${datum}`);
  }

  const k = ((daten && daten.kontakte) || []).find((x) => x.id === id);
  if (!k || !OFFEN.includes(k.status)) return false;

  const reihe = reiheVon(daten);
  const n = schrittIndex(k, reihe);
  const eintrag = mitBetrag ? { datum, schritt: n, ergebnis, notiz, betrag } : { datum, schritt: n, ergebnis, notiz };
  k.verlauf = (Array.isArray(k.verlauf) ? k.verlauf : []).concat(eintrag);

  if (ergebnis === 'gekauft') {
    Object.assign(k, { status: 'gewonnen', faellig: '' }, mitBetrag ? { umsatz: betrag } : {});
  } else if (ergebnis === 'absage') {
    Object.assign(k, { status: 'verloren', faellig: '' });
  } else if (mitDatum) {
    Object.assign(k, { status: 'aktiv', schritt: 0, faellig: naechstesDatum });
  } else if (n < reihe.length - 1) {
    Object.assign(k, { status: 'aktiv', schritt: n + 1, faellig: plusTage(datum, abstand(reihe[n])) });
  } else if (abstand(reihe[n]) > 0) {
    // Wiedervorlage: der letzte Schritt wiederholt sich, bis gekauft oder abgesagt
    Object.assign(k, { status: 'aktiv', schritt: n, faellig: plusTage(datum, abstand(reihe[n])) });
  } else {
    Object.assign(k, { status: 'pausiert', schritt: n, faellig: '' });
  }
  return k;
}
