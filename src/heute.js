// Heute-Ansicht (Luca): der Startbildschirm. Zeigt, wer heute dran ist, und trägt Ergebnisse ein.
// Regeln: docs/datenmodell.md, Abschnitt „Wer heute dran ist“.
// Datum und Schritt nach einem Kontakt setzt nur Claudias schrittErledigt() (src/reihe.js),
// die Dream-100-Auswahl kommt aus Andys vorschlag() (src/dream100.js),
// KI-Entwürfe laufen über Christians Datenschleuse (src/schleuse.js).
import { laden, speichern, heute, plusTage, STANDARD_REIHE } from './modell.js';
import { aktuellerSchritt, inReiheAufnehmen, schrittErledigt } from './reihe.js';
import { vorschlag, testdatenVerschieben, dream100Ansicht } from './dream100.js';
import { schleuseOeffnen } from './schleuse.js';
import { betragLesen, erwarteterWert, euro, standardWertSetzen, umsatzLeiste, zahlText } from './umsatz.js';

// ---------------------------------------------------------------------------
// Logik ohne DOM (Tests: node tests/heute.test.mjs)
// ---------------------------------------------------------------------------

const nachName = (a, b) => String(a.name).localeCompare(String(b.name), 'de');
const reiheVon = (daten) => (daten && Array.isArray(daten.reihe) && daten.reihe.length ? daten.reihe : STANDARD_REIHE);

/** Tage von `von` bis `bis` (beides JJJJ-MM-TT), positiv wenn `bis` später liegt. */
export function tageZwischen(von, bis) {
  return Math.round((new Date(bis + 'T12:00:00') - new Date(von + 'T12:00:00')) / 86400000);
}

/**
 * Wer heute dran ist.
 * - ueberfaellig: aktiv und faellig vor heute, am längsten Überfälliges zuerst
 * - faellig: aktiv und heute fällig, nach Name
 * - dream100: höchstens dream100ProTag neue Wunschkunden (Andys vorschlag),
 *   dream100Erledigt: wie viele davon heute schon dran waren (ihr Platz bleibt belegt)
 * - erledigt: heute schon bearbeitet und nicht mehr offen (für den Fortschritt)
 */
export function heuteDran(daten, datum = heute()) {
  const d = { kontakte: [], einstellungen: { dream100ProTag: 5 }, ...daten };
  const aktiv = d.kontakte.filter((k) => k.status === 'aktiv' && k.faellig && k.faellig <= datum);
  const ueberfaellig = aktiv
    .filter((k) => k.faellig < datum)
    .sort((a, b) => (a.faellig === b.faellig ? nachName(a, b) : a.faellig < b.faellig ? -1 : 1));
  const faellig = aktiv.filter((k) => k.faellig === datum).sort(nachName);
  const d100 = vorschlag(d, datum);
  const dream100 = d100.offen;
  const offen = [...ueberfaellig, ...faellig, ...dream100];
  const offenIds = new Set(offen.map((k) => k.id));
  const erledigt = d.kontakte.filter((k) => !offenIds.has(k.id) && (k.verlauf || []).some((v) => v.datum === datum));
  return { ueberfaellig, faellig, dream100, dream100Erledigt: d100.erledigt.length, offen, erledigt };
}

/** Wie viele aktive Kontakte morgen und in den nächsten 7 Tagen fällig sind. */
export function demnaechst(daten, datum = heute()) {
  const morgen = plusTage(datum, 1);
  const bis = plusTage(datum, 7);
  const aktiv = ((daten && daten.kontakte) || []).filter((k) => k.status === 'aktiv' && k.faellig > datum);
  return {
    morgen: aktiv.filter((k) => k.faellig === morgen).length,
    woche: aktiv.filter((k) => k.faellig <= bis).length,
  };
}

/**
 * Ergebnis eintragen. Neue Kontakte (Dream-100) kommen vorher mit inReiheAufnehmen() in die Reihe,
 * danach setzt schrittErledigt() Schritt und Datum. Wirft schrittErledigt einen Fehler,
 * bleibt der Kontakt unverändert. Gibt den geänderten Kontakt zurück oder false.
 */
export function ergebnisEintragen(daten, id, ergebnis, optionen = {}) {
  const i = daten.kontakte.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const vorher = structuredClone(daten.kontakte[i]);
  const datum = optionen.datum || heute();
  try {
    if (daten.kontakte[i].status === 'neu') inReiheAufnehmen(daten.kontakte[i], datum);
    const k = schrittErledigt(daten, id, ergebnis, { ...optionen, datum });
    if (!k) daten.kontakte[i] = vorher;
    return k;
  } catch (fehler) {
    daten.kontakte[i] = vorher;
    throw fehler;
  }
}

/** „Diesmal nicht“ bei einer Absage: so viele Tage später meldet sich der Kontakt wieder. */
export const SPAETER_TAGE = 90;

/** Firma und Position für die Karte. Privatleute haben keine Firma, dann bleibt nur die Position. */
export function firmaZeile(k) {
  return [k.firma, k.position].map((x) => String(x ?? '').trim()).filter(Boolean).join(' · ');
}

/** Die jüngste Gesprächsnotiz aus dem Verlauf als { datum, notiz }, oder null. */
export function letzteNotiz(k) {
  const v = [...(k.verlauf || [])].reverse().find((x) => typeof x.notiz === 'string' && x.notiz.trim());
  return v ? { datum: v.datum, notiz: v.notiz.trim() } : null;
}

/** Sind nur Testkontakte gespeichert? Nur dann darf „Testdaten neu laden“ alles ersetzen. */
export function nurTestdaten(daten, testIds) {
  return !!testIds && Array.isArray(daten?.kontakte) && daten.kontakte.every((k) => testIds.has(k.id));
}

/** Text für den Hauptknopf: bei Anrufen „Nicht erreicht“, bei Nachrichten „Gesendet“. */
export function knopfText(schrittName = '') {
  if (/anruf/i.test(schrittName)) return 'Nicht erreicht';
  if (/whatsapp|nachricht|mail|schreib|linkedin/i.test(schrittName)) return 'Gesendet';
  return 'Erledigt';
}

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** 2026-12-04 -> „Fr, 04.12.“ */
export function datumKurz(datum) {
  const [, m, t] = datum.split('-');
  return `${WOCHENTAG[new Date(datum + 'T12:00:00').getDay()]}, ${t}.${m}.`;
}

/** Wann ist der Kontakt dran, aus Sicht von heute. */
export function wannText(faellig, datum = heute()) {
  const tage = tageZwischen(faellig, datum);
  if (tage > 0) return tage === 1 ? 'seit 1 Tag überfällig' : `seit ${tage} Tagen überfällig`;
  if (tage === 0) return 'heute';
  if (tage === -1) return 'morgen';
  return `am ${datumKurz(faellig)}`;
}

const ERGEBNIS_TEXT = {
  gesendet: 'ohne Antwort', antwort: 'meldet sich später', termin: 'Termin', gekauft: 'gekauft', absage: 'Absage',
};

/** Rückmeldung nach dem Eintragen, z. B. „Marco Keller: weiter mit „WhatsApp schreiben“ morgen“ */
export function rueckmeldung(daten, k, ergebnis, datum = heute()) {
  if (k.status === 'gewonnen') return `${k.name} hat gekauft${typeof k.umsatz === 'number' ? ` (${euro(k.umsatz)})` : ''}. Glückwunsch!`;
  if (k.status === 'verloren') return `${k.name}: Absage eingetragen.`;
  if (k.status === 'pausiert') return `${k.name}: Reihe zu Ende, Kontakt pausiert.`;
  if (ergebnis === 'termin') return `${k.name}: Termin ${wannText(k.faellig, datum)} eingetragen`;
  const s = aktuellerSchritt(daten, k);
  return `${k.name}: weiter mit „${s ? s.name : 'Nachfassen'}“ ${wannText(k.faellig, datum)}`;
}

// ---------------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------------

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DATUM_LANG = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };

/** Nur echte https-Links werden klickbar (Importdateien könnten z. B. „javascript:“ enthalten). */
export const sichererLink = (url) => typeof url === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(url.trim());

function schrittEtikett(daten, k) {
  const s = aktuellerSchritt(daten, k);
  if (!s) return '';
  const anzahl = reiheVon(daten).length;
  const wo = s.wiedervorlage && (k.verlauf || []).some((v) => v.schritt === s.index) ? 'Wiedervorlage' : `Schritt ${s.index + 1} von ${anzahl}`;
  return `${wo} · ${s.name}`;
}

function zuletzt(daten, k) {
  const verlauf = k.verlauf || [];
  const v = verlauf[verlauf.length - 1];
  if (!v) return '';
  const name = reiheVon(daten)[v.schritt]?.name ?? `Schritt ${v.schritt + 1}`;
  return `Zuletzt ${datumKurz(v.datum)}: ${name}, ${ERGEBNIS_TEXT[v.ergebnis] || v.ergebnis}`;
}

function karte(daten, k, art, datum) {
  const s = aktuellerSchritt(daten, k);
  const schrittName = s ? s.name : '';
  const etiketten = [
    art === 'ueberfaellig' && `<span class="hd-etikett hd-etikett-rot">${esc(wannText(k.faellig, datum))}</span>`,
    art === 'dream100' && '<span class="hd-etikett hd-etikett-gold">★ Dream-100, neu</span>',
    `<span class="hd-etikett">${esc(schrittEtikett(daten, k))}</span>`,
    k.quelle && `<span class="hd-etikett hd-etikett-leise">${esc(k.quelle)}</span>`,
  ].filter(Boolean).join('');
  const wege = [
    k.telefon && `<a href="tel:${esc(String(k.telefon).replace(/[^\d+]/g, ''))}" class="hd-tel">${esc(k.telefon)}</a>`,
    k.email && `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`,
    sichererLink(k.linkedin) && `<a href="${esc(k.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`,
  ].filter(Boolean).join('');
  const letzte = zuletzt(daten, k);
  const erreichtText = /anruf/i.test(schrittName) ? 'Erreicht' : 'Antwort kam';
  const vorschlagDatum = plusTage(datum, 7);
  const spaeterDatum = plusTage(datum, SPAETER_TAGE);
  const erwartet = erwarteterWert(daten, k);
  const firma = firmaZeile(k);
  const gespraech = letzteNotiz(k);

  return `
    <article class="hd-karte hd-karte-${art}" data-id="${esc(k.id)}">
      <div class="hd-karte-inhalt">
        <h3 class="hd-name">${esc(k.name)}</h3>
        ${firma ? `<p class="hd-firma">${esc(firma)}</p>` : ''}
        <div class="hd-etiketten">${etiketten}</div>
        ${wege ? `<p class="hd-wege">${wege}</p>` : ''}
        ${k.notiz ? `<p class="hd-notiz">${esc(k.notiz)}</p>` : ''}
        ${letzte ? `<p class="hd-zuletzt">${esc(letzte)}</p>` : ''}
        ${gespraech ? `<p class="hd-gespraech"><span>Notiz vom ${esc(datumKurz(gespraech.datum))}:</span> ${esc(gespraech.notiz)}</p>` : ''}
      </div>
      <div class="hd-aktionen">
        <button type="button" class="hd-knopf hd-haupt" data-aktion="gesendet">${esc(knopfText(schrittName))}</button>
        <button type="button" class="hd-knopf" data-aktion="erreicht" aria-expanded="false">${erreichtText} …</button>
        <button type="button" class="hd-knopf hd-leise-knopf" data-aktion="ki" title="Entwurf über die Datenschleuse, die KI sieht nur Platzhalter">Text mit KI</button>
      </div>
      <div class="hd-erreicht" hidden>
        <label class="hd-notizfeld"><span>Notiz zum Gespräch <small>(freiwillig)</small></span>
          <textarea class="hd-notiz-wahl" rows="2" maxlength="500" placeholder="z. B. Hat Interesse, nach den Ferien nochmal anrufen"></textarea>
        </label>
        <div class="hd-erreicht-zeile">
          <label class="hd-datumfeld">Datum <input type="date" class="hd-datum-wahl" value="${vorschlagDatum}" min="${datum}"></label>
          <button type="button" class="hd-knopf" data-aktion="antwort">Später nachfassen</button>
          <button type="button" class="hd-knopf" data-aktion="termin">Termin vereinbart</button>
        </div>
        <div class="hd-erreicht-zeile">
          <label class="hd-datumfeld">Betrag <input class="hd-betrag-wahl" inputmode="decimal" autocomplete="off" size="8" value="${esc(zahlText(erwartet))}" placeholder="z. B. 1.500"> €</label>
          <button type="button" class="hd-knopf hd-gewonnen" data-aktion="gekauft">Gekauft</button>
          <button type="button" class="hd-knopf hd-verloren" data-aktion="absage" aria-expanded="false">Absage …</button>
        </div>
        <div class="hd-absage-frage" hidden>
          <p>Kontakt endgültig beenden? Er taucht dann nicht mehr in „Heute“ auf.</p>
          <div class="hd-erreicht-zeile">
            <button type="button" class="hd-knopf" data-aktion="diesmal-nicht">Diesmal nicht: am ${esc(datumKurz(spaeterDatum))} wieder melden</button>
            <button type="button" class="hd-knopf hd-verloren" data-aktion="absage-ja">Ja, endgültig beenden</button>
          </div>
        </div>
      </div>
    </article>`;
}

function abschnitt(titel, anzahlText, inhalt, klasse = '') {
  return `
    <section class="hd-abschnitt ${klasse}">
      <h2 class="hd-abschnitt-titel">${esc(titel)} <span class="hd-anzahl">${esc(anzahlText)}</span></h2>
      <div class="hd-karten">${inhalt}</div>
    </section>`;
}

/**
 * Rendert die Heute-Ansicht in `container`. Liest bei jedem Zeichnen frisch aus dem Speicher,
 * damit Änderungen aus anderen Ansichten (z. B. Dream-100) sofort stimmen.
 * optionen: { testdatenUrl, testdatenReferenz, zuKontakten() }
 */
export function heuteAnsicht(container, { testdatenUrl = null, testdatenReferenz = null, zuKontakten = null } = {}) {
  let rueckgaengig = null;
  let toastZeit = null;
  let ersetzenBestaetigen = false;

  container.innerHTML = '<div class="hd"><div class="hd-inhalt"></div><div class="hd-toast" role="status" aria-live="polite" hidden></div></div>';
  const inhalt = container.querySelector('.hd-inhalt');
  const toastEl = container.querySelector('.hd-toast');

  function toast(text, rueck = null, dauer = 8000) {
    rueckgaengig = rueck;
    toastEl.innerHTML = `<span>${esc(text)}</span>${rueck ? '<button type="button" data-aktion="rueckgaengig">Rückgängig</button>' : ''}`;
    toastEl.hidden = false;
    clearTimeout(toastZeit);
    toastZeit = setTimeout(() => { toastEl.hidden = true; rueckgaengig = null; }, dauer);
  }

  function zeichnen() {
    let daten;
    try {
      daten = laden();
      if (!daten || !Array.isArray(daten.kontakte)) throw new Error('kein gültiges Datenobjekt');
    } catch {
      document.title = 'Heute dran';
      inhalt.innerHTML = `
        <section class="hd-leer">
          <h2>Gespeicherte Daten lassen sich nicht lesen</h2>
          <p>Der Speicher in diesem Browser ist beschädigt, die App kann ihn nicht lesen. Ersetzen löscht ihn endgültig.</p>
          ${testdatenUrl ? '<div class="hd-knopfreihe"><button type="button" class="hd-knopf" data-aktion="testdaten">' + (ersetzenBestaetigen ? 'Wirklich ersetzen? Nochmal klicken' : 'Speicher durch Testdaten ersetzen') + '</button></div>' : ''}
        </section>`;
      return;
    }
    const datum = heute();
    const h = heuteDran(daten, datum);
    const gesamt = h.offen.length + h.erledigt.length;
    const bald = demnaechst(daten, datum);
    const datumText = new Date(datum + 'T12:00:00').toLocaleDateString('de-DE', DATUM_LANG);
    if (!container.hidden) document.title = h.offen.length ? `(${h.offen.length}) Heute dran` : 'Heute dran';

    let html = `
      <header class="hd-kopf">
        <div>
          <p class="hd-heute">${esc(datumText)}</p>
          <h1 class="hd-titel">Heute dran</h1>
        </div>
        ${gesamt ? `
        <div class="hd-stand" aria-label="Fortschritt heute">
          <p><strong>${h.erledigt.length}</strong> von ${gesamt} erledigt</p>
          <div class="hd-balken"><div style="width:${Math.round((100 * h.erledigt.length) / gesamt)}%"></div></div>
        </div>` : ''}
      </header>`;

    if (gesamt) {
      html += `
        <ul class="hd-zahlen" aria-label="Überblick">
          <li class="${h.ueberfaellig.length ? 'hd-zahl-rot' : ''}"><b>${h.ueberfaellig.length}</b> überfällig</li>
          <li><b>${h.faellig.length}</b> heute fällig</li>
          <li><b>${h.dream100.length}</b> Dream-100</li>
        </ul>`;
    }
    if (daten.kontakte.length) html += umsatzLeiste(daten, datum);

    if (!daten.kontakte.length) {
      html += `
        <section class="hd-leer">
          <h2>Noch keine Kontakte</h2>
          <p>Lade die Testdaten, um alles auszuprobieren, oder trag deine ersten Kontakte ein.</p>
          <div class="hd-knopfreihe">
            ${testdatenUrl ? '<button type="button" class="hd-knopf hd-haupt" data-aktion="testdaten">Testdaten laden</button>' : ''}
            ${zuKontakten ? '<button type="button" class="hd-knopf" data-aktion="kontakte">Kontakte hinzufügen</button>' : ''}
          </div>
        </section>`;
    } else if (!h.offen.length) {
      html += `
        <section class="hd-leer hd-fertig">
          <h2>Alles erledigt für heute</h2>
          <p>Morgen ${bald.morgen === 1 ? 'ist 1 Kontakt' : `sind ${bald.morgen} Kontakte`} dran, in den nächsten 7 Tagen ${bald.woche}.</p>
        </section>`;
    }

    if (h.ueberfaellig.length) {
      html += abschnitt('Überfällig', h.ueberfaellig.length, h.ueberfaellig.map((k) => karte(daten, k, 'ueberfaellig', datum)).join(''), 'hd-abschnitt-rot');
    }
    if (h.faellig.length) {
      html += abschnitt('Heute fällig', h.faellig.length, h.faellig.map((k) => karte(daten, k, 'faellig', datum)).join(''));
    }
    if (h.dream100.length) {
      const d100Text = h.dream100Erledigt ? `${h.dream100.length} offen, ${h.dream100Erledigt} erledigt` : String(h.dream100.length);
      html += abschnitt('Dream-100 für heute', d100Text, h.dream100.map((k) => karte(daten, k, 'dream100', datum)).join(''), 'hd-abschnitt-gold');
    }
    if (h.erledigt.length) {
      html += `
        <details class="hd-erledigt">
          <summary>Heute erledigt <span class="hd-anzahl">${h.erledigt.length}</span></summary>
          <ul>${h.erledigt.map((k) => `<li><strong>${esc(k.name)}</strong> <span>${esc(zuletzt(daten, k).replace(/^Zuletzt [^:]+: /, ''))}</span></li>`).join('')}</ul>
        </details>`;
    }

    if (daten.kontakte.length) {
      html += `
        <footer class="hd-fuss">
          <p>Demnächst: morgen ${bald.morgen}, nächste 7 Tage ${bald.woche}</p>
          ${testdatenUrl && nurTestdaten(daten, testIds) ? `<button type="button" class="hd-link" data-aktion="testdaten">${ersetzenBestaetigen ? 'Wirklich? Alle Einträge in den Testdaten gehen verloren' : 'Testdaten neu laden'}</button>` : ''}
        </footer>`;
    }
    inhalt.innerHTML = html;
  }

  // Ein Ergebnis für eine Karte eintragen, mit Rückgängig über eine Kopie des Kontakts.
  // Nach dem Neuzeichnen den Fokus an dieselbe Stelle der Liste setzen, also auf den nächsten Kontakt.
  function fokusNach(platz) {
    const karten = inhalt.querySelectorAll('.hd-karte');
    const ziel = karten[Math.min(platz, karten.length - 1)];
    const knopf = ziel ? ziel.querySelector('.hd-haupt') : inhalt.querySelector('h1, h2');
    if (knopf) { if (!ziel) knopf.tabIndex = -1; knopf.focus({ preventScroll: true }); }
  }

  function eintragen(id, ergebnis, optionen = {}) {
    const platz = [...inhalt.querySelectorAll('.hd-karte')].findIndex((el) => el.dataset.id === id);
    const daten = laden();
    const vorher = structuredClone(daten.kontakte.find((k) => k.id === id));
    let k;
    try {
      k = ergebnisEintragen(daten, id, ergebnis, optionen);
    } catch (fehler) {
      toast(fehler.message);
      return;
    }
    if (!k) { toast('Dieser Kontakt ist schon abgeschlossen.'); zeichnen(); return; }
    speichern(daten);
    zeichnen();
    fokusNach(Math.max(0, platz));
    toast(rueckmeldung(daten, k, ergebnis), () => {
      const d = laden();
      const i = d.kontakte.findIndex((x) => x.id === id);
      if (i >= 0) { d.kontakte[i] = vorher; speichern(d); zeichnen(); }
    }, ['gekauft', 'absage'].includes(ergebnis) ? 15000 : 8000);
  }

  // IDs der Testkontakte: Nur solange ausschließlich sie gespeichert sind, gibt es „Testdaten neu laden“.
  let testIds = null;
  function testIdsMerken(roh) { testIds = new Set((roh.kontakte || []).map((k) => k.id)); }
  if (testdatenUrl) {
    fetch(testdatenUrl).then((r) => r.json()).then((roh) => { testIdsMerken(roh); zeichnen(); }).catch(() => {});
  }

  async function testdatenLaden() {
    try {
      const roh = await (await fetch(testdatenUrl)).json();
      testIdsMerken(roh);
      speichern(testdatenReferenz ? testdatenVerschieben(roh, testdatenReferenz) : roh);
      ersetzenBestaetigen = false;
      zeichnen();
      toast(`${roh.kontakte.length} Testkontakte geladen, Datum auf heute geschoben.`);
    } catch {
      toast('Testdaten konnten nicht geladen werden. Läuft der lokale Server?');
    }
  }

  container.addEventListener('click', (e) => {
    const knopf = e.target.closest('[data-aktion]');
    if (!knopf) return;
    const aktion = knopf.dataset.aktion;
    const kartenEl = knopf.closest('.hd-karte');
    const id = kartenEl && kartenEl.dataset.id;
    const notizText = () => (kartenEl ? kartenEl.querySelector('.hd-notiz-wahl')?.value.trim() ?? '' : '');
    const mitNotiz = (optionen) => (notizText() ? { ...optionen, notiz: notizText() } : optionen);

    if (aktion === 'rueckgaengig') {
      const r = rueckgaengig;
      toastEl.hidden = true; rueckgaengig = null;
      if (r) r();
    } else if (aktion === 'testdaten') {
      let gespeichert = null;
      try { gespeichert = laden(); } catch { /* kaputter Speicher: unten erst nachfragen */ }
      const anzahl = gespeichert ? gespeichert.kontakte.length : 1;
      if (gespeichert && anzahl && !nurTestdaten(gespeichert, testIds)) {
        // Eigene Kontakte werden nie durch Testdaten ersetzt (keine Sicherung, alles wäre weg).
        toast('Hier sind eigene Kontakte gespeichert. Testdaten würden sie löschen, deshalb geht das nicht.');
        zeichnen();
        return;
      }
      if (anzahl && !ersetzenBestaetigen) {
        ersetzenBestaetigen = true;
        zeichnen();
        setTimeout(() => { if (ersetzenBestaetigen) { ersetzenBestaetigen = false; zeichnen(); } }, 5000);
      } else {
        testdatenLaden();
      }
    } else if (aktion === 'kontakte') {
      zuKontakten && zuKontakten();
    } else if (aktion === 'erreicht') {
      const feld = kartenEl.querySelector('.hd-erreicht');
      feld.hidden = !feld.hidden;
      knopf.setAttribute('aria-expanded', String(!feld.hidden));
      if (!feld.hidden) feld.querySelector('textarea, input').focus();
    } else if (aktion === 'ki') {
      const daten = laden();
      const k = daten.kontakte.find((x) => x.id === id);
      if (!k) return;
      schleuseOeffnen(k, reiheVon(daten), {
        beiFreigabe: () => toast('Text ist kopiert. Jetzt selbst in WhatsApp oder Mail einfügen und senden, dann hier „Gesendet“ klicken.'),
      });
    } else if (aktion === 'antwort' || aktion === 'termin') {
      const wahl = kartenEl.querySelector('.hd-datum-wahl').value;
      if (!wahl) { toast('Bitte zuerst ein Datum wählen.'); return; }
      eintragen(id, aktion, mitNotiz({ naechstesDatum: wahl }));
    } else if (aktion === 'gekauft') {
      const betrag = betragLesen(kartenEl.querySelector('.hd-betrag-wahl').value);
      if (Number.isNaN(betrag)) { toast('Bitte den Betrag als Zahl eingeben, z. B. 1.500 oder 1.500,50.'); return; }
      eintragen(id, aktion, mitNotiz(betrag === null ? {} : { betrag }));
    } else if (aktion === 'gesendet') {
      eintragen(id, aktion, mitNotiz({}));
    } else if (aktion === 'absage') {
      // Erst nachfragen: ein Nein heißt oft nur „diesmal nicht“.
      const frage = kartenEl.querySelector('.hd-absage-frage');
      frage.hidden = !frage.hidden;
      knopf.setAttribute('aria-expanded', String(!frage.hidden));
      if (!frage.hidden) frage.querySelector('button').focus();
    } else if (aktion === 'diesmal-nicht') {
      eintragen(id, 'antwort', {
        naechstesDatum: plusTage(heute(), SPAETER_TAGE),
        notiz: notizText() || 'Diesmal nicht, später wieder melden',
      });
    } else if (aktion === 'absage-ja') {
      eintragen(id, 'absage', mitNotiz({}));
    }
  });

  // Erwarteten Betrag je Kontakt (Standardbetrag) aus der Umsatz-Leiste speichern.
  container.addEventListener('submit', (e) => {
    const form = e.target.closest('.hd-umsatz-form');
    if (!form) return;
    e.preventDefault();
    const daten = laden();
    if (!standardWertSetzen(daten, form.elements.standardwert.value)) {
      toast('Bitte den Betrag als Zahl eingeben, z. B. 1.500.');
      return;
    }
    speichern(daten);
    zeichnen();
    const wert = daten.einstellungen.standardWert;
    toast(wert ? `Erwarteter Betrag je Kontakt: ${euro(wert)}` : 'Erwarteter Betrag gelöscht.');
  });

  // Bleibt die App über Nacht offen, stimmt „heute“ beim Zurückkommen wieder. Änderungen aus einem
  // anderen Tab erscheinen sofort.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !container.hidden) zeichnen(); });
  window.addEventListener('storage', () => { if (!container.hidden) zeichnen(); });

  zeichnen();
  return { zeichnen };
}

// ---------------------------------------------------------------------------
// Start: Reiter „Heute“ und „Kontakte“ (Andys Dream-100-Ansicht mit Liste und Import)
// ---------------------------------------------------------------------------

export function starten({ testdatenUrl = null, testdatenReferenz = null } = {}) {
  const heuteEl = document.getElementById('ansicht-heute');
  const kontakteEl = document.getElementById('ansicht-kontakte');
  const reiter = [...document.querySelectorAll('[data-reiter]')];

  function zeigen(name) {
    reiter.forEach((r) => r.setAttribute('aria-current', r.dataset.reiter === name ? 'page' : 'false'));
    heuteEl.hidden = name !== 'heute';
    kontakteEl.hidden = name !== 'kontakte';
    window.scrollTo(0, 0);
    if (name === 'kontakte') {
      document.title = 'Kontakte · Heute dran';
      // Frisches Element, damit die Ansicht die aktuellen Daten lädt und keine alten Listener behält.
      const neu = document.createElement('div');
      kontakteEl.replaceChildren(neu);
      dream100Ansicht(neu, { testdatenUrl, testdatenReferenz });
    } else {
      ansicht.zeichnen();
    }
  }

  const ansicht = heuteAnsicht(heuteEl, { testdatenUrl, testdatenReferenz, zuKontakten: () => { location.hash = 'kontakte'; } });
  const ausHash = () => zeigen(location.hash === '#kontakte' ? 'kontakte' : 'heute');
  window.addEventListener('hashchange', ausHash);
  ausHash();
  document.documentElement.classList.add('hd-bereit');
}
