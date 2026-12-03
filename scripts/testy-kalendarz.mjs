// Kalendarz energetyki – sprawdzian danych public/data/kalendarz.json (decyzje Ani 3.12.2026).
// Uruchom: node --test scripts/testy-kalendarz.mjs (także w npm run sprawdz).
// Pilnuje: poprawnych pól; dokładności terminu zgodnej z polem „dokladnosc”; historii zmian terminu tylko z dokumentami
// (data + miejsce w dokumencie); braku wpisów z poziomem < 1; tekstu PL i EN dla każdego wpisu; braku dat z mediów.
// Test nie sprawdzi, czy liczba zgadza się z dokumentem – to robi Ania (poziom 3, ZRODLA.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const KATALOG = resolve(import.meta.dirname, '..');
const dane = JSON.parse(readFileSync(resolve(KATALOG, 'public/data/kalendarz.json'), 'utf-8'));
const W = dane.wpisy;

const KATEGORIE = ['aukcja', 'ustawa', 'oplata', 'dokument', 'siec', 'elektrownia']; // „oplata” – decyzja Ani 3.12.2026
const RODZAJE = ['budowa', 'zamkniecie'];
const STATUSY = ['zapowiedz', 'projekt', 'przyjety', 'obowiazujacy'];
const PRZYBLIZENIA = ['dokladnie', 'nie_pozniej_niz', 'okolo', 'przelom', 'koniec', 'wstepnie'];
const WARUNKI = ['decyzja_KE'];
// Zapis terminu musi mieć dokładnie taką dokładność, jaką podaje źródło – ani mniej, ani więcej.
const WZOR = {
  dzien: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  miesiac: /^\d{4}-(0[1-9]|1[0-2])$/,
  kwartal: /^\d{4}-Q[1-4]$/,
  polrocze: /^\d{4}-H[12]$/,
  rok: /^\d{4}$/,
};
const DATA_DOKUMENTU = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;
const HTTPS = /^https:\/\/\S+$/;

// Początek okresu jako dzień – do porównań od ≤ do (kwartał 2027-Q2 → 2027-04-01).
function poczatek(t) {
  if (/^\d{4}$/.test(t)) return `${t}-01-01`;
  if (/^\d{4}-\d{2}$/.test(t)) return `${t}-01`;
  const q = t.match(/^(\d{4})-Q([1-4])$/);
  if (q) return `${q[1]}-${String((q[2] - 1) * 3 + 1).padStart(2, '0')}-01`;
  const h = t.match(/^(\d{4})-H([12])$/);
  if (h) return `${h[1]}-${h[2] === '1' ? '01' : '07'}-01`;
  return t;
}

function sprawdzTermin(t, gdzie) {
  assert.ok(Object.hasOwn(WZOR, t.dokladnosc), `${gdzie}: nieznana dokładność „${t.dokladnosc}”`);
  assert.match(t.od, WZOR[t.dokladnosc], `${gdzie}: „${t.od}” nie ma dokładności „${t.dokladnosc}”`);
  if (t.do !== null) {
    const dokladnoscDo = t.dokladnosc_do ?? t.dokladnosc;
    assert.ok(Object.hasOwn(WZOR, dokladnoscDo), `${gdzie}: nieznana dokładność „do” „${dokladnoscDo}”`);
    assert.match(t.do, WZOR[dokladnoscDo], `${gdzie}: „do” „${t.do}” nie ma dokładności „${dokladnoscDo}”`);
    assert.ok(poczatek(t.od) <= poczatek(t.do), `${gdzie}: „od” ${t.od} jest po „do” ${t.do}`);
  } else {
    assert.equal(t.dokladnosc_do, undefined, `${gdzie}: „dokladnosc_do” bez „do”`);
  }
  assert.ok(PRZYBLIZENIA.includes(t.przyblizenie), `${gdzie}: nieznane przybliżenie „${t.przyblizenie}”`);
}

test('plik: stan na, 11 wpisów v1, niepowtarzalne identyfikatory', () => {
  assert.match(dane.stan_na, WZOR.dzien);
  assert.equal(W.length, 11, 'wersja 1 kalendarza ma 11 wpisów (decyzja Ani 3.12.2026)');
  const id = W.map((w) => w.id);
  assert.equal(new Set(id).size, id.length, 'powtórzony identyfikator wpisu');
  for (const i of id) assert.match(i, /^[a-z0-9]+(-[a-z0-9]+)*$/, `identyfikator „${i}”`);
});

test('pola wpisu: kategoria, rodzaj, status', () => {
  for (const w of W) {
    assert.ok(KATEGORIE.includes(w.kategoria), `${w.id}: kategoria „${w.kategoria}”`);
    if (w.kategoria === 'elektrownia') assert.ok(RODZAJE.includes(w.rodzaj), `${w.id}: elektrownia bez rodzaju budowa/zamkniecie`);
    else assert.equal(w.rodzaj, null, `${w.id}: rodzaj tylko dla elektrowni`);
    assert.ok(STATUSY.includes(w.status), `${w.id}: status „${w.status}”`);
    assert.ok(Array.isArray(w.sprzecznosci), `${w.id}: brak listy „sprzecznosci”`);
  }
});

test('źródła: dokument, data, adres https, miejsce, licencja, przeczytano w całości; metadane ELI = poziom 4', () => {
  for (const w of W) {
    assert.ok(Array.isArray(w.zrodla) && w.zrodla.length > 0, `${w.id}: brak źródeł`);
    const id = w.zrodla.map((z) => z.id);
    assert.equal(new Set(id).size, id.length, `${w.id}: powtórzony identyfikator źródła`);
    for (const z of w.zrodla) {
      const gdzie = `${w.id} / ${z.id}`;
      for (const pole of ['id', 'dokument', 'wydawca', 'miejsce', 'licencja']) {
        assert.ok(typeof z[pole] === 'string' && z[pole].trim(), `${gdzie}: puste pole „${pole}”`);
      }
      assert.match(z.data, DATA_DOKUMENTU, `${gdzie}: data dokumentu`);
      assert.ok(z.data <= dane.stan_na, `${gdzie}: data dokumentu po „stan_na”`);
      assert.match(z.url, HTTPS, `${gdzie}: adres`);
      assert.ok(['oryginal', 'omowienie'].includes(z.rodzaj), `${gdzie}: rodzaj „${z.rodzaj}”`);
      assert.ok(Number.isInteger(z.poziom) && z.poziom >= 1 && z.poziom <= 4, `${gdzie}: poziom ${z.poziom}`);
      // Poziom 1 i wyżej = dokument przeczytany w całości (ZRODLA.md); fragment to poziom 0, a 0 nie trafia na stronę.
      assert.equal(z.przeczytano, 'calosc', `${gdzie}: poziom ≥ 1 wymaga przeczytania w całości`);
      if (z.poziom === 3) assert.ok(z.poziom_opis?.trim(), `${gdzie}: poziom 3 bez opisu, kto i kiedy sprawdził`);
      if (z.sha256 !== undefined) assert.match(z.sha256, /^[0-9a-f]{64}$/, `${gdzie}: sha256`);
      if (z.metadane_eli !== undefined) {
        assert.equal(z.metadane_eli.poziom, 4, `${gdzie}: metadane z API ELI to poziom 4 (tylko numer, tytuł, data)`);
        assert.match(z.metadane_eli.sprawdzono, WZOR.dzien, `${gdzie}: data sprawdzenia metadanych`);
        assert.match(z.url, /^https:\/\/api\.sejm\.gov\.pl\/eli\/acts\/(DU|MP)\/\d{4}\/\d+\/text\.pdf$/, `${gdzie}: metadane ELI bez adresu ELI`);
      }
    }
  }
});

test('poziom wpisu: co najmniej 1 i równy najniższemu poziomowi jego źródeł', () => {
  for (const w of W) {
    assert.ok(Number.isInteger(w.poziom_weryfikacji), `${w.id}: poziom nie jest liczbą całkowitą`);
    assert.ok(w.poziom_weryfikacji >= 1, `${w.id}: poziom < 1 – taki wpis nie trafia do kalendarza`);
    assert.equal(w.poziom_weryfikacji, Math.min(...w.zrodla.map((z) => z.poziom)), `${w.id}: poziom ≠ najniższy poziom źródeł`);
  }
});

test('terminy: dokładność zgodna z polem, źródło z listy wpisu, miejsce w dokumencie, wielkość i warunek', () => {
  for (const w of W) {
    assert.ok(Array.isArray(w.terminy) && w.terminy.length > 0, `${w.id}: brak terminów`);
    const id = w.terminy.map((t) => t.id);
    assert.equal(new Set(id).size, id.length, `${w.id}: powtórzony identyfikator terminu`);
    const zrodla = new Set(w.zrodla.map((z) => z.id));
    for (const t of w.terminy) {
      const gdzie = `${w.id} / ${t.id}`;
      sprawdzTermin(t, gdzie);
      assert.ok(zrodla.has(t.zrodlo), `${gdzie}: źródło „${t.zrodlo}” spoza listy źródeł wpisu`);
      assert.ok(typeof t.miejsce === 'string' && t.miejsce.trim(), `${gdzie}: brak miejsca w dokumencie (strona / artykuł)`);
      if (t.wielkosc !== undefined) {
        assert.ok(typeof t.wielkosc.wartosc === 'number' && t.wielkosc.wartosc > 0, `${gdzie}: wielkość`);
        assert.ok(t.wielkosc.jednostka?.trim(), `${gdzie}: wielkość bez jednostki`);
      }
      if (t.warunek !== undefined) assert.ok(WARUNKI.includes(t.warunek), `${gdzie}: warunek „${t.warunek}”`);
      assert.ok(Array.isArray(t.historia), `${gdzie}: brak listy „historia”`);
    }
  }
});

test('historia zmian terminu: tylko z dokumentami (data + miejsce), od najstarszej, nie późniejsza niż obecne źródło', () => {
  let ile = 0;
  for (const w of W) {
    for (const t of w.terminy) {
      const obecne = w.zrodla.find((z) => z.id === t.zrodlo);
      let poprzednia = '';
      for (const [i, h] of t.historia.entries()) {
        const gdzie = `${w.id} / ${t.id} / historia ${i + 1}`;
        ile++;
        sprawdzTermin(h, gdzie);
        const z = h.zrodlo;
        assert.ok(z && typeof z === 'object', `${gdzie}: zmiana terminu bez dokumentu`);
        assert.ok(z.dokument?.trim(), `${gdzie}: brak nazwy dokumentu`);
        assert.match(z.data, DATA_DOKUMENTU, `${gdzie}: brak daty dokumentu`);
        assert.ok(z.miejsce?.trim(), `${gdzie}: brak strony / miejsca w dokumencie`);
        assert.match(z.url, HTTPS, `${gdzie}: adres`);
        assert.ok(['calosc', 'fragment'].includes(z.przeczytano), `${gdzie}: przeczytano „${z.przeczytano}”`);
        assert.ok(Number.isInteger(z.poziom) && z.poziom >= 1, `${gdzie}: poziom < 1 – dokument nieprzeczytany`);
        if (z.poziom >= 1) assert.equal(z.przeczytano, 'calosc', `${gdzie}: poziom ≥ 1 wymaga przeczytania w całości`);
        assert.ok(z.data >= poprzednia, `${gdzie}: historia nie jest od najstarszej`);
        assert.ok(z.data <= obecne.data, `${gdzie}: dokument z historii późniejszy niż obecne źródło`);
        poprzednia = z.data;
      }
    }
  }
  assert.ok(ile >= 1, 'brak jakiejkolwiek historii – czy przesunięcia EJ1 i Rybnika zginęły?');
});

test('daty z mediów nie trafiają do repo – lista „sprzecznosci” pusta (decyzja Ani 3.12.2026)', () => {
  for (const w of W) assert.deepEqual(w.sprzecznosci, [], `${w.id}: „sprzecznosci” – trzymamy poza repo (~/Projekty/_dane/kalendarz/)`);
});

test('teksty: każdy wpis ma zdanie PL i EN pod kal.<id>; brak kluczy kal.* bez wpisu; plan ≠ pewność', () => {
  const id = new Set(W.map((w) => w.id));
  for (const w of W) {
    assert.equal(w.tekst, `kal.${w.id}`, `${w.id}: pole „tekst” ≠ kal.<id>`);
    for (const [jezyk, slownik] of [['PL', pl], ['EN', en]]) {
      const s = slownik[w.tekst];
      assert.ok(typeof s === 'string' && s.trim().length > 20, `${w.id}: brak zdania ${jezyk}`);
    }
    // Bez obietnic: plan to nie pewność – piszemy, co dokument podaje, a nie co „będzie”.
    assert.ok(!/\bbędzie\b|\bbędą\b/i.test(pl[w.tekst]), `${w.id}: „będzie/będą” w PL – napisz „dokument podaje…”`);
    assert.ok(!/\bwill\b/i.test(en[w.tekst]), `${w.id}: „will” w EN – write "the document says…"`);
  }
  for (const k of [...Object.keys(pl), ...Object.keys(en)].filter((k) => k.startsWith('kal.'))) {
    assert.ok(id.has(k.slice(4)), `klucz ${k} bez wpisu w kalendarz.json`);
  }
});
