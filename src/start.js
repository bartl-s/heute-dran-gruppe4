// Startet „Heute dran“ (Luca). Eigene Datei statt Inline-Skript in index.html,
// damit die Content-Security-Policy dort nur Skripte aus diesem Ordner erlaubt.
import { starten } from './heute.js';

starten({
  testdatenUrl: './testdaten/kontakte.json',
  testdatenReferenz: '2026-12-01', // Stichtag der Testdaten, siehe testdaten/LIESMICH.md
});
