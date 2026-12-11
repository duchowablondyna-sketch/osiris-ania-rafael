// M2c (decyzje Ani 11.12.2026): zapis terminów kalendarza – jeden czysty plik src/kalendarz-format.js dla strony,
// słowników i serwera MCP (przy budowaniu trafia bez zmian do /data/kalendarz-format.mjs; sha256 w /data/teksty-mcp.json).
// Sprawdza: czystość pliku, każdą gałąź zapisu (PL i EN, twarde spacje), cały kalendarz.json = zapis sprzed M2c,
// słowniki wskazują na wzory z pliku, jezyk.js bierze z niego LOKALE i nazwę miesiąca, publikację w dist/.
// Uruchom: najpierw vite build, potem node --test scripts/testy-kalendarz-format.mjs (także w npm run sprawdz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as format from '../src/kalendarz-format.js';
import { ustawJezyk, formatMiesiaca, LOCALE } from '../src/jezyk.js';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import { PLIK_TEKSTOW_MCP, PLIK_FORMATU_TERMINOW, ZRODLO_FORMATU_TERMINOW } from './teksty-mcp.mjs';

const { formatTerminu, punktTerminu, iloscTerminu, nazwaMiesiaca, kluczJednostki, FORMATY_TERMINOW, JEDNOSTKI, LOKALE } = format;
const KATALOG = resolve(import.meta.dirname, '..');
const ZRODLO = resolve(KATALOG, ZRODLO_FORMATU_TERMINOW);
const DIST = resolve(KATALOG, 'dist');
const KALENDARZ = JSON.parse(readFileSync(resolve(KATALOG, 'public/data/kalendarz.json'), 'utf-8'));
const JEZYKI = ['pl', 'en'];
const S = ' '; // twarda spacja

// Wszystkie terminy z danych, także stare terminy z historii przesunięć.
const terminyDanych = () =>
  KALENDARZ.wpisy.flatMap((w) => w.terminy.flatMap((t) => [...t.historia.map((x, i) => [`${w.id}.${t.id} (historia ${i})`, x]), [`${w.id}.${t.id}`, t]]));
// Opis terminu (bez nazwy) – klucz tabeli „przed”: zmiana daty w danych daje nowy opis, nie fałszywy błąd.
const opis = (x) => JSON.stringify(Object.fromEntries(['od', 'do', 'dokladnosc', 'dokladnosc_do', 'przyblizenie'].filter((p) => x[p] !== undefined).map((p) => [p, x[p]])));

// Zapis sprzed M2c – nagrany 11.12.2026 ze starego kodu (src/kalendarz.js + słowniki, main baaca1e) dla wszystkich
// 27 terminów kalendarza (22 terminy + 5 kroków historii, 21 różnych opisów), PL i EN.
const PRZED = [
  [{ od: '2027', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2027${S}r.`, '2027'],
  [{ od: '2029', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2029${S}r.`, '2029'],
  [{ od: '2031', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2031${S}r.`, '2031'],
  [{ od: '2027-12-31', do: null, dokladnosc: 'dzien', przyblizenie: 'nie_pozniej_niz' }, `nie później niż 31 grudnia 2027${S}r.`, '31 December 2027 at the latest'],
  [{ od: '2028', do: null, dokladnosc: 'rok', przyblizenie: 'nie_pozniej_niz' }, `do końca 2028${S}r.`, 'by the end of 2028'],
  [{ od: '2027-01-01', do: null, dokladnosc: 'dzien', przyblizenie: 'dokladnie' }, `1 stycznia 2027${S}r.`, '1 January 2027'],
  [{ od: '2027-Q1', do: null, dokladnosc: 'kwartal', przyblizenie: 'dokladnie' }, `I${S}kw.${S}2027${S}r.`, `Q1${S}2027`],
  [{ od: '2027-Q2', do: null, dokladnosc: 'kwartal', przyblizenie: 'dokladnie' }, `II${S}kw.${S}2027${S}r.`, `Q2${S}2027`],
  [{ od: '2027-Q3', do: null, dokladnosc: 'kwartal', przyblizenie: 'dokladnie' }, `III${S}kw.${S}2027${S}r.`, `Q3${S}2027`],
  [{ od: '2027-Q4', do: null, dokladnosc: 'kwartal', przyblizenie: 'dokladnie' }, `IV${S}kw.${S}2027${S}r.`, `Q4${S}2027`],
  [{ od: '2030-12-31', do: null, dokladnosc: 'dzien', przyblizenie: 'nie_pozniej_niz' }, `nie później niż 31 grudnia 2030${S}r.`, '31 December 2030 at the latest'],
  [{ od: '2022', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2022${S}r.`, '2022'],
  [{ od: '2026', do: null, dokladnosc: 'rok', przyblizenie: 'nie_pozniej_niz' }, `do końca 2026${S}r.`, 'by the end of 2026'],
  [{ od: '2026', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2026${S}r.`, '2026'],
  [{ od: '2028', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2028${S}r.`, '2028'],
  [{ od: '2033', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2033${S}r.`, '2033'],
  [{ od: '2036', do: null, dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2036${S}r.`, '2036'],
  [{ od: '2027-Q1', do: null, dokladnosc: 'kwartal', przyblizenie: 'nie_pozniej_niz' }, `nie później niż I${S}kw.${S}2027${S}r.`, `Q1${S}2027 at the latest`],
  [{ od: '2023', do: null, dokladnosc: 'rok', przyblizenie: 'koniec' }, `koniec 2023${S}r.`, 'end of 2023'],
  [{ od: '2026-06', do: '2027', dokladnosc: 'miesiac', dokladnosc_do: 'rok', przyblizenie: 'dokladnie' }, `czerwiec 2026${S}r. – 2027${S}r.`, 'June 2026 – 2027'],
  [{ od: '2026', do: '2027', dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2026–2027${S}r.`, '2026–2027'],
];
// Wielkości przy terminach – jak w karcie „zmiany” przed M2c (nagranie przeglądarki 11.12.2026, PL i EN).
const PRZED_WIELKOSCI = [
  [{ wartosc: 4, jednostka: 'GW' }, '4 GW', '4 GW'],
  [{ wartosc: 2, jednostka: 'GW' }, '2 GW', '2 GW'],
  [{ wartosc: 1.5, jednostka: 'GW' }, '1,5 GW', '1.5 GW'],
  [{ wartosc: 3.41, jednostka: 'zł/MWh' }, '3,41 zł/MWh', 'PLN 3.41/MWh'],
  [{ wartosc: 6.4, jednostka: 'zł/MWh' }, '6,40 zł/MWh', 'PLN 6.40/MWh'],
  [{ wartosc: 0.1925, jednostka: 'zł/kWh netto' }, '0,1925 zł/kWh netto', 'PLN 0.1925/kWh net'],
  [{ wartosc: 0.2141, jednostka: 'zł/kWh netto' }, '0,2141 zł/kWh netto', 'PLN 0.2141/kWh net'],
  [{ wartosc: 0.1984, jednostka: 'zł/kWh netto' }, '0,1984 zł/kWh netto', 'PLN 0.1984/kWh net'],
  [{ wartosc: 0.195, jednostka: 'zł/kWh netto' }, '0,1950 zł/kWh netto', 'PLN 0.1950/kWh net'],
  [{ wartosc: 800, jednostka: 'mln zł' }, '800 mln zł', 'PLN 800 million'],
];

test('0. plik czysty: bez importów, DOM i stanu globalnego; język tylko „pl” albo „en”', () => {
  const kod = readFileSync(ZRODLO, 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  for (const zakazane of [/^\s*import\b/m, /\bimport\s*\(/, /\brequire\s*\(/, /\bdocument\b/, /\bwindow\b/, /\bglobalThis\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /\bnavigator\b/, /\bprocess\./, /^\s*(let|var)\s/m])
    assert.doesNotMatch(kod, zakazane, `w src/kalendarz-format.js: ${zakazane}`);
  const x = { od: '2027-Q1', dokladnosc: 'kwartal' };
  for (const zly of [undefined, 'de', 'PL', 'toString']) {
    assert.throws(() => formatTerminu(x, zly), /tylko 'pl' albo 'en'/, `formatTerminu z językiem ${zly}`);
    assert.throws(() => punktTerminu('2027', 'rok', zly), /tylko 'pl' albo 'en'/);
    assert.throws(() => iloscTerminu({ wartosc: 4, jednostka: 'GW' }, zly), /tylko 'pl' albo 'en'/);
    assert.throws(() => nazwaMiesiaca('2026-07', zly), /tylko 'pl' albo 'en'/);
  }
  assert.throws(() => iloscTerminu({ wartosc: 1, jednostka: 'MWh' }, 'pl'), /nieznana jednostka „MWh”/);
});

test('1. każda gałąź zapisu – PL i EN, znak po znaku (twarde spacje)', () => {
  const przyklady = [
    // [termin, PL, EN]
    [{ od: '2036', dokladnosc: 'rok' }, `2036${S}r.`, '2036'],
    [{ od: '2027-Q1', dokladnosc: 'kwartal' }, `I${S}kw.${S}2027${S}r.`, `Q1${S}2027`],
    [{ od: '2027-Q2', dokladnosc: 'kwartal' }, `II${S}kw.${S}2027${S}r.`, `Q2${S}2027`],
    [{ od: '2027-Q3', dokladnosc: 'kwartal' }, `III${S}kw.${S}2027${S}r.`, `Q3${S}2027`],
    [{ od: '2027-Q4', dokladnosc: 'kwartal' }, `IV${S}kw.${S}2027${S}r.`, `Q4${S}2027`],
    [{ od: '2027-H1', dokladnosc: 'polrocze' }, `I${S}półr.${S}2027${S}r.`, 'H1 2027'],
    [{ od: '2027-H2', dokladnosc: 'polrocze' }, `II${S}półr.${S}2027${S}r.`, 'H2 2027'],
    [{ od: '2026-06', dokladnosc: 'miesiac' }, `czerwiec 2026${S}r.`, 'June 2026'],
    [{ od: '2026-09', dokladnosc: 'miesiac' }, `wrzesień 2026${S}r.`, 'September 2026'],
    [{ od: '2027-01-01', dokladnosc: 'dzien' }, `1 stycznia 2027${S}r.`, '1 January 2027'],
    [{ od: '2026', do: '2027', dokladnosc: 'rok' }, `2026–2027${S}r.`, '2026–2027'],
    [{ od: '2026-06', do: '2027', dokladnosc: 'miesiac', dokladnosc_do: 'rok' }, `czerwiec 2026${S}r. – 2027${S}r.`, 'June 2026 – 2027'],
    [{ od: '2027-Q1', do: '2027-Q3', dokladnosc: 'kwartal' }, `I${S}kw.${S}2027${S}r. – III${S}kw.${S}2027${S}r.`, `Q1${S}2027 – Q3${S}2027`],
    [{ od: '2028', dokladnosc: 'rok', przyblizenie: 'nie_pozniej_niz' }, `do końca 2028${S}r.`, 'by the end of 2028'],
    [{ od: '2027-Q1', dokladnosc: 'kwartal', przyblizenie: 'nie_pozniej_niz' }, `nie później niż I${S}kw.${S}2027${S}r.`, `Q1${S}2027 at the latest`],
    [{ od: '2027-12-31', dokladnosc: 'dzien', przyblizenie: 'nie_pozniej_niz' }, `nie później niż 31 grudnia 2027${S}r.`, '31 December 2027 at the latest'],
    [{ od: '2023', dokladnosc: 'rok', przyblizenie: 'koniec' }, `koniec 2023${S}r.`, 'end of 2023'],
    [{ od: '2030', dokladnosc: 'rok', przyblizenie: 'okolo' }, `ok. 2030${S}r.`, 'around 2030'],
    [{ od: '2029', dokladnosc: 'rok', przyblizenie: 'przelom' }, `przełom 2029${S}r.`, 'turn of 2029'],
    [{ od: '2027-H2', dokladnosc: 'polrocze', przyblizenie: 'wstepnie' }, `II${S}półr.${S}2027${S}r. (wstępnie)`, 'H2 2027 (preliminary)'],
    [{ od: '2027', dokladnosc: 'rok', przyblizenie: 'dokladnie' }, `2027${S}r.`, '2027'],
  ];
  for (const [x, oczPl, oczEn] of przyklady) {
    assert.equal(formatTerminu(x, 'pl'), oczPl, `PL ${opis(x)}`);
    assert.equal(formatTerminu(x, 'en'), oczEn, `EN ${opis(x)}`);
  }
  for (const [w, oczPl, oczEn] of PRZED_WIELKOSCI) {
    assert.equal(iloscTerminu(w, 'pl'), oczPl, `PL ${JSON.stringify(w)}`);
    assert.equal(iloscTerminu(w, 'en'), oczEn, `EN ${JSON.stringify(w)}`);
  }
  assert.equal(kluczJednostki('zł/kWh netto'), 'zl_kwh_netto');
  assert.equal(kluczJednostki('mln zł'), 'mln_zl');
});

test('2. cały kalendarz.json: zapis = zapis sprzed M2c (PL i EN); każdy termin i wielkość da się zapisać', (t) => {
  const przed = new Map(PRZED.map(([x, p, e]) => [opis(x), { pl: p, en: e }]));
  const wielkosci = new Map(PRZED_WIELKOSCI.map(([w, p, e]) => [JSON.stringify(w), { pl: p, en: e }]));
  let porownane = 0;
  let nowe = 0;
  for (const [nazwa, x] of terminyDanych()) {
    const stary = przed.get(opis(x));
    for (const j of JEZYKI) {
      const zapis = formatTerminu(x, j);
      assert.doesNotMatch(zapis, /undefined|NaN|null|\{|\}/, `${nazwa} (${j}): „${zapis}”`);
      if (stary) assert.equal(zapis, stary[j], `${nazwa} (${j}) różni się od zapisu sprzed M2c`);
      if (x.wielkosc) {
        const w = wielkosci.get(JSON.stringify(x.wielkosc));
        const ilosc = iloscTerminu(x.wielkosc, j);
        if (w) assert.equal(ilosc, w[j], `${nazwa} – wielkość (${j})`);
        else assert.doesNotMatch(ilosc, /undefined|NaN/, `${nazwa} – wielkość (${j}): „${ilosc}”`);
      }
    }
    if (stary) porownane++;
    else nowe++;
  }
  // Dziś (11.12.2026) wszystkie 27 terminów mają zapis „przed”; nowe terminy w danych sprawdza tylko test 1 (gałęzie).
  assert.ok(porownane >= 1, 'żaden termin z danych nie ma zapisu sprzed M2c');
  t.diagnostic(`porównane z zapisem sprzed M2c: ${porownane} terminów (×2 języki), nowe bez zapisu „przed”: ${nowe}`);
});

test('3. słowniki wskazują na wzory z pliku (jedno źródło); PL i EN mają te same wzory i jednostki', () => {
  const slowniki = { pl, en };
  assert.deepEqual(Object.keys(FORMATY_TERMINOW.pl), Object.keys(FORMATY_TERMINOW.en), 'FORMATY_TERMINOW: inne klucze PL i EN');
  assert.deepEqual(Object.keys(JEDNOSTKI.pl), Object.keys(JEDNOSTKI.en), 'JEDNOSTKI: inne klucze PL i EN');
  for (const j of JEZYKI) {
    for (const [nazwa, wzor] of Object.entries(FORMATY_TERMINOW[j])) assert.equal(slowniki[j][`karta.kal_${nazwa}`], wzor, `${j}.js: karta.kal_${nazwa} nie wskazuje na src/kalendarz-format.js`);
    for (const [nazwa, wzor] of Object.entries(JEDNOSTKI[j])) assert.equal(slowniki[j][`karta.kal_ilosc.${nazwa}`], wzor, `${j}.js: karta.kal_ilosc.${nazwa} nie wskazuje na src/kalendarz-format.js`);
    // Żadnej jednostki tylko w słowniku (poza plikiem).
    const wSlowniku = Object.keys(slowniki[j]).filter((k) => k.startsWith('karta.kal_ilosc.')).map((k) => k.slice('karta.kal_ilosc.'.length));
    assert.deepEqual(wSlowniku.sort(), Object.keys(JEDNOSTKI[j]).sort(), `${j}.js: karta.kal_ilosc.* inne niż JEDNOSTKI`);
  }
  for (const [, x] of terminyDanych()) if (x.wielkosc) assert.ok(kluczJednostki(x.wielkosc.jednostka) in JEDNOSTKI.pl, `jednostka „${x.wielkosc.jednostka}” bez wzoru`);
});

test('4. jezyk.js: LOCALE i formatMiesiaca z pliku (cała strona: GEM, plan PSE, kalendarz)', () => {
  const miesiace = [];
  for (let r = 2000; r <= 2040; r++) for (let m = 1; m <= 12; m++) miesiace.push(`${r}-${String(m).padStart(2, '0')}`);
  try {
    for (const j of JEZYKI) {
      ustawJezyk(j);
      assert.equal(LOCALE, LOKALE[j]);
      for (const m of miesiace) assert.equal(formatMiesiaca(m), nazwaMiesiaca(m, j), `${j}: ${m}`);
    }
  } finally {
    ustawJezyk('pl');
  }
  assert.deepEqual(LOKALE, { pl: 'pl-PL', en: 'en-GB' });
  assert.equal(nazwaMiesiaca('2024-01', 'pl'), 'styczeń 2024');
  assert.equal(nazwaMiesiaca('2026-09', 'pl'), 'wrzesień 2026');
  assert.equal(nazwaMiesiaca('2024-01', 'en'), 'January 2024');
  assert.equal(nazwaMiesiaca('2026-09', 'en'), 'September 2026');
});

test('5. publikacja: dist/data/kalendarz-format.mjs = src bajt w bajt; sha256, wersja i eksporty w teksty-mcp.json', async () => {
  const plik = resolve(DIST, PLIK_FORMATU_TERMINOW);
  assert.ok(existsSync(plik), `brak dist/${PLIK_FORMATU_TERMINOW} – najpierw vite build`);
  const kod = readFileSync(ZRODLO);
  assert.ok(readFileSync(plik).equals(kod), `dist/${PLIK_FORMATU_TERMINOW} różni się od ${ZRODLO_FORMATU_TERMINOW}`);
  const opisPliku = JSON.parse(readFileSync(resolve(DIST, PLIK_TEKSTOW_MCP), 'utf-8')).formatowanie_terminow;
  assert.ok(opisPliku, 'teksty-mcp.json bez pola formatowanie_terminow');
  assert.equal(opisPliku.plik, `/${PLIK_FORMATU_TERMINOW}`);
  assert.equal(opisPliku.sha256, createHash('sha256').update(kod).digest('hex'), 'sha256 w teksty-mcp.json ≠ sha256 pliku');
  assert.equal(opisPliku.wersja, format.WERSJA_FORMATU_TERMINOW);
  assert.deepEqual(opisPliku.jezyki, JEZYKI);
  assert.deepEqual(opisPliku.eksporty, Object.keys(format).sort());
  // Kopia z dist działa sama (jak u serwera): ten sam zapis całego kalendarza.
  const kopia = await import(`${pathToFileURL(plik).href}?kopia`);
  for (const [nazwa, x] of terminyDanych())
    for (const j of JEZYKI) {
      assert.equal(kopia.formatTerminu(x, j), formatTerminu(x, j), `kopia z dist: ${nazwa} (${j})`);
      if (x.wielkosc) assert.equal(kopia.iloscTerminu(x.wielkosc, j), iloscTerminu(x.wielkosc, j));
    }
});
