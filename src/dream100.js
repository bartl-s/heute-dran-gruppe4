// Dream-100: Wunschkunden, aus denen das Tool höchstens `dream100ProTag` Namen pro Tag vorschlägt.
// Felder: docs/datenmodell.md. Speichern nur über laden()/speichern() aus modell.js.
import { laden, speichern, heute, plusTage } from './modell.js';
import { inReiheAufnehmen, schrittErledigt } from './reihe.js';
import { csvLesen, leadDateiLesen, mailAuslesen, neuerKontakt, pruefen, findeDublette, sichererLink } from './import.js';

export const MAX_DREAM100 = 100;

const proTagVon = (daten) => (daten.einstellungen && daten.einstellungen.dream100ProTag) || 5;

// Wurde der Kontakt heute aus der Dream-100 heraus zum allerersten Mal angeschrieben?
// Nur dann belegt er einen Tagesplatz. Wer schon vorher in der Reihe lief (erster Verlaufseintrag
// an einem früheren Tag), belegt keinen, auch wenn er heute wieder bei Schritt 0 ist.
const heuteGestartet = (k, datum) => k.dream100 && Array.isArray(k.verlauf) && k.verlauf.length > 0 && k.verlauf[0].datum === datum;

// Wer am längsten auf der Liste wartet, kommt zuerst (erstellt aufsteigend, dann Name).
function vergleiche(a, b) {
  if (a.erstellt !== b.erstellt) return a.erstellt < b.erstellt ? -1 : 1;
  return a.name.localeCompare(b.name, 'de');
}

// Vorschlag für einen Tag. Heute schon erledigte Dream-100-Kontakte belegen ihren Platz,
// darum rückt nach «erledigt» niemand nach und die Liste bleibt den ganzen Tag gleich.
// Liefert { offen: [...], erledigt: [...], proTag }.
export function vorschlag(daten, datum = heute()) {
  const proTag = proTagVon(daten);
  const erledigt = daten.kontakte.filter((k) => heuteGestartet(k, datum));
  const frei = Math.max(0, proTag - erledigt.length);
  const offen = daten.kontakte.filter((k) => k.dream100 && k.status === 'neu').sort(vergleiche).slice(0, frei);
  return { offen, erledigt, proTag };
}

// Erster Schritt erledigt: Kontakt kommt in die Reihe, das Datum setzt nur Claudias schrittErledigt().
export function ersterKontaktErledigt(daten, id, datum = heute()) {
  const k = daten.kontakte.find((x) => x.id === id);
  if (!k || k.status !== 'neu') return false;
  inReiheAufnehmen(k, datum);
  return Boolean(schrittErledigt(daten, id, 'gesendet', { datum }));
}

// Macht ersterKontaktErledigt rückgängig (nur am selben Tag und nur, solange nichts weiter passiert ist).
export function erledigtRueckgaengig(daten, id, datum = heute()) {
  const k = daten.kontakte.find((x) => x.id === id);
  if (!k || k.schritt !== 1 || k.verlauf.length !== 1 || !heuteGestartet(k, datum)) return false;
  Object.assign(k, { verlauf: [], schritt: 0, status: 'neu', faellig: '' });
  return true;
}

export function dream100Umschalten(daten, id) {
  const k = daten.kontakte.find((x) => x.id === id);
  if (!k) return { ok: false };
  if (!k.dream100 && daten.kontakte.filter((x) => x.dream100).length >= MAX_DREAM100) {
    return { ok: false, meldung: 'Deine Dream-100 ist voll. Erst jemanden entfernen.' };
  }
  k.dream100 = !k.dream100;
  // Ohne Stern wartet ein neuer Kontakt auf nichts mehr: direkt in die Reihe (Bartl, 03.12.)
  if (!k.dream100 && k.status === 'neu') inReiheAufnehmen(k, heute());
  return { ok: true };
}

// Verschiebt alle Datumswerte von Testdaten so, dass `referenz` auf `ziel` fällt.
export function testdatenVerschieben(daten, referenz, ziel = heute()) {
  const tage = Math.round((new Date(ziel + 'T12:00:00') - new Date(referenz + 'T12:00:00')) / 86400000);
  const schieben = (d) => (d ? plusTage(d, tage) : d);
  return Object.assign({}, daten, {
    kontakte: daten.kontakte.map((k) => Object.assign({}, k, {
      faellig: schieben(k.faellig),
      erstellt: schieben(k.erstellt),
      verlauf: (k.verlauf || []).map((v) => Object.assign({}, v, { datum: schieben(v.datum) })),
    })),
  });
}

// ---------------------------------------------------------------------------
// Ansicht. Rendert in einen Container, damit Luca sie in index.html einhängen kann.
// ---------------------------------------------------------------------------

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS_TEXT = { neu: 'neu', aktiv: 'läuft', pausiert: 'pausiert', gewonnen: 'gewonnen', verloren: 'verloren' };

function wartetSeit(k, datum) {
  const tage = Math.round((new Date(datum + 'T12:00:00') - new Date(k.erstellt + 'T12:00:00')) / 86400000);
  return tage <= 0 ? 'heute dazugekommen' : 'seit ' + tage + (tage === 1 ? ' Tag' : ' Tagen') + ' auf der Liste';
}

export function dream100Ansicht(container, { testdatenUrl = null, testdatenReferenz = null } = {}) {
  let daten = laden();
  let suche = '';
  let reiter = 'mail';

  const sichern = () => { speichern(daten); zeichnen(); };

  let toastZeit = null;
  function toast(textInhalt, rueck) {
    const t = container.querySelector('.d100-toast');
    t.innerHTML = '<span>' + esc(textInhalt) + '</span>' + (rueck ? '<button type="button">Rückgängig</button>' : '');
    t.hidden = false;
    if (rueck) t.querySelector('button').onclick = () => { rueck(); t.hidden = true; };
    clearTimeout(toastZeit);
    toastZeit = setTimeout(() => { t.hidden = true; }, 5000);
  }

  function karte(k, erledigt, datum) {
    const kontakt = [
      k.email && '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>',
      k.telefon && '<a class="d100-tel" href="tel:' + esc(k.telefon.replace(/[^\d+]/g, '')) + '">' + esc(k.telefon) + '</a>',
      sichererLink(k.linkedin) && '<a href="' + esc(k.linkedin) + '" target="_blank" rel="noopener noreferrer">LinkedIn</a>',
    ].filter(Boolean).join('');
    return '<article class="d100-karte' + (erledigt ? ' d100-erledigt' : '') + '">'
      + '<div><div class="d100-name">' + esc(k.name) + '</div>'
      + '<div class="d100-leise">' + esc([k.firma, k.position].filter(Boolean).join(' · ')) + '</div>'
      + '<div class="d100-etiketten"><span class="d100-etikett">' + (erledigt ? 'Erstkontakt erledigt' : esc(wartetSeit(k, datum))) + '</span></div>'
      + '<div class="d100-kontakt">' + kontakt + '</div></div>'
      + '<div class="d100-knoepfe">' + (erledigt
        ? '<button class="d100-knopf" data-aktion="zurueck" data-id="' + esc(k.id) + '">Rückgängig</button>'
        : '<button class="d100-knopf d100-haupt" data-aktion="erledigt" data-id="' + esc(k.id) + '">Erledigt</button>')
      + '</div></article>';
  }

  function zeichnen() {
    const datum = heute();
    const v = vorschlag(daten, datum);
    const gesamt = v.erledigt.length + v.offen.length;
    const anzahlDream = daten.kontakte.filter((k) => k.dream100).length;

    let heuteHtml;
    if (!daten.kontakte.length) {
      heuteHtml = '<p class="d100-leer">Noch keine Kontakte. Unten importieren'
        + (testdatenUrl ? ' oder <button class="d100-knopf d100-haupt" data-aktion="testdaten">Testdaten laden</button>' : '') + '.</p>';
    } else if (!gesamt) {
      heuteHtml = '<p class="d100-leer">Heute ist niemand aus deiner Dream-100 dran. Markiere Wunschkunden mit ★ in der Liste.</p>';
    } else {
      heuteHtml = v.erledigt.map((k) => karte(k, true, datum)).join('') + v.offen.map((k) => karte(k, false, datum)).join('');
    }

    const treffer = daten.kontakte
      .filter((k) => !suche || [k.name, k.firma, k.position, k.email].join(' ').toLowerCase().includes(suche))
      .sort((a, b) => (b.dream100 - a.dream100) || vergleiche(a, b));

    container.querySelector('.d100-zaehler').innerHTML = '<strong>' + anzahlDream + '</strong> / ' + MAX_DREAM100 + ' Wunschkunden';
    container.querySelector('.d100-fortschritt-text').textContent = gesamt ? v.erledigt.length + ' von ' + gesamt + ' erledigt' : '';
    container.querySelector('.d100-balken').style.width = gesamt ? (100 * v.erledigt.length / gesamt) + '%' : '0';
    container.querySelector('.d100-heute').innerHTML = heuteHtml;
    container.querySelector('.d100-liste').innerHTML = treffer.map((k) => '<li class="d100-zeile">'
      + '<button class="d100-stern" data-aktion="stern" data-id="' + esc(k.id) + '" aria-pressed="' + k.dream100 + '" aria-label="'
      + (k.dream100 ? 'Aus Dream-100 entfernen' : 'Zu Dream-100 hinzufügen') + '">★</button>'
      + '<div><strong>' + esc(k.name) + '</strong><div class="d100-leise">' + esc([k.firma, k.position].filter(Boolean).join(' · ')) + '</div></div>'
      + '<span class="d100-status d100-status-' + esc(k.status) + '">' + esc(STATUS_TEXT[k.status] || k.status) + '</span></li>').join('')
      || '<li class="d100-leer">Keine Treffer.</li>';
    // Vorschläge fürs Feld Quelle: alle Quellen, die schon vorkommen
    const quellen = [...new Set(daten.kontakte.map((k) => k.quelle).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
    container.querySelector('#d100-quellen').innerHTML = quellen.map((q) => '<option value="' + esc(q) + '">').join('');
    container.querySelectorAll('[data-reiter]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.reiter === reiter)));
    container.querySelectorAll('[data-inhalt]').forEach((el) => { el.hidden = el.dataset.inhalt !== reiter; });
  }

  // --- Grundgerüst ---
  container.innerHTML = `
    <div class="d100">
      <div class="d100-kopf"><h2>Dream-100</h2><div class="d100-zaehler" aria-live="polite"></div></div>
      <section class="d100-block">
        <div class="d100-blockkopf"><h3>Deine Wunschkunden für heute</h3><span class="d100-fortschritt-text d100-leise"></span></div>
        <div class="d100-fortschritt" aria-hidden="true"><div class="d100-balken"></div></div>
        <div class="d100-heute"></div>
      </section>
      <section class="d100-block">
        <div class="d100-blockkopf"><h3>Liste</h3><input type="search" class="d100-suche" placeholder="Suchen: Name, Firma" aria-label="Suchen"></div>
        <ul class="d100-liste"></ul>
      </section>
      <section class="d100-block">
        <h3>Kontakte hinzufügen</h3>
        <div class="d100-reiter" role="tablist">
          <button role="tab" data-reiter="mail">Mail einfügen</button>
          <button role="tab" data-reiter="csv">CSV-Datei</button>
          <button role="tab" data-reiter="lead">Lead-Datei</button>
          <button role="tab" data-reiter="hand">Von Hand</button>
        </div>
        <div data-inhalt="mail" class="d100-inhalt">
          <p class="d100-leise">Ganze Anfrage-Mail einfügen (mit «Von:»-Zeile und Signatur). Das Formular wird vorausgefüllt, du prüfst und speicherst.</p>
          <textarea class="d100-mailtext" rows="7" placeholder="Von: Max Muster &lt;max@muster.example&gt;"></textarea>
          <div><button class="d100-knopf d100-haupt" data-aktion="mail">Auslesen und ins Formular</button></div>
        </div>
        <div data-inhalt="csv" class="d100-inhalt">
          <p class="d100-leise">CSV mit Spaltennamen in der ersten Zeile, Trennzeichen <code>;</code> oder <code>,</code>. Erkannt werden u. a. Name, Vorname, Nachname, Firma, Position, E-Mail, Telefon, LinkedIn, Quelle, Wert (erwarteter Betrag).</p>
          <input type="file" class="d100-csvdatei" accept=".csv,text/csv">
          <label class="d100-haken"><input type="checkbox" class="d100-alledream"> Alle als Dream-100 markieren</label>
          <div class="d100-vorschau" data-vorschau="csv"></div>
        </div>
        <div data-inhalt="lead" class="d100-inhalt">
          <p class="d100-leise">JSON-Datei mit Kontakten im Format aus docs/datenmodell.md.</p>
          <input type="file" class="d100-leaddatei" accept=".json,application/json">
          <div class="d100-vorschau" data-vorschau="lead"></div>
        </div>
        <form data-inhalt="hand" class="d100-inhalt d100-formular" novalidate>
          <div class="d100-felder">
            <label>Name *<input name="name" autocomplete="off"></label>
            <label>Firma<input name="firma" autocomplete="off" placeholder="leer bei Privatpersonen"></label>
            <label>Position<input name="position" autocomplete="off"></label>
            <label>E-Mail<input name="email" type="email" autocomplete="off"></label>
            <label>Telefon<input name="telefon" autocomplete="off"></label>
            <label>LinkedIn<input name="linkedin" autocomplete="off"></label>
            <label>Quelle<input name="quelle" autocomplete="off" list="d100-quellen" placeholder="z. B. Empfehlung, Messe"></label>
            <label>Erwarteter Betrag €<input name="wert" inputmode="decimal" autocomplete="off" placeholder="leer = Standardbetrag"></label>
            <label class="d100-breit">Notiz<textarea name="notiz" rows="2"></textarea></label>
          </div>
          <datalist id="d100-quellen"></datalist>
          <label class="d100-haken"><input type="checkbox" name="dream100" checked> Dream-100</label>
          <p class="d100-meldung" role="status"></p>
          <div class="d100-knopfreihe"><button type="submit" class="d100-knopf d100-haupt">Kontakt speichern</button><button type="reset" class="d100-knopf">Leeren</button></div>
        </form>
      </section>
      <div class="d100-toast" role="status" aria-live="polite" hidden></div>
    </div>`;

  const meldung = (t, fehler) => {
    const m = container.querySelector('.d100-meldung');
    m.textContent = t; m.classList.toggle('d100-fehler', !!fehler);
  };

  function vorschauZeigen(art, ergebnis, quelle, zuruecksetzen) {
    const el = container.querySelector('[data-vorschau="' + art + '"]');
    const n = ergebnis.kontakte.length;
    let html = '<strong>' + n + ' neue Kontakte</strong> erkannt';
    if (ergebnis.dubletten.length) html += ', ' + ergebnis.dubletten.length + ' schon vorhanden (werden übersprungen)';
    if (ergebnis.fehler.length) html += ', ' + ergebnis.fehler.length + ' mit Fehlern';
    html += '.';
    if (ergebnis.unbekannteSpalten && ergebnis.unbekannteSpalten.length) html += '<div class="d100-leise">Nicht zugeordnete Spalten: ' + esc(ergebnis.unbekannteSpalten.join(', ')) + '</div>';
    if (n) html += '<ul>' + ergebnis.kontakte.slice(0, 50).map((k) => '<li>' + esc([k.name, k.firma].filter(Boolean).join(', ')) + '</li>').join('') + '</ul>';
    if (ergebnis.fehler.length) html += '<ul>' + ergebnis.fehler.map((f) => '<li>Zeile ' + f.zeile + ': ' + esc(f.meldung) + '</li>').join('') + '</ul>';
    if (n) html += '<div class="d100-knopfreihe"><button class="d100-knopf d100-haupt" data-ok>' + n + ' übernehmen</button><button class="d100-knopf" data-ab>Abbrechen</button></div>';
    el.innerHTML = html;
    const ok = el.querySelector('[data-ok]');
    if (ok) ok.onclick = () => {
      daten.kontakte = daten.kontakte.concat(ergebnis.kontakte);
      el.innerHTML = ''; zuruecksetzen(); sichern();
      toast(n + ' Kontakte aus ' + quelle + ' übernommen');
    };
    const ab = el.querySelector('[data-ab]');
    if (ab) ab.onclick = () => { el.innerHTML = ''; zuruecksetzen(); };
  }

  function dateiLesen(input, fertig) {
    const datei = input.files && input.files[0];
    if (!datei) return;
    datei.text().then((t) => fertig(t, datei.name), () => toast('Datei konnte nicht gelesen werden.'));
  }

  async function testdatenLaden() {
    try {
      const roh = await (await fetch(testdatenUrl)).json();
      daten = testdatenReferenz ? testdatenVerschieben(roh, testdatenReferenz) : roh;
      sichern();
      toast(daten.kontakte.length + ' Testkontakte geladen');
    } catch {
      toast('Testdaten konnten nicht geladen werden.');
    }
  }

  // --- Ereignisse ---
  container.addEventListener('click', (e) => {
    const el = e.target.closest('[data-aktion], [data-reiter]');
    if (!el) return;
    if (el.dataset.reiter) { reiter = el.dataset.reiter; zeichnen(); return; }
    const id = el.dataset.id;
    const k = daten.kontakte.find((x) => x.id === id);
    switch (el.dataset.aktion) {
      case 'erledigt':
        if (ersterKontaktErledigt(daten, id)) {
          sichern();
          toast(k.name + ': Erstkontakt erledigt, nächster Schritt am ' + k.faellig.split('-').reverse().join('.'),
            () => { erledigtRueckgaengig(daten, id); sichern(); });
        }
        break;
      case 'zurueck':
        if (erledigtRueckgaengig(daten, id)) sichern();
        else toast('Geht nicht mehr, der Kontakt läuft schon weiter in der Reihe.');
        break;
      case 'stern': {
        const r = dream100Umschalten(daten, id);
        if (r.ok) sichern(); else if (r.meldung) toast(r.meldung);
        break;
      }
      case 'mail': {
        const inhalt = container.querySelector('.d100-mailtext').value.trim();
        if (!inhalt) { toast('Zuerst eine Mail einfügen.'); break; }
        const werte = mailAuslesen(inhalt);
        const f = container.querySelector('.d100-formular');
        f.reset();
        Object.keys(werte).forEach((n) => { if (f.elements[n] && werte[n]) f.elements[n].value = werte[n]; });
        reiter = 'hand'; zeichnen();
        const fehlt = ['name', 'firma', 'email'].filter((n) => !werte[n]);
        meldung(fehlt.length ? 'Aus der Mail übernommen. Nicht gefunden: ' + fehlt.join(', ') + '. Bitte prüfen.'
          : 'Aus der Mail übernommen. Bitte prüfen und speichern.', false);
        (f.elements[fehlt[0]] || f.elements.name).focus();
        break;
      }
      case 'testdaten':
        testdatenLaden();
        break;
    }
  });

  container.querySelector('.d100-suche').addEventListener('input', (e) => { suche = e.target.value.trim().toLowerCase(); zeichnen(); });

  const formular = container.querySelector('.d100-formular');
  formular.addEventListener('reset', () => meldung('', false));
  formular.addEventListener('submit', (e) => {
    e.preventDefault();
    const roh = {};
    ['name', 'firma', 'position', 'email', 'telefon', 'linkedin', 'quelle', 'notiz', 'wert'].forEach((n) => { roh[n] = formular.elements[n].value; });
    roh.dream100 = formular.elements.dream100.checked;
    const k = neuerKontakt(roh);
    const fehler = pruefen(k);
    if (fehler.length) return meldung(fehler.join(', ') + '.', true);
    const dublette = findeDublette(k, daten.kontakte);
    if (dublette) return meldung('Gibt es schon: ' + [dublette.name, dublette.firma].filter(Boolean).join(', ') + '.', true);
    daten.kontakte.push(k);
    formular.reset();
    sichern();
    toast(k.name + (k.dream100 ? ' gespeichert, wartet auf der Dream-100' : ' gespeichert und in der Nachfass-Reihe, heute fällig'));
  });

  container.querySelector('.d100-csvdatei').addEventListener('change', (e) => dateiLesen(e.target, (t, name) => {
    const erg = csvLesen(t, { alleDream100: container.querySelector('.d100-alledream').checked, bestand: daten.kontakte });
    vorschauZeigen('csv', erg, name, () => { e.target.value = ''; });
  }));
  container.querySelector('.d100-leaddatei').addEventListener('change', (e) => dateiLesen(e.target, (t, name) => {
    vorschauZeigen('lead', leadDateiLesen(t, daten.kontakte), name, () => { e.target.value = ''; });
  }));

  zeichnen();
}
