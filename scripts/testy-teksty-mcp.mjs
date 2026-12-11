// Plik /data/teksty-mcp.json dla serwera MCP (M2b, decyzje Ani 11.12.2026) – zdania wprost ze słowników strony.
// 1. Każdy klucz z listy (scripts/teksty-mcp.mjs) jest w pliku, ma PL i EN; nie ma kluczy spoza listy.
// 2. Zdania identyczne ze słownikiem (po wstawieniu dat {{@dane:…}} i zdjęciu HTML); wzory {nazwa} po wstawieniu wartości
//    dają dokładnie to samo co funkcja słownika. Porównanie liczone tu własnymi funkcjami, nie kodem wtyczki.
// 3. Grupy kompletne (tyle kal.*, slownik.* … co w słowniku), tłumaczenia cytatów PSE i OSD – wszystkie.
// 4. Bez {{ i HTML; adresy linków jak w HTML słownika; daty stopki z plików danych (jak S1).
// 5. Strona dla gości nie korzysta z pliku (żaden HTML ani JS go nie wspomina).
// Uruchomienie po zbudowaniu strony (npm run sprawdz buduje ją przed testami): node --test scripts/testy-teksty-mcp.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import cytatyPse from '../src/teksty/cytaty-pse.js';
import cytatyOsd from '../src/teksty/cytaty-osd.js';
import { wypelnij } from './jezyki.mjs';
import { kluczeMcp, PRZEDROSTKI_MCP, KLUCZE_MCP, PLIK_TEKSTOW_MCP } from './teksty-mcp.mjs';

const KATALOG = resolve(import.meta.dirname, '..');
const SCIEZKA = join(KATALOG, 'dist', PLIK_TEKSTOW_MCP);
const SLOWNIKI = { pl, en };

// Własne, proste odpowiedniki (niezależne od scripts/teksty-mcp.mjs).
const naTekst = (html) => html.replace(/<span id="([\w-]+)">[^<]*<\/span>/g, '{$1}').replace(/<[^>]*>/g, '');
const adresy = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const zDatami = (tekst, jezyk) => wypelnij(tekst, jezyk, 'mapa');

const plik = () => {
  assert.ok(existsSync(SCIEZKA), `Brak ${SCIEZKA} – najpierw zbuduj stronę (npm run sprawdz robi to sam)`);
  return JSON.parse(readFileSync(SCIEZKA, 'utf-8'));
};

test('0. budowa pliku: wersja, czas zbudowania, rozmiar', () => {
  const t = plik();
  assert.equal(t.wersja, 1);
  assert.match(t.zbudowano, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.ok(statSync(SCIEZKA).size < 150_000, `plik ma ${statSync(SCIEZKA).size} B – podejrzanie duży`);
});

test('1. każdy klucz z listy jest w pliku (PL i EN), żadnego spoza listy', () => {
  const t = plik();
  const lista = kluczeMcp(pl);
  for (const k of KLUCZE_MCP) assert.ok(lista.includes(k));
  for (const k of lista) {
    assert.ok(t.teksty[k], `brak klucza „${k}” w pliku`);
    for (const j of ['pl', 'en']) assert.ok(typeof t.teksty[k][j] === 'string' && t.teksty[k][j].trim(), `„${k}”: brak tekstu ${j}`);
  }
  const nadmiar = Object.keys(t.teksty).filter((k) => !lista.includes(k));
  assert.deepEqual(nadmiar, [], `klucze spoza listy: ${nadmiar.join(', ')}`);
});

test('2. zdania identyczne ze słownikiem (napisy i wzory z {parametrami})', () => {
  const t = plik();
  for (const [k, w] of Object.entries(t.teksty)) {
    for (const [j, slownik] of Object.entries(SLOWNIKI)) {
      const v = slownik[k];
      if (typeof v === 'string') {
        assert.equal(w[j], naTekst(zDatami(v, j)), `„${k}” (${j}) różni się od słownika`);
      } else {
        assert.equal(typeof v, 'function', `„${k}” (${j}): w słowniku nie napis ani funkcja`);
        const parametry = w.parametry ?? [];
        assert.ok(parametry.length >= v.length, `„${k}”: funkcja ma ${v.length} parametrów, w pliku ${parametry.length}`);
        const wartosci = parametry.slice(0, v.length).map((_, i) => `≪${i}≫`);
        let wzor = w[j];
        parametry.slice(0, v.length).forEach((p, i) => (wzor = wzor.replaceAll(`{${p}}`, wartosci[i])));
        assert.equal(wzor, naTekst(zDatami(v(...wartosci), j)), `„${k}” (${j}): wzór po wstawieniu wartości ≠ funkcja słownika`);
      }
    }
  }
});

test('3. grupy kompletne i wszystkie tłumaczenia cytatów', () => {
  const t = plik();
  for (const p of PRZEDROSTKI_MCP) {
    const wSlowniku = Object.keys(pl).filter((k) => k.startsWith(p)).length;
    const wPliku = Object.keys(t.teksty).filter((k) => k.startsWith(p)).length;
    assert.ok(wSlowniku > 0, `grupa „${p}” pusta w słowniku`);
    assert.equal(wPliku, wSlowniku, `grupa „${p}”: w pliku ${wPliku}, w słowniku ${wSlowniku}`);
  }
  assert.deepEqual(t.cytaty.pse, cytatyPse, 'cytaty PSE w pliku ≠ src/teksty/cytaty-pse.js');
  assert.deepEqual(t.cytaty.osd, cytatyOsd, 'cytaty OSD w pliku ≠ src/teksty/cytaty-osd.js');
});

test('4. bez {{ i HTML; linki jak w słowniku; daty stopki z plików danych', () => {
  const t = plik();
  const surowy = readFileSync(SCIEZKA, 'utf-8');
  assert.ok(!surowy.includes('{{'), 'w pliku został znacznik {{…}}');
  for (const [k, w] of Object.entries(t.teksty)) {
    for (const j of ['pl', 'en']) {
      assert.ok(!/<[a-z/]/i.test(w[j]), `„${k}” (${j}): HTML w tekście`);
      const zrodlo = typeof SLOWNIKI[j][k] === 'function' ? SLOWNIKI[j][k].toString() : SLOWNIKI[j][k];
      assert.deepEqual((w.linki?.[j] ?? []).map((l) => l.url), adresy(zrodlo), `„${k}” (${j}): adresy linków ≠ słownik`);
    }
  }
  const moce = JSON.parse(readFileSync(join(KATALOG, 'public/data/moce-pse.json'), 'utf-8'));
  const dataPl = (d) => d.split('-').reverse().join('.');
  assert.ok(t.teksty['stopka.moce'].pl.includes(`stan na ${dataPl(moce.stan_na)}, dokument pobrany ${dataPl(moce.zrodlo.pobrano)}`), 'stopka.moce: daty ≠ moce-pse.json');
});

test('5. strona dla gości nie korzysta z pliku (HTML i JS go nie wspominają)', () => {
  const pliki = [];
  const zbierz = (k) => {
    for (const n of readdirSync(k)) {
      const p = join(k, n);
      if (statSync(p).isDirectory()) zbierz(p);
      else if (/\.(html|js|css)$/.test(n)) pliki.push(p);
    }
  };
  zbierz(join(KATALOG, 'dist'));
  assert.ok(pliki.length > 5);
  const wspomina = pliki.filter((p) => readFileSync(p, 'utf-8').includes('teksty-mcp'));
  assert.deepEqual(wspomina, [], `strona wspomina plik MCP: ${wspomina.join(', ')}`);
});
