// Selbsttest Datenmodell: node tests/modell.test.mjs
import assert from 'node:assert';
globalThis.localStorage = { s: {}, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const m = await import('../src/modell.js');
assert.equal(m.plusTage('2026-12-30', 3), '2027-01-02');
assert.equal(m.plusTage('2027-03-27', 1), '2027-03-28'); // Zeitumstellung
assert.match(m.heute(), /^\d{4}-\d\d-\d\d$/);
const d = m.laden(); d.kontakte.push({ id: '1' }); m.speichern(d);
assert.equal(m.laden().kontakte.length, 1);
console.log('modell ok');
