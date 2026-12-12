// Datenschleuse (Christian). Die KI sieht nur Platzhalter, nie echte Kontaktdaten.
// Ablauf: Auftrag bauen -> kopieren -> Antwort einfügen -> echte Daten lokal einsetzen
// -> Mensch klickt „Freigeben“. Felder: docs/datenmodell.md
//
// Ohne DOM nutzbar (Tests mit Node): schwaerzen, auftragBauen, lecksFinden, einsetzen.
// Für die Oberfläche: schleuseOeffnen(kontakt, reihe, { beiFreigabe }).

// Feld im Kontakt -> Platzhalter. VORNAME wird aus `name` abgeleitet (für die Anrede).
const FELDER = [
  ['name', 'NAME'],
  ['firma', 'FIRMA'],
  ['position', 'POSITION'],
  ['email', 'EMAIL'],
  ['telefon', 'TELEFON'],
  ['linkedin', 'LINKEDIN'],
];

// Für Daten, die nicht zu diesem Kontakt gehören (z. B. eine fremde Nummer in der Notiz).
// Werden nie wieder eingesetzt.
export const UNBEKANNT = '{{GESCHWAERZT}}';

const MUSTER = [
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/g,                 // Mailadressen
  /https?:\/\/\S+|(www\.)?linkedin\.com\/\S+/gi,   // Links, z. B. Profile
  /\+?\d[\d\s/().-]{5,}\d/g,                       // Kandidaten für Telefonnummern
];

// Ein Datum wie 2026-12-03 ist keine Telefonnummer; Nummern haben mindestens 7 Ziffern.
const istDatum = (s) => /^\d{4}-\d\d-\d\d$/.test(s.trim());
const zaehlt = (treffer) => !istDatum(treffer) && (treffer.match(/\d/g)?.length ?? 0) >= 7 || /[@/]|linkedin/i.test(treffer);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Nur ganze Wörter treffen: „Li“ soll nicht in „Liebe“ ersetzt werden.
// Ein angehängtes s oder Apostroph ist erlaubt („Lenas“, „Lena's“, „Hans'“). Es bleibt
// hinter dem Platzhalter stehen, so wird daraus beim Einsetzen wieder „Lenas“.
const wortRegex = (wert, flags) =>
  new RegExp(`(?<![\\p{L}\\d])${escape(wert)}(?=(?:s|['’]s?)?(?![\\p{L}\\d]))`, flags + 'u');

// Kurzformen der Firma: ohne Rechtsform („Alpenblick Treuhand“) und das erste prägende
// Wort („Alpenblick“). Lieber ein Wort zu viel schwärzen als eins zu wenig.
const RECHTSFORM = /[\s,]+(gmbh\s*&\s*co\.?\s*kg|ggmbh|gmbh|mbh|ag|kg|ohg|gbr|ug(\s*\(haftungsbeschränkt\))?|e\.\s?k\.?|e\.\s?v\.?|se|ltd\.?|inc\.?|llc|s\.?r\.?l\.?|s\.?a\.?)$/i;
const FUELLWORT = new Set(['die', 'der', 'das', 'the', 'von', 'und', 'bei', 'zum', 'zur']);

function firmaKurz(firma) {
  let kern = firma.trim();
  while (RECHTSFORM.test(kern)) kern = kern.replace(RECHTSFORM, '').trim();
  const kurz = [kern];
  const erstes = kern.split(/\s+/).find((w) => !FUELLWORT.has(w.toLowerCase()));
  if (erstes && erstes !== kern && erstes.length >= 4) kurz.push(erstes);
  return kurz.filter((k) => k && k !== firma.trim());
}

// Der feste Teil des Auftrags. Er enthält keine Kontaktdaten und wird nicht geschwärzt,
// sonst würde eine Firma „Deutsch Consulting“ das Wort „Deutsch“ im Auftrag treffen.
// Leere Felder (z. B. Eltern ohne Firma) lässt der Satz weg, sonst bliebe {{FIRMA}} offen.
function vorlage(kontakt) {
  const hat = (feld) => String(kontakt[feld] ?? '').trim() !== '';
  const arbeit = hat('position') && hat('firma') ? ' und arbeitet als {{POSITION}} bei {{FIRMA}}'
    : hat('position') ? ' und arbeitet als {{POSITION}}'
    : hat('firma') ? ' und arbeitet bei {{FIRMA}}'
    : '';
  return [
    'Schreib mir einen kurzen, freundlichen Nachfass-Text auf Deutsch (höchstens 5 Sätze).',
    `Die Person heißt {{NAME}} (Vorname für die Anrede: {{VORNAME}})${arbeit}.`,
    'Wichtig: Verwende genau diese Platzhalter in geschweiften Klammern und erfinde keine Namen,',
    'Firmen, Mailadressen oder Telefonnummern. Gib nur den Text zurück, ohne Erklärung.',
  ].join('\n');
}

function vorname(kontakt) {
  return (kontakt.name || '').trim().split(/\s+/)[0] || '';
}

// Alle echten Werte dieses Kontakts mit ihrem Platzhalter, längste zuerst,
// damit „Lena Brunner“ vor „Lena“ ersetzt wird.
function werte(kontakt) {
  const liste = FELDER.map(([feld, ph]) => [String(kontakt[feld] ?? '').trim(), ph]);
  const teile = (kontakt.name || '').trim().split(/\s+/);
  if (teile.length > 1) {
    liste.push([teile[0], 'VORNAME']);
    liste.push([teile.slice(1).join(' '), 'NAME']); // Nachname allein
  }
  for (const kurz of firmaKurz(String(kontakt.firma ?? ''))) liste.push([kurz, 'FIRMA']);
  return liste.filter(([w]) => w.length >= 2).sort((a, b) => b[0].length - a[0].length);
}

// Ersetzt alle Daten des Kontakts durch Platzhalter und schwärzt zusätzlich
// fremde Mails, Links und Telefonnummern (z. B. aus der Notiz).
export function schwaerzen(text, kontakt) {
  let t = String(text ?? '');
  for (const [wert, ph] of werte(kontakt)) {
    t = t.replace(wortRegex(wert, 'gi'), `{{${ph}}}`);
  }
  for (const m of MUSTER) t = t.replace(m, (treffer) => (zaehlt(treffer) ? UNBEKANNT : treffer));
  return t;
}

// Prüft, ob noch echte Daten im Text stehen. Leere Liste = sauber.
export function lecksFinden(text, kontakt) {
  text = String(text ?? '').replace(vorlage(kontakt), '');
  const funde = werte(kontakt)
    .filter(([wert]) => wortRegex(wert, 'i').test(text))
    .map(([wert]) => wert);
  for (const m of MUSTER) for (const treffer of text.match(m) ?? []) if (zaehlt(treffer)) funde.push(treffer);
  return funde;
}

// Baut den Auftrag für die KI. Enthält nur Platzhalter und Angaben ohne Personenbezug.
export function auftragBauen(kontakt, reihe = []) {
  const schritt = reihe[kontakt.schritt]?.name ?? 'Nachfassen';
  const verlauf = (kontakt.verlauf ?? [])
    .map((v) => `- ${v.datum}: ${reihe[v.schritt]?.name ?? 'Schritt ' + (v.schritt + 1)}, Ergebnis: ${v.ergebnis}`)
    .join('\n') || '- noch kein Kontakt';
  const notiz = (kontakt.notiz ?? '').trim();

  const veraenderlich = [
    `Anstehender Schritt: ${schritt}`,
    'Bisheriger Verlauf:',
    verlauf,
    notiz ? `Notiz: ${notiz}` : '',
  ].filter(Boolean).join('\n');

  // Nur die Notiz kann echte Daten enthalten, aber zur Sicherheit wird alles außer der
  // festen Vorlage geschwärzt.
  return `${vorlage(kontakt)}\n\n${schwaerzen(veraenderlich, kontakt)}`;
}

// Setzt die echten Werte lokal wieder ein. `offen` nennt Platzhalter, die nicht
// gefüllt werden konnten (z. B. {{GESCHWAERZT}} oder ein leeres Feld).
export function einsetzen(antwort, kontakt) {
  const offen = [];
  const text = String(antwort ?? '').replace(/\{\{\s*([A-Z]+)\s*\}\}/g, (ganz, ph) => {
    const feld = FELDER.find(([, p]) => p === ph)?.[0];
    const wert = ph === 'VORNAME' ? vorname(kontakt) : feld ? String(kontakt[feld] ?? '').trim() : '';
    if (!wert) { offen.push(ganz); return ganz; }
    return wert;
  });
  return { text, offen };
}

// ---------- Oberfläche ----------
// Öffnet ein Fenster mit drei Schritten. `beiFreigabe(text)` wird erst nach dem
// Klick auf „Freigeben“ aufgerufen. Gesendet wird nichts: Der Text landet in der
// Zwischenablage, verschicken muss der Mensch selbst.
export function schleuseOeffnen(kontakt, reihe = [], { beiFreigabe } = {}) {
  const auftrag = auftragBauen(kontakt, reihe);
  const dlg = document.createElement('dialog');
  dlg.className = 'schleuse';
  dlg.innerHTML = `
    <h2>Entwurf mit KI <small>(die KI sieht nur Platzhalter)</small></h2>
    <label>1. Diesen Auftrag kopieren und in deine KI einfügen</label>
    <textarea class="schleuse-auftrag" rows="9" readonly></textarea>
    <button type="button" data-aktion="kopieren">Auftrag kopieren</button>
    <label>2. Antwort der KI hier einfügen</label>
    <textarea class="schleuse-antwort" rows="6" placeholder="Hallo {{VORNAME}}, …"></textarea>
    <label>3. Prüfen: So geht der Text raus (echte Daten, nur auf deinem Gerät)</label>
    <textarea class="schleuse-vorschau" rows="6"></textarea>
    <p class="schleuse-hinweis" role="status"></p>
    <div>
      <button type="button" data-aktion="freigeben" disabled>Freigeben</button>
      <button type="button" data-aktion="abbrechen">Abbrechen</button>
    </div>`;
  const $ = (s) => dlg.querySelector(s);
  $('.schleuse-auftrag').value = auftrag;

  const lecks = lecksFinden(auftrag, kontakt);
  const hinweis = $('.schleuse-hinweis');
  if (lecks.length) hinweis.textContent = 'Achtung: Im Auftrag stehen noch echte Daten. Bitte nicht kopieren.';

  $('.schleuse-antwort').addEventListener('input', (e) => {
    const { text, offen } = einsetzen(e.target.value, kontakt);
    $('.schleuse-vorschau').value = text;
    $('[data-aktion="freigeben"]').disabled = !text.trim();
    hinweis.textContent = offen.length ? `Bitte von Hand ergänzen: ${[...new Set(offen)].join(', ')}` : '';
  });

  dlg.addEventListener('click', async (e) => {
    const aktion = e.target.dataset?.aktion;
    if (aktion === 'kopieren') {
      if (lecks.length) return;
      await navigator.clipboard.writeText(auftrag);
      hinweis.textContent = 'Auftrag kopiert.';
    } else if (aktion === 'freigeben') {
      const text = $('.schleuse-vorschau').value;
      await navigator.clipboard.writeText(text);
      beiFreigabe?.(text);
      dlg.close();
    } else if (aktion === 'abbrechen') {
      dlg.close();
    }
  });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
