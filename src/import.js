// Import: CSV-Datei, eingefügte Mail, Lead-Datei (JSON). Felder: docs/datenmodell.md
// Alle Wege laufen über neuerKontakt() und pruefen(). Nichts wird automatisch gespeichert.
import { heute } from './modell.js';
import { inReiheAufnehmen } from './reihe.js';
import { betragLesen } from './umsatz.js';

const text = (v) => (v === null || v === undefined ? '' : String(v).trim());
const janein = (v) => typeof v === 'boolean' ? v : ['true', 'ja', 'yes', '1', 'x', 'wahr'].includes(text(v).toLowerCase());

// Nur echte https-Links, damit aus einer CSV oder Lead-Datei kein «javascript:» als Link landet.
export const sichererLink = (url) => (/^https:\/\/[^\s"'<>]+$/i.test(text(url)) ? text(url) : '');

// Macht aus Rohdaten einen neuen Kontakt im Format des Datenmodells.
// Ohne Dream-100-Stern kommt der Kontakt sofort in die Nachfass-Reihe (Claudias inReiheAufnehmen),
// mit Stern bleibt er «neu» und wartet auf einen der Tagesplätze.
export function neuerKontakt(roh) {
  const name = text(roh.name) || [text(roh.vorname), text(roh.nachname)].filter(Boolean).join(' ');
  const k = {
    id: crypto.randomUUID(),
    name,
    firma: text(roh.firma),
    position: text(roh.position),
    email: text(roh.email).toLowerCase(),
    telefon: text(roh.telefon),
    linkedin: sichererLink(roh.linkedin),
    quelle: text(roh.quelle),
    status: 'neu',
    schritt: 0,
    faellig: '',
    dream100: janein(roh.dream100),
    notiz: text(roh.notiz),
    erstellt: heute(),
    verlauf: [],
  };
  // Erwarteter Betrag (Umsatz-Anzeige): nur wenn angegeben, sonst gilt der Standardbetrag.
  // Unlesbares bleibt als NaN stehen, damit pruefen() es meldet und nichts still verloren geht.
  const wert = betragLesen(roh.wert);
  if (Number.isNaN(wert) || wert > 0) k.wert = wert;
  if (!k.dream100) inReiheAufnehmen(k, k.erstellt);
  return k;
}

export function pruefen(k) {
  const fehler = [];
  if (!k.name) fehler.push('Name fehlt');
  if (k.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k.email)) fehler.push('E-Mail ungültig');
  if (Number.isNaN(k.wert)) fehler.push('Erwarteter Betrag ist keine Zahl');
  return fehler;
}

// Gleiche E-Mail, oder ohne E-Mail gleicher Name bei gleicher Firma (ohne Firma: gleicher Name, auch ohne Firma).
export function findeDublette(k, bestand) {
  const gleich = (a, b) => a.toLowerCase() === b.toLowerCase();
  return bestand.find((b) => (k.email && b.email && gleich(b.email, k.email))
    || (!k.email && gleich(b.name, k.name) && gleich(b.firma, k.firma))) || null;
}

// Prüft eine Liste von Rohdaten gegen den Bestand. Ändert den Bestand nicht.
function aufnehmen(rohListe, bestand, zeilenVersatz) {
  const ergebnis = { kontakte: [], fehler: [], dubletten: [] };
  const gesehen = bestand.slice();
  rohListe.forEach((roh, i) => {
    const k = neuerKontakt(roh);
    const zeile = i + zeilenVersatz;
    const fehler = pruefen(k);
    const dublette = findeDublette(k, gesehen);
    if (fehler.length) ergebnis.fehler.push({ zeile, meldung: fehler.join(', ') });
    else if (dublette) ergebnis.dubletten.push({ zeile, kontakt: k, vorhanden: dublette });
    else { ergebnis.kontakte.push(k); gesehen.push(k); }
  });
  return ergebnis;
}

// ---------- CSV ----------

// Spaltenname (klein, ohne Sonderzeichen) -> Feld
const SPALTEN = {
  name: 'name', vollername: 'name', fullname: 'name', kontakt: 'name', ansprechpartner: 'name',
  vorname: 'vorname', firstname: 'vorname', givenname: 'vorname',
  nachname: 'nachname', lastname: 'nachname', surname: 'nachname', familienname: 'nachname',
  firma: 'firma', unternehmen: 'firma', company: 'firma', organisation: 'firma', organization: 'firma',
  position: 'position', funktion: 'position', titel: 'position', title: 'position', jobtitle: 'position', rolle: 'position',
  email: 'email', mail: 'email', emailadresse: 'email', emailaddress: 'email',
  telefon: 'telefon', tel: 'telefon', phone: 'telefon', mobile: 'telefon', mobil: 'telefon', telefonnummer: 'telefon',
  linkedin: 'linkedin', linkedinurl: 'linkedin', linkedinprofil: 'linkedin',
  dream100: 'dream100', wunschkunde: 'dream100',
  quelle: 'quelle', herkunft: 'quelle', source: 'quelle', kanal: 'quelle',
  notiz: 'notiz', notizen: 'notiz', notes: 'notiz', bemerkung: 'notiz',
  wert: 'wert', erwarteterbetrag: 'wert', erwartet: 'wert', betrag: 'wert', auftragswert: 'wert', value: 'wert',
};
const spaltenSchluessel = (kopf) => kopf.toLowerCase()
  .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/[^a-z0-9]/g, '');

export function erkenneTrenner(ersteZeile) {
  const anzahl = (z) => ersteZeile.split(z).length - 1;
  const [bester] = [';', ',', '\t'].map((z) => [z, anzahl(z)]).sort((a, b) => b[1] - a[1]);
  return bester[1] > 0 ? bester[0] : ';';
}

// Zerlegt CSV in Zeilen und Felder. Anführungszeichen und Zeilenumbrüche darin sind erlaubt.
export function csvZerlegen(inhalt, trenner) {
  const zeilen = [];
  let zeile = [], feld = '', inZitat = false;
  for (let i = 0; i < inhalt.length; i++) {
    const c = inhalt[i];
    if (inZitat) {
      if (c === '"' && inhalt[i + 1] === '"') { feld += '"'; i++; }
      else if (c === '"') inZitat = false;
      else feld += c;
    } else if (c === '"') inZitat = true;
    else if (c === trenner) { zeile.push(feld); feld = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && inhalt[i + 1] === '\n') i++;
      zeile.push(feld); zeilen.push(zeile); zeile = []; feld = '';
    } else feld += c;
  }
  if (feld !== '' || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
  return zeilen.filter((z) => z.some((f) => f.trim() !== ''));
}

// Liefert { kontakte, fehler, dubletten, unbekannteSpalten }.
export function csvLesen(inhalt, { alleDream100 = false, bestand = [] } = {}) {
  inhalt = inhalt.replace(/^﻿/, '');
  const zeilen = csvZerlegen(inhalt, erkenneTrenner(inhalt.split(/\r?\n/)[0] || ''));
  if (zeilen.length < 2) {
    return { kontakte: [], dubletten: [], unbekannteSpalten: [],
      fehler: [{ zeile: 1, meldung: 'Keine Datenzeilen gefunden (erste Zeile muss die Spaltennamen enthalten).' }] };
  }
  const unbekannteSpalten = [];
  const felder = zeilen[0].map((kopf) => {
    const f = SPALTEN[spaltenSchluessel(kopf)];
    if (!f && kopf.trim()) unbekannteSpalten.push(kopf.trim());
    return f || null;
  });
  const rohListe = zeilen.slice(1).map((werte) => {
    const roh = {};
    felder.forEach((f, s) => { if (f) roh[f] = (werte[s] || '').trim(); });
    if (alleDream100) roh.dream100 = true;
    return roh;
  });
  return Object.assign(aufnehmen(rohListe, bestand, 2), { unbekannteSpalten });
}

// ---------- Lead-Datei (JSON) ----------
// Liste von Kontakten oder { "kontakte": [...] }. Gedacht für einen späteren automatischen Import.
export function leadDateiLesen(inhalt, bestand = []) {
  let daten;
  try { daten = JSON.parse(inhalt); } catch {
    return { kontakte: [], dubletten: [], fehler: [{ zeile: 1, meldung: 'Keine gültige JSON-Datei.' }] };
  }
  const liste = Array.isArray(daten) ? daten : (daten.kontakte || []);
  return aufnehmen(liste, bestand, 1);
}

// ---------- Mail einfügen ----------
// Heuristik: liest aus einer Anfrage-Mail einen Kontaktvorschlag. Ergebnis immer prüfen lassen.
const FREEMAIL = ['gmail', 'googlemail', 'gmx', 'bluewin', 'hotmail', 'outlook', 'live', 'yahoo',
  'icloud', 'me', 'web', 'hispeed', 'sunrise', 'proton', 'protonmail', 't-online', 'msn', 'aol'];
const GRUSS = /^(mit\s+)?(freundlichen?|beste[n]?|liebe[n]?|herzliche[n]?|viele|sonnige)?\s*gr(ü|ue|u)(ss|ß)(e|en)?\b|^gruss\b|^(best|kind|warm)\s+regards|^regards|^cheers|^lg\b|^mfg\b|^merci\b|^danke\b|^vielen dank/i;
const RECHTSFORM = /\b(AG|GmbH|SA|Sàrl|Sarl|KG|OHG|e\.?K\.?|Inc\.?|Ltd\.?|LLC|Genossenschaft|Stiftung|Verein)\b/;
const POSITIONSWORT = /(geschäftsführ|inhaber|leiter|leitung|head|manager|ceo|cfo|coo|cto|direktor|einkauf|marketing|vertrieb|verkauf|assistenz|sekretariat|projekt|verwaltung|owner|partner)/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const TELEFON = /(?:\+|00)\d{2}[\s\d/().-]{7,}\d|0\d{1,3}[\s/.-]?\d{2,4}[\s/.-]?\d{2}[\s/.-]?\d{2,4}/g;
const LINKEDIN = /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/i;

function nameSaeubern(voll) {
  voll = voll.replace(/["'<>]/g, '').replace(/\s+/g, ' ').trim();
  if (voll.includes(',')) { // «Muster, Max»
    const [nach, vor] = voll.split(',').map((s) => s.trim());
    return [vor, nach].filter(Boolean).join(' ');
  }
  return voll;
}

function firmaAusDomain(email) {
  const teile = (email.split('@')[1] || '').toLowerCase().split('.');
  if (teile.length < 2) return '';
  const kern = teile[teile.length - 2];
  if (FREEMAIL.includes(kern)) return '';
  return kern.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function mailAuslesen(inhalt) {
  const zeilen = inhalt.replace(/\r/g, '').split('\n').map((z) => z.trim());
  const v = { name: '', firma: '', position: '', email: '', telefon: '', linkedin: '', notiz: '' };

  // 1. Absenderzeile «Von: Max Muster <max@firma.example>»
  const von = zeilen.find((z) => /^(von|from|absender)\s*:/i.test(z));
  if (von) {
    const teil = von.replace(/^[^:]+:\s*/, '');
    const m = teil.match(EMAIL);
    if (m) v.email = m[0].toLowerCase();
    const name = teil.replace(EMAIL, '').replace(/[<>()[\]]/g, '').trim();
    if (name && !name.includes('@')) v.name = nameSaeubern(name);
  }

  // 2. Signatur nach der Grussformel
  const grussIdx = zeilen.findIndex((z) => GRUSS.test(z));
  if (grussIdx >= 0) {
    const sig = zeilen.slice(grussIdx + 1).filter((z) => z && !/^[-_=*]{2,}$/.test(z)).slice(0, 6);
    if (sig[0] && !v.name && !/@|\d/.test(sig[0]) && sig[0].split(' ').length <= 4) v.name = nameSaeubern(sig[0]);
    sig.slice(1).forEach((z) => {
      if (!v.firma && RECHTSFORM.test(z) && !/@/.test(z)) v.firma = z.replace(/^(firma|company)\s*:\s*/i, '');
      else if (!v.position && POSITIONSWORT.test(z) && !/@|\d{3}|linkedin/i.test(z) && z.length < 60) v.position = z;
    });
  }

  // 3. Rückfallwege über den ganzen Text
  if (!v.email) v.email = ((inhalt.match(EMAIL) || [])[0] || '').toLowerCase();
  if (!v.firma) {
    const zeile = zeilen.find((z) => RECHTSFORM.test(z) && z.length < 60 && !/@/.test(z));
    v.firma = zeile || (v.email ? firmaAusDomain(v.email) : '');
  }
  const tel = (inhalt.match(TELEFON) || []).find((t) => t.replace(/\D/g, '').length >= 9);
  if (tel) v.telefon = tel.trim();
  const li = inhalt.match(LINKEDIN);
  if (li) v.linkedin = li[0];

  const betreff = zeilen.find((z) => /^(betreff|subject)\s*:/i.test(z));
  if (betreff) v.notiz = 'Mail-Anfrage: ' + betreff.replace(/^[^:]+:\s*/, '');
  return v;
}
