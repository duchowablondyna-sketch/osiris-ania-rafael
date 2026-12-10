// Testy wyciągu GEM (public/data/zrodla-gem.geojson ze scripts/wyciag-gem.py). Uruchomienie: node --test scripts/testy-gem.mjs
// D2 (decyzje Ani 10.12.2026): pole „wlasciciel” = kolumna „Owner(s)” dosłownie, z udziałami w nawiasach;
// „unknown” i spółka cywilna („s.c.”/„SC”) – pominięte (puste pole albo tylko pozostali współwłaściciele).
// Prywatność (nazwy bez formy spółki) pilnuje sam skrypt wyciągu – zatrzymuje się, zanim zapisze plik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const geo = JSON.parse(readFileSync(new URL('../public/data/zrodla-gem.geojson', import.meta.url), 'utf-8'));
const POLA = [
  'typ', 'technologia', 'paliwo', 'nazwa', 'faza', 'moc_mw', 'status', 'rok_uruchomienia',
  'dokladnosc_lokalizacji', 'gem_location_id', 'gem_unit_id', 'gem_wiki', 'wlasciciel',
];
// Jedna część: „Nazwa” albo „Nazwa [51%]” / „Nazwa [33.3%]”; części rozdziela „; ” (jak w GEM).
const CZESC = /^[^;[\]]*[^;[\]\s](?: \[\d+(?:\.\d+)?%\])?$/;
const czesci = (w) => w.split('; ');
const bezUdzialu = (c) => c.replace(/ \[[^\]]*\]$/, '');

test('wyciąg GEM: 699 punktów, każdy ma dokładnie te same pola (z „wlasciciel”)', () => {
  assert.equal(geo.features.length, 699);
  for (const { properties: p } of geo.features) assert.deepEqual(Object.keys(p), POLA, p.nazwa);
});

test('wyciąg GEM: atrybucja i licencja CC BY 4.0, bez wierszy TransitionZero', () => {
  assert.equal(geo.atrybucja, 'Global Energy Monitor, Global Integrated Power Tracker, September 2026 release');
  assert.match(geo.licencja, /^CC BY 4\.0 /);
  assert.match(geo.przetworzenie, /bez wierszy z oznaczeniem TransitionZero/);
});

test('właściciel: napis w formacie GEM albo puste pole (null), nigdy pusty napis', () => {
  for (const { properties: p } of geo.features) {
    const w = p.wlasciciel;
    if (w === null) continue;
    assert.equal(typeof w, 'string', p.nazwa);
    for (const c of czesci(w)) assert.match(c, CZESC, `${p.nazwa}: „${c}”`);
  }
});

test('właściciel: bez „unknown”, „--” i bez spółek cywilnych („s.c.”/„SC”)', () => {
  for (const { properties: p } of geo.features) {
    if (!p.wlasciciel) continue;
    for (const c of czesci(p.wlasciciel).map(bezUdzialu)) {
      assert.ok(!['unknown', '--'].includes(c.toLowerCase()), `${p.nazwa}: „${c}”`);
      assert.doesNotMatch(c, /\bs\.?\s?c\.?$/i, `${p.nazwa}: spółka cywilna`);
    }
  }
});

test('właściciel: działające elektrownie (węgiel, gaz, woda) – prawie wszystkie mają właściciela (stan GEM 09.2026: 166 z 167)', () => {
  const dzialajace = geo.features.map((f) => f.properties).filter((p) => p.status === 'operating' && ['coal', 'oil/gas', 'hydropower'].includes(p.typ));
  assert.equal(dzialajace.length, 167);
  assert.equal(dzialajace.filter((p) => p.wlasciciel).length, 166);
});
