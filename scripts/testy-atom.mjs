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
const POLA = ['id', 'nazwa_pl', 'nazwa_en', 'inwestor', 'technologia', 'moc', 'kroki', 'licznik', 'dokladnosc', 'wspolrzedne_zrodlo', 'poziom'];
const WYMAGANE = POLA.filter((p) => p !== 'moc' && p !== 'licznik');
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

test('współrzędne skopiowane z wyciągu GEM (ta sama lokalizacja), dokładność przybliżona, poziom 3 (Ania przeczytała źródła 18.12.2026)', () => {
  for (const f of geo.features) {
    const p = f.properties;
    assert.equal(f.geometry.type, 'Point', p.id);
    const wGem = new Set(
      gem.features.filter((g) => g.properties.typ === 'nuclear' && g.properties.nazwa === GEM[p.id]).map((g) => g.geometry.coordinates.join(',')),
    );
    assert.deepEqual([...wGem], [f.geometry.coordinates.join(',')], `${p.id}: współrzędne inne niż w GEM`);
    assert.equal(p.dokladnosc, 'approximate', p.id);
    assert.equal(p.wspolrzedne_zrodlo, 'GEM, wydanie 09.2026', p.id);
    assert.equal(p.poziom, 3, `${p.id}: poziom`);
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

// ── Licznik postępu budowy (plan 9.4 / W1; decyzje Ani 1.01.2027: tylko Lubiatowo-Kopalino, blok 1, w okienku punktu) ──
// Źródła przeczytane przez Anię 1.01.2027 (poziom 3): komunikat PAA z 02.12.2026 (termin uzupełnienia wniosku 27.02.2027),
// strona PAA „Licencjonowanie obiektów jądrowych”, Prawo atomowe (Dz.U. 2026 poz. 1) art. 4 ust. 1 pkt 2.
import { KROKI_BUDOWY } from '../src/atom-kroki.js';

test('licznik budowy: tylko przy Lubiatowie, blok 1, 7 kroków; dziś 0 potwierdzonych; fakt PAA ze źródłem', () => {
  for (const p of punkty) assert.equal('licznik' in p, p.id === 'lubiatowo', `${p.id}: licznik tylko przy Lubiatowie`);
  const l = punkty.find((p) => p.id === 'lubiatowo').licznik;
  assert.deepEqual(Object.keys(l).sort(), ['blok', 'postepowanie', 'potwierdzone', 'stan_na'].sort());
  assert.equal(l.blok, 1);
  assert.ok(prawdziwaData(l.stan_na));
  assert.equal(KROKI_BUDOWY.length, 7);
  assert.deepEqual(KROKI_BUDOWY, ['zezwolenie_budowa', 'pierwszy_beton', 'zezwolenie_rozruch', 'zaladunek_paliwa', 'krytycznosc', 'energia_do_sieci', 'praca_komercyjna']);
  // Stan na 1.01.2027: żaden krok nie jest potwierdzony dokumentem.
  assert.deepEqual(l.potwierdzone, []);
  const p = l.postepowanie;
  assert.deepEqual(
    { data: p.data, rodzaj: p.rodzaj, termin: p.termin, organ: p.organ, zrodlo_data: p.zrodlo_data },
    { data: '2026-11-27', rodzaj: 'termin_uzupelnienia_wniosku', termin: '2027-02-27', organ: 'prezes_paa', zrodlo_data: '2026-12-02' },
  );
  assert.match(p.zrodlo_url, /^https:\/\/www\.gov\.pl\/web\/paa\/termin-uzupelnienia-wniosku-[\w-]+lubiatowo-kopalino[\w-]*$/);
});

test('licznik budowy: potwierdzony krok – tylko z listy, po kolei, z datą i dokumentem (gdy się pojawi)', () => {
  const l = punkty.find((p) => p.id === 'lubiatowo').licznik;
  let poprzedni = -1;
  for (const k of l.potwierdzone) {
    assert.deepEqual(Object.keys(k).sort(), ['data', 'krok', 'zrodlo_data', 'zrodlo_nazwa', 'zrodlo_url'].sort(), JSON.stringify(k));
    const i = KROKI_BUDOWY.indexOf(k.krok);
    assert.ok(i > poprzedni, `krok poza kolejnością albo spoza listy: ${k.krok}`);
    poprzedni = i;
    assert.ok(prawdziwaData(k.data) && prawdziwaData(k.zrodlo_data), k.krok);
    assert.match(k.zrodlo_url, /^https:\/\/\S+$/);
  }
});

test('licznik budowy: teksty PL/EN – 7 nazw kroków, wynik „n z 7”, zastrzeżenie „nie procent”, fakt PAA z terminem', () => {
  for (const k of KROKI_BUDOWY) assert.ok(`atom.krok_budowy.${k}` in pl && `atom.krok_budowy.${k}` in en, k);
  for (const k of ['atom.licznik_tytul', 'atom.licznik_wynik', 'atom.licznik_zastrzezenie', 'atom.licznik_jakie', 'atom.licznik_terminy', 'atom.postepowanie.termin_uzupelnienia_wniosku']) {
    assert.ok(k in pl && k in en, k);
  }
  assert.equal(pl['atom.licznik_wynik'](0, 7), '0 z 7 kroków potwierdzonych dokumentem');
  assert.equal(en['atom.licznik_wynik'](0, 7), '0 of 7 steps confirmed by a document');
  assert.equal(pl['atom.licznik_tytul'](1), 'Postęp budowy – blok 1');
  assert.match(pl['atom.licznik_zastrzezenie'], /nie jest procent budowy ani szansa/);
  assert.match(en['atom.licznik_zastrzezenie'], /not a percentage of construction or a chance/);
  assert.match(pl['atom.postepowanie.termin_uzupelnienia_wniosku']('27.02.2027'), /termin uzupełnienia wniosku o zezwolenie na budowę: 27\.02\.2027$/);
  // Fakty, nie ocena: bez „opóźni”, „zagroż”, „delay”, „risk”.
  for (const k of Object.keys(pl).filter((x) => x.startsWith('atom.licznik') || x.startsWith('atom.krok_budowy') || x.startsWith('atom.postepowanie'))) {
    const tekst = (w) => (typeof w === 'function' ? w('X', 'Y') : w);
    assert.ok(!/opóźni|zagroż|delay|risk/i.test(`${tekst(pl[k])} ${tekst(en[k])}`), k);
  }
});
