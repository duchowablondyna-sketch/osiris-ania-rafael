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

// ── D6.2b: najbliższy termin w panelu „Co się zmieni?” (decyzje Ani 11.12.2026) – src/kalendarz-licz.js ──
// Ta sama reguła sortowania co kalendarz; termin mija, gdy skończy się cały jego okres (przy zakresie – okres „do”);
// N = wszystkie pozostałe terminy kalendarza; zdanie – pierwsze zdanie tekstu wpisu (lista do przeglądu Ani w PR).
import { kluczTerminu, koniecTerminu, minal, najblizszyTermin, pierwszeZdanie, wszystkieTerminy, dzisWarszawa } from '../src/kalendarz-licz.js';

test('D6.2b: koniec terminu według dokładności (dzień, miesiąc, kwartał, półrocze, rok, zakres)', () => {
  assert.equal(koniecTerminu({ od: '2027-01-01', dokladnosc: 'dzien' }), '2027-01-01');
  assert.equal(koniecTerminu({ od: '2026-02', dokladnosc: 'miesiac' }), '2026-02-28');
  assert.equal(koniecTerminu({ od: '2028-02', dokladnosc: 'miesiac' }), '2028-02-29');
  assert.equal(koniecTerminu({ od: '2027-Q1', dokladnosc: 'kwartal' }), '2027-03-31');
  assert.equal(koniecTerminu({ od: '2027-Q4', dokladnosc: 'kwartal' }), '2027-12-31');
  assert.equal(koniecTerminu({ od: '2027-H1', dokladnosc: 'polrocze' }), '2027-06-30');
  assert.equal(koniecTerminu({ od: '2026', dokladnosc: 'rok' }), '2026-12-31');
  assert.equal(koniecTerminu({ od: '2026', do: '2027', dokladnosc: 'rok' }), '2027-12-31');
  assert.ok(!minal({ od: '2026', dokladnosc: 'rok' }, '2026-12-31'), 'ostatni dzień roku – termin jeszcze trwa');
  assert.ok(minal({ od: '2026', dokladnosc: 'rok' }, '2027-01-01'));
});

test('D6.2b: najbliższy termin – pierwszy niezakończony w kolejności kalendarza; N = pozostałe terminy', () => {
  const wpisy = W.filter((w) => w.poziom_weryfikacji >= 1);
  const wszystkie = wszystkieTerminy(wpisy).length;
  const id = (dzis) => {
    const { najblizszy: n, pozostale } = najblizszyTermin(wpisy, dzis);
    assert.equal(pozostale, n ? wszystkie - 1 : wszystkie, `${dzis}: N`);
    return n && `${n.wpis.id}/${n.termin.id}`;
  };
  // Dzień planu D6.2b: „do końca 2026 r.” EJ1 (ten sam klucz co Rybnik 2026–2027 – pierwszy w danych, jak w kalendarzu).
  assert.equal(id('2026-12-11'), 'ej1-umowa-epc/umowa-epc');
  // Od 2027: Rybnik (zakres 2026–2027) trwa do końca 2027 i w kolejności stoi pod 2026 – zostaje najbliższy cały rok
  // (skutek reguły zatwierdzonej przez Anię 11.12.2026).
  assert.equal(id('2027-01-01'), 'rybnik-bloki-5-8/wylaczenie');
  assert.equal(id('2027-12-31'), 'rybnik-bloki-5-8/wylaczenie');
  assert.equal(id('2028-01-01'), 'rynek-mocy-uzupelniajace/ostatni-rok-dostaw');
  assert.equal(id('2099-01-01'), null, 'wszystkie minęły → brak najbliższego');
  // Kolejność: klucze sortowania nie maleją.
  const kolejne = wszystkieTerminy(wpisy).map((p) => p.termin);
  for (let i = 1; i < kolejne.length; i++) assert.ok(kluczTerminu(kolejne[i - 1]) <= kluczTerminu(kolejne[i]), `kolejność: ${kluczTerminu(kolejne[i - 1])} > ${kluczTerminu(kolejne[i])}`);
});

test('D6.2b: dzień w Warszawie, nie w UTC', () => {
  assert.equal(dzisWarszawa(new Date('2026-12-31T23:30:00Z')), '2027-01-01'); // 00:30 w Warszawie
  assert.equal(dzisWarszawa(new Date('2026-06-30T21:59:00Z')), '2026-06-30'); // 23:59 czasu letniego
});

test('D6.2b: pierwsze zdanie każdego wpisu (PL i EN) – początek tekstu, kończy się kropką, nie urwane na dacie', () => {
  for (const w of W) {
    for (const [jezyk, slownik] of [['PL', pl], ['EN', en]]) {
      const tekst = slownik[w.tekst];
      const zdanie = pierwszeZdanie(tekst);
      assert.ok(tekst.startsWith(zdanie), `${w.id} ${jezyk}: zdanie nie jest początkiem tekstu`);
      assert.match(zdanie, /[.!?]$/, `${w.id} ${jezyk}: bez kropki na końcu`);
      assert.ok(zdanie.length >= 25, `${w.id} ${jezyk}: za krótkie („${zdanie}”)`);
      assert.ok(!/\bz (\d{1,2} \p{L}+ )?\d{4} r\.$/u.test(zdanie), `${w.id} ${jezyk}: urwane na dacie dokumentu („${zdanie}”)`);
    }
  }
  // Data dokumentu po „z” nie kończy zdania; „r.” przed wielką literą – tak.
  assert.equal(pierwszeZdanie('W odpowiedzi z 23 lipca 2026 r. Ministerstwo podało X. Potem Y.'), 'W odpowiedzi z 23 lipca 2026 r. Ministerstwo podało X.');
  assert.equal(pierwszeZdanie('Ustawa wchodzi w życie 1 stycznia 2027 r. Wsparcie jest.'), 'Ustawa wchodzi w życie 1 stycznia 2027 r.');
  assert.equal(pierwszeZdanie('Program z 2020 r. podawał 2022.'), 'Program z 2020 r. podawał 2022.');
});

// ── Dopisek „termin minął” (decyzja Ani 30.12.2026, plan rozwoju 9.4) – src/kalendarz.js, ta sama reguła minal() ──
test('Termin minął: umowa EPC (do końca 2026 r.) – trwa do 31.12.2026, minęła od 1.01.2027; Rybnik 2026–2027 trwa cały 2027', () => {
  const termin = (wpis, id) => W.find((w) => w.id === wpis).terminy.find((x) => x.id === id);
  const epc = termin('ej1-umowa-epc', 'umowa-epc');
  assert.ok(!minal(epc, '2026-12-31'), '31.12.2026 – termin EPC jeszcze trwa');
  assert.ok(minal(epc, '2027-01-01'), '1.01.2027 – termin EPC minął');
  const rybnik = termin('rybnik-bloki-5-8', 'wylaczenie');
  assert.ok(!minal(rybnik, '2027-12-31'), 'Rybnik (2026–2027) – bez dopisku przez cały 2027 r.');
});

test('Termin minął: napis w obu słownikach i dopisek w kodzie karty', async () => {
  const { readFile } = await import('node:fs/promises');
  const pl = await readFile(new URL('../src/teksty/pl.js', import.meta.url), 'utf8');
  const en = await readFile(new URL('../src/teksty/en.js', import.meta.url), 'utf8');
  const kod = await readFile(new URL('../src/kalendarz.js', import.meta.url), 'utf8');
  assert.match(pl, /'karta\.kal_minal': 'termin minął'/);
  assert.match(en, /'karta\.kal_minal': 'deadline passed'/);
  assert.match(kod, /minal\(x, dzisKalendarza\)/, 'dopisek liczony tą samą regułą co „Najbliższy termin”');
});
