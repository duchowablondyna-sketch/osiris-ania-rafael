// Katalog źródeł (zrodla/katalog.json, automatyzacja krok 2, decyzje Ani 2.12.2026): sprawdzian spójności
// katalogu z ZRODLA.md i ze skryptami. Uruchom: node --test scripts/testy-katalog.mjs (także w npm run sprawdz).
// 1. Katalog poprawny (pola, słowniki, adresy https). 2. Znacznik <!-- zrodlo: id --> w ZRODLA.md ↔ karta.
// 3. Poziom weryfikacji i data sprawdzenia w karcie = we wpisie ZRODLA.md. 4. Każdy host z adresów w scripts/ ma kartę.
// Katalog na razie tylko opisuje – skrypty z niego nie czytają (podłączenie: osobny etap).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join, relative, basename } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const katalog = JSON.parse(readFileSync(resolve(REPO, 'zrodla/katalog.json'), 'utf-8'));
const karty = katalog.zrodla;
const zrodlaMd = readFileSync(resolve(REPO, 'ZRODLA.md'), 'utf-8');

// Hosty z adresów w scripts/, które NIE są połączeniem – każdy z powodem (decyzja Ani 2.12.2026).
const WYJATKI_HOSTOW = {
  'creativecommons.org': 'link do tekstu licencji CC BY 4.0 zapisany w danych GEM (scripts/wyciag-gem.py) – skrypt się z nim nie łączy',
  'schemas.openxmlformats.org': 'nazwa przestrzeni nazw XML formatu XLSX (scripts/wyciag-gem.py) – to nie adres do pobrania',
  'www.sitemaps.org': 'nazwa przestrzeni nazw XML pliku sitemap.xml (scripts/jezyki.mjs, SEO 1.01.2027) – to nie adres do pobrania',
  'www.w3.org': 'nazwa przestrzeni nazw xhtml (hreflang) w sitemap.xml (scripts/jezyki.mjs, SEO 1.01.2027) – to nie adres do pobrania',
};

const POLA = ['id', 'nazwa', 'wydawca', 'adresy', 'rodzaj', 'odczyt', 'licencja', 'warunki_url', 'robots',
  'czestotliwosc', 'poziom_weryfikacji', 'data_sprawdzenia', 'uzywane_w', 'zrodla_md', 'uwagi'];
const RODZAJE_PLIKOWE = ['plik', 'kafelki', 'wlasne'];

const adresyKarty = (k) => Object.values(k.adresy).flat().filter((a) => a !== null);
const hostyKatalogu = new Set(karty.flatMap(adresyKarty).map((a) => new URL(a).hostname));
const dataIso = (tekst) => {
  const [d, m, r] = tekst.split('.');
  return `${r}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
};

// Wpis w ZRODLA.md: od znacznika do następnego nagłówka (dowolnego poziomu).
function wpisy() {
  const linie = zrodlaMd.split('\n');
  const wynik = new Map();
  linie.forEach((linia, i) => {
    const z = linia.match(/^<!-- zrodlo: ([a-z0-9-]+) -->$/);
    if (!z) return;
    const koniec = linie.findIndex((l, j) => j > i && /^#{1,6} /.test(l));
    assert.ok(!wynik.has(z[1]), `znacznik ${z[1]} w ZRODLA.md dwa razy`);
    assert.match(linie[i - 1] ?? '', /^#{1,6} /, `znacznik ${z[1]} nie stoi zaraz pod nagłówkiem (linia ${i + 1})`);
    wynik.set(z[1], linie.slice(i + 1, koniec === -1 ? undefined : koniec).join('\n'));
  });
  return wynik;
}

function plikiSkryptow(katalogDir) {
  return readdirSync(katalogDir, { withFileTypes: true }).flatMap((w) => {
    const sciezka = join(katalogDir, w.name);
    if (w.isDirectory()) return plikiSkryptow(sciezka);
    if (!/\.(mjs|js|py)$/.test(w.name) || basename(w.name).startsWith('testy')) return [];
    return [sciezka];
  });
}

test('katalog: każda karta ma wszystkie pola, unikalne id i wartości ze słowników', () => {
  const sl = katalog.slowniki;
  const id = new Set();
  for (const k of karty) {
    for (const p of POLA) assert.ok(p in k, `${k.id}: brak pola ${p}`);
    assert.match(k.id, /^[a-z0-9-]+$/, `${k.id}: id tylko małe litery, cyfry i „-”`);
    assert.ok(!id.has(k.id), `${k.id}: id powtórzone`);
    id.add(k.id);
    assert.ok(sl.rodzaj.includes(k.rodzaj), `${k.id}: rodzaj „${k.rodzaj}” spoza słownika`);
    assert.ok(sl['odczyt.kiedy'].includes(k.odczyt.kiedy), `${k.id}: odczyt.kiedy „${k.odczyt.kiedy}” spoza słownika`);
    assert.ok(sl['licencja.status'].includes(k.licencja.status), `${k.id}: licencja.status spoza słownika`);
    assert.ok(Array.isArray(k.odczyt.pomijaj), `${k.id}: odczyt.pomijaj ma być listą`);
    assert.ok(k.uzywane_w.length > 0 && k.uzywane_w.every((u) => sl.uzywane_w.includes(u)), `${k.id}: uzywane_w spoza słownika`);
    assert.ok(k.nazwa && k.wydawca, `${k.id}: pusta nazwa albo wydawca („do potwierdzenia”, gdy nie wiemy)`);
    if (k.licencja.status === 'podana') assert.ok(k.licencja.nazwa && k.licencja.url, `${k.id}: licencja podana bez nazwy albo linku`);
  }
});

test('katalog: adresy https, a pliki mają ostatnia_wersja, API/RSS/strony – ostatnio_widziany (zamiast SHA)', () => {
  for (const k of karty) {
    const adresy = adresyKarty(k);
    assert.ok(adresy.length > 0, `${k.id}: brak adresu`);
    for (const a of [...adresy, k.warunki_url, k.licencja.url, k.robots.url].filter(Boolean)) {
      assert.equal(new URL(a).protocol, 'https:', `${k.id}: adres nie https – ${a}`);
    }
    if (RODZAJE_PLIKOWE.includes(k.rodzaj)) {
      assert.ok('ostatnia_wersja' in k && !('ostatnio_widziany' in k), `${k.id}: plik – pole ostatnia_wersja (bez ostatnio_widziany)`);
      if (k.ostatnia_wersja?.sha256) assert.match(k.ostatnia_wersja.sha256, /^[0-9a-f]{64}$/, `${k.id}: zły SHA-256`);
    } else {
      assert.ok('ostatnio_widziany' in k && !('ostatnia_wersja' in k), `${k.id}: API/RSS/strona – pole ostatnio_widziany (bez SHA)`);
    }
    if (k.robots.sprawdzono) assert.match(k.robots.sprawdzono, /^\d{4}-\d{2}-\d{2}$/, `${k.id}: data robots.txt RRRR-MM-DD`);
  }
});

test('ZRODLA.md ↔ katalog: każdy znacznik ma kartę, każda karta z zrodla_md ma znacznik', () => {
  const w = wpisy();
  const id = new Set(karty.map((k) => k.id));
  for (const znacznik of w.keys()) assert.ok(id.has(znacznik), `znacznik ${znacznik} w ZRODLA.md bez karty w katalogu`);
  for (const k of karty) {
    if (k.zrodla_md === null) {
      assert.ok(/ZRODLA\.md|BEZPIECZENSTWO\.md/.test(k.uwagi), `${k.id}: bez wpisu w ZRODLA.md – w uwagach napisać, gdzie jest opis`);
      continue;
    }
    assert.equal(k.zrodla_md, k.id, `${k.id}: zrodla_md ma być równe id`);
    assert.ok(w.has(k.id), `${k.id}: brak znacznika <!-- zrodlo: ${k.id} --> w ZRODLA.md`);
  }
});

test('ZRODLA.md ↔ katalog: poziom weryfikacji i data sprawdzenia zgodne', () => {
  const w = wpisy();
  for (const k of karty.filter((k) => k.zrodla_md !== null)) {
    const tekst = w.get(k.id);
    assert.ok(tekst !== undefined, `${k.id}: brak wpisu ze znacznikiem w ZRODLA.md`);
    const poziom = tekst.match(/\*\*Poziom weryfikacji:\*\*\s*\**\s*([0-4])/);
    const data = tekst.match(/\*\*Data sprawdzenia:\*\*\s*(\d{1,2}\.\d{1,2}\.\d{4})/);
    assert.ok(poziom, `${k.id}: we wpisie ZRODLA.md brak „Poziom weryfikacji”`);
    assert.ok(data, `${k.id}: we wpisie ZRODLA.md brak „Data sprawdzenia”`);
    assert.equal(k.poziom_weryfikacji, Number(poziom[1]), `${k.id}: poziom w karcie ≠ ZRODLA.md`);
    assert.equal(k.data_sprawdzenia, dataIso(data[1]), `${k.id}: data sprawdzenia w karcie ≠ ZRODLA.md`);
  }
});

test('scripts/ → katalog: każdy host z adresów w skryptach ma kartę (albo wyjątek z powodem)', () => {
  for (const [host, powod] of Object.entries(WYJATKI_HOSTOW)) assert.ok(powod.length > 20, `wyjątek ${host} bez powodu`);
  const brak = [];
  for (const plik of plikiSkryptow(resolve(REPO, 'scripts'))) {
    const tekst = readFileSync(plik, 'utf-8');
    for (const [, host] of tekst.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) {
      if (!hostyKatalogu.has(host) && !(host in WYJATKI_HOSTOW)) brak.push(`${host} (${relative(REPO, plik)})`);
    }
  }
  assert.deepEqual([...new Set(brak)], [], `hosty bez karty w zrodla/katalog.json: ${[...new Set(brak)].join(', ')}`);
});
