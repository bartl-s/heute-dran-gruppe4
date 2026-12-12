// Umsatz-Anzeige (Claudia): erwarteter Betrag je Kontakt, tatsächlicher Betrag beim Kauf und zwei Summen
// auf der Startseite. Felder: docs/datenmodell.md (wert, umsatz, einstellungen.standardWert, verlauf[].betrag).
// Den Betrag beim Kauf schreibt schrittErledigt() aus src/reihe.js, hier wird nur gelesen und gerechnet.
import { heute } from './modell.js';

/**
 * Liest einen Betrag, wie man ihn tippt: „1500“, „1.500“, „1.500,50“, „1500 €“, „1 500“.
 * Gibt eine Zahl >= 0 (auf Cent gerundet) zurück, null bei leerer Eingabe und NaN bei Unsinn.
 */
export function betragLesen(eingabe) {
  if (typeof eingabe === 'number') return Number.isFinite(eingabe) && eingabe >= 0 ? Math.round(eingabe * 100) / 100 : NaN;
  let s = String(eingabe ?? '').replace(/€|eur(o)?/gi, '').replace(/[\s  ']/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); // deutsch: 1.500,50
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 1.500 oder 12.000
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100) / 100;
}

const FORMAT_GANZ = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const FORMAT_CENT = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });

/** 1500 -> „1.500 €“, 99.5 -> „99,50 €“ */
export const euro = (n) => (Number.isInteger(n) ? FORMAT_GANZ : FORMAT_CENT).format(n || 0).replace(/ /g, ' ');

/** Betrag für ein Eingabefeld: 1500 -> „1.500“, 99.5 -> „99,5“, 0 -> „“ */
export const zahlText = (n) => (n > 0 ? new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n) : '');

const zahl = (n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** Der Betrag, den die Nutzerin einmal für alle Kontakte festlegt (0, solange keiner gesetzt ist). */
export const standardWert = (daten) => zahl(daten && daten.einstellungen && daten.einstellungen.standardWert);

/** Erwarteter Betrag eines Kontakts: eigener Wert, sonst der Standardwert. */
export const erwarteterWert = (daten, k) => zahl(k && k.wert) || standardWert(daten);

/** Setzt den Standardwert. Gibt false zurück, wenn die Eingabe kein Betrag ist; leer setzt ihn auf 0. */
export function standardWertSetzen(daten, eingabe) {
  const wert = betragLesen(eingabe);
  if (Number.isNaN(wert)) return false;
  daten.einstellungen = { ...(daten.einstellungen || {}), standardWert: wert ?? 0 };
  return true;
}

/**
 * Die Zahlen für die Startseite.
 * - abgeschlossen: Summe der Beträge aller Käufe im Monat von `datum` (aus dem verlauf), anzahlKaeufe
 * - offen: Summe der erwarteten Beträge aller Kontakte, die in der Reihe laufen (status aktiv), anzahlOffen
 * - ohneBetrag: Käufe in diesem Monat, bei denen kein Betrag eingetragen wurde
 */
export function umsatzZahlen(daten, datum = heute()) {
  const monat = datum.slice(0, 7);
  const kontakte = (daten && Array.isArray(daten.kontakte)) ? daten.kontakte : [];
  let abgeschlossen = 0, anzahlKaeufe = 0, ohneBetrag = 0, offen = 0, anzahlOffen = 0;
  for (const k of kontakte) {
    for (const v of Array.isArray(k.verlauf) ? k.verlauf : []) {
      if (v.ergebnis !== 'gekauft' || !String(v.datum).startsWith(monat)) continue;
      anzahlKaeufe++;
      if (typeof v.betrag === 'number') abgeschlossen += zahl(v.betrag); else ohneBetrag++;
    }
    if (k.status === 'aktiv') { anzahlOffen++; offen += erwarteterWert(daten, k); }
  }
  return { abgeschlossen: Math.round(abgeschlossen * 100) / 100, anzahlKaeufe, ohneBetrag, offen: Math.round(offen * 100) / 100, anzahlOffen };
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** HTML für die Umsatz-Leiste in der Heute-Ansicht (src/heute.js), mit Formular für den Standardwert. */
export function umsatzLeiste(daten, datum = heute()) {
  const z = umsatzZahlen(daten, datum);
  const std = standardWert(daten);
  const monat = MONAT[Number(datum.slice(5, 7)) - 1];
  const kaeufe = z.anzahlKaeufe === 1 ? '1 Kauf' : `${z.anzahlKaeufe} Käufe`;
  const ohne = z.ohneBetrag ? `, ${z.ohneBetrag} ohne Betrag` : '';
  const kontakte = (z.anzahlOffen === 1 ? '1 Kontakt' : `${z.anzahlOffen} Kontakte`) + (!z.offen && z.anzahlOffen ? ', noch ohne Betrag' : '');
  return `
    <section class="hd-umsatz" aria-label="Umsatz">
      <div class="hd-umsatz-zahl hd-umsatz-gewonnen"><span>Abgeschlossen im ${esc(monat)}</span><b>${esc(euro(z.abgeschlossen))}</b><small>${esc(kaeufe + ohne)}</small></div>
      <div class="hd-umsatz-zahl"><span>Offen in der Nachfass-Reihe</span><b>${esc(euro(z.offen))}</b><small>${esc(kontakte)}</small></div>
      <details class="hd-umsatz-einstellung"${std ? '' : ' data-leer'}>
        <summary>${std ? `Erwarteter Betrag je Kontakt: ${esc(euro(std))}` : 'Erwarteten Betrag je Kontakt festlegen'}</summary>
        <form class="hd-umsatz-form">
          <label class="hd-datumfeld">Betrag je Kontakt <input name="standardwert" inputmode="decimal" autocomplete="off" value="${esc(zahlText(std))}" placeholder="z. B. 1.500"> €</label>
          <button type="submit" class="hd-knopf">Speichern</button>
          <p class="hd-umsatz-hinweis">Gilt für alle Kontakte ohne eigenen Betrag. Einen eigenen Betrag gibst du beim Anlegen oder in der CSV-Spalte „Wert“ an.</p>
        </form>
      </details>
    </section>`;
}
