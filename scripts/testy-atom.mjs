// Testy danych planowanych elektrowni jądrowych (Etap A1, plan Ani 18.12.2026): public/data/atom-planowane.json.
// Uruchomienie: node --test scripts/testy-atom.mjs (w npm run sprawdz).
// Pilnuje: 7 punktów z planu, tylko pola z listy (bez dat uruchomienia, prognoz itp.), każdy krok formalny z datą
// i źródłem z adresem https, każdy tekst dla widza po polsku i po angielsku, współrzędne skopiowane z wyciągu GEM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import { WYGLAD_ATOMU, KOSMOS } from '../src/atom-wyglad.js';

const czytaj = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8'));
const geo = czytaj('public/data/atom-planowane.json');
const gem = czytaj('public/data/zrodla-gem.geojson');

// Punkt → nazwa lokalizacji w GEM (plan Ani 18.12.2026). Innych lokalizacji jądrowych GEM nie pokazujemy.
const GEM = {
  lubiatowo: 'Lubiatowo-Kopalino nuclear power plant',
  wloclawek: 'Włocławek nuclear power plant',
  'stawy-monowskie': 'Stawy Monowskie nuclear power plant',
  ostroleka: 'Ostrołęka nuclear power plant',
  'dabrowa-gornicza': 'Dąbrowa Górnicza nuclear power plant',
  'nowa-huta': 'Nowa Huta nuclear power plant',
  'tarnobrzeg-stalowa-wola': 'Tarnobrzeg Special Economic Zone nuclear power plant',
};
const POLA = ['id', 'nazwa_pl', 'nazwa_en', 'inwestor', 'technologia', 'moc', 'kroki', 'dokladnosc', 'wspolrzedne_zrodlo', 'poziom'];
const WYMAGANE = POLA.filter((p) => p !== 'moc');
const POLA_KROKU = ['data', 'rodzaj', 'organ', 'zrodlo_nazwa', 'zrodlo_url', 'zrodlo_data'];
const POLA_MOCY = ['bloki', 'mwe', 'zrodlo_nazwa', 'zrodlo_url', 'zrodlo_data'];
// Klucze słowników, których używa src/atom.js (stałe; składane – rodzaj i organ kroku – sprawdzane niżej z danych).
const KLUCZE = [
  'atom.pokaz', 'atom.ukryj', 'atom.opis', 'atom.brak', 'atom.podtytul', 'atom.inwestor', 'atom.technologia', 'atom.moc',
  'atom.kroki', 'atom.organ', 'atom.zrodlo', 'atom.lokalizacja', 'atom.plakietka', 'atom.plakietka_czytnik',
];
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const prawdziwaData = (d) => DATA.test(d) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
const punkty = geo.features.map((f) => f.properties);

test('7 punktów z planu Ani, każdy raz, bez lokalizacji wykluczonych (Pątnów, KGHM, Katowice, Żarnowiec)', () => {
  assert.equal(geo.type, 'FeatureCollection');
  assert.equal(geo.features.length, 7);
  assert.deepEqual(punkty.map((p) => p.id).sort(), Object.keys(GEM).sort());
  for (const p of punkty) assert.ok(!/patnow|pątnów|kghm|katowice|zarnowiec|żarnowiec/i.test(`${p.id} ${p.nazwa_pl} ${p.nazwa_en}`), p.id);
});

test('tylko pola z listy; moc tylko przy Lubiatowie; bez pól spoza listy w krokach i mocy', () => {
  for (const p of punkty) {
    const klucze = Object.keys(p);
    for (const k of klucze) assert.ok(POLA.includes(k), `${p.id}: pole spoza listy „${k}”`);
    for (const k of WYMAGANE) assert.ok(k in p, `${p.id}: brak pola „${k}”`);
    assert.equal('moc' in p, p.id === 'lubiatowo', `${p.id}: moc tylko przy Lubiatowie`);
    for (const k of p.kroki) assert.deepEqual(Object.keys(k).sort(), [...POLA_KROKU].sort(), `${p.id}: pola kroku`);
    if (p.moc) assert.deepEqual(Object.keys(p.moc).sort(), [...POLA_MOCY].sort(), `${p.id}: pola mocy`);
  }
  for (const k of Object.keys(geo)) assert.ok(['type', 'opis', 'atrybucja_wspolrzednych', 'features'].includes(k), `pole pliku „${k}”`);
});

test('każdy krok formalny ma prawdziwą datę i źródło: nazwa, adres https, data', () => {
  for (const p of punkty) {
    assert.ok(Array.isArray(p.kroki) && p.kroki.length > 0, `${p.id}: brak kroków`);
    for (const k of [...p.kroki, ...(p.moc ? [p.moc] : [])]) {
      if ('data' in k) assert.ok(prawdziwaData(k.data), `${p.id}: data kroku „${k.data}”`);
      assert.ok(typeof k.zrodlo_nazwa === 'string' && k.zrodlo_nazwa.trim(), `${p.id}: nazwa źródła`);
      assert.match(k.zrodlo_url, /^https:\/\/\S+$/, `${p.id}: adres źródła`);
      assert.ok(prawdziwaData(k.zrodlo_data), `${p.id}: data źródła „${k.zrodlo_data}”`);
    }
  }
});

test('każdy tekst dla widza po polsku i po angielsku (nazwy, rodzaje kroków, organy, napisy src/atom.js)', () => {
  for (const p of punkty) {
    for (const k of ['nazwa_pl', 'nazwa_en', 'inwestor', 'technologia']) assert.ok(typeof p[k] === 'string' && p[k].trim(), `${p.id}: ${k}`);
    for (const k of p.kroki) {
      for (const klucz of [`atom.krok.${k.rodzaj}`, `atom.organ.${k.organ}`]) {
        assert.ok(klucz in pl && klucz in en, `${p.id}: brak „${klucz}” w słownikach`);
      }
    }
  }
  for (const k of KLUCZE) assert.ok(k in pl && k in en, `brak „${k}” w słownikach`);
  assert.equal(pl['atom.pokaz'](7), 'Pokaż na mapie: planowane elektrownie jądrowe (7)');
  assert.equal(en['atom.pokaz'](7), 'Show on map: planned nuclear power plants (7)');
  // Plan, nie pewność: żadnych dat uruchomienia ani prognoz w napisach.
  for (const k of Object.keys(pl).filter((x) => x.startsWith('atom.'))) {
    const tekst = (w) => (typeof w === 'function' ? w('X', 'Y') : w);
    assert.ok(!/uruchomi|prognoz|commission|forecast/i.test(`${tekst(pl[k])} ${tekst(en[k])}`), k);
  }
});

test('współrzędne skopiowane z wyciągu GEM (ta sama lokalizacja), dokładność przybliżona, poziom 1–4', () => {
  for (const f of geo.features) {
    const p = f.properties;
    assert.equal(f.geometry.type, 'Point', p.id);
    const wGem = new Set(
      gem.features.filter((g) => g.properties.typ === 'nuclear' && g.properties.nazwa === GEM[p.id]).map((g) => g.geometry.coordinates.join(',')),
    );
    assert.deepEqual([...wGem], [f.geometry.coordinates.join(',')], `${p.id}: współrzędne inne niż w GEM`);
    assert.equal(p.dokladnosc, 'approximate', p.id);
    assert.equal(p.wspolrzedne_zrodlo, 'GEM, wydanie 09.2026', p.id);
    assert.ok(Number.isInteger(p.poziom) && p.poziom >= 1 && p.poziom <= 4, `${p.id}: poziom`);
  }
});

// Kontrast WCAG: (L1 + 0,05) / (L2 + 0,05), L – luminancja względna sRGB.
function luminancja(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const kontrast = (a, b) => {
  const [j, c] = [luminancja(a), luminancja(b)].sort((x, y) => y - x);
  return (j + 0.05) / (c + 0.05);
};

test('wygląd (decyzja Ani 18.12.2026): fuksja z białą obwódką; przycisk – ciemny tekst na fuksji, kontrast co najmniej 4,5:1', () => {
  assert.deepEqual(WYGLAD_ATOMU, { kolor: '#E879F9', obwodka: '#FFFFFF' });
  assert.ok(kontrast(KOSMOS, WYGLAD_ATOMU.kolor) >= 4.5, `kontrast ${kontrast(KOSMOS, WYGLAD_ATOMU.kolor).toFixed(2)}`);
});

test('organ decyzji zasadniczej: wszędzie Minister Klimatu i Środowiska (decyzja Ani 18.12.2026)', () => {
  for (const p of punkty) for (const k of p.kroki.filter((x) => x.rodzaj === 'decyzja_zasadnicza')) assert.equal(k.organ, 'minister_klimatu_i_srodowiska', p.id);
  assert.equal(pl['atom.organ.minister_klimatu_i_srodowiska'], 'Minister Klimatu i Środowiska');
  assert.equal(en['atom.organ.minister_klimatu_i_srodowiska'], 'Minister of Climate and Environment');
  assert.ok(!Object.keys(pl).some((k) => k.startsWith('atom.organ.ministerstwo')));
});
