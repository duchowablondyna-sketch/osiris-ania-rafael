// Formularz „Zamów Kartę lokalizacji” (decyzje Ani 30.12.2026, droga B): listonosz cloudflare/formularz/worker.js
// i formularz na mapie. Uruchom: node --test scripts/testy-formularz.mjs (także w npm run sprawdz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import listonosz, { sprawdzZgloszenie, trescMaila } from '../cloudflare/formularz/worker.js';

const KATALOG = resolve(import.meta.dirname, '..');
const plik = (p) => readFileSync(resolve(KATALOG, p), 'utf-8');
const TERAZ = 1_800_000_000_000;
const dobre = (inne = {}) => ({ imie: 'Jan Kowalski, ACME', email: 'jan@acme.pl', telefon: '', mw: '30', miejsce: 'Włocławek',
  rok: '2028', rodzaj: 'zaklad', uwagi: 'Linia 1\nLinia 2', zgoda: true, strona_www: '', jezyk: 'pl', t: TERAZ - 10_000, ...inne });

test('Listonosz: poprawne zgłoszenie przechodzi; pułapki na roboty udają sukces bez wysyłki', () => {
  const w = sprawdzZgloszenie(dobre(), TERAZ);
  assert.equal(w.ok, true);
  assert.equal(w.pola.uwagi, 'Linia 1\nLinia 2', 'uwagi zachowują nowe linie');
  assert.deepEqual(sprawdzZgloszenie(dobre({ strona_www: 'http://spam' }), TERAZ), { pulapka: true });
  assert.deepEqual(sprawdzZgloszenie(dobre({ t: TERAZ - 1000 }), TERAZ), { pulapka: true }, 'szybciej niż 3 s');
  assert.deepEqual(sprawdzZgloszenie(dobre({ t: undefined }), TERAZ), { pulapka: true });
});

test('Listonosz: brak imienia, zły e-mail, brak zgody, za długie pola – odrzucone', () => {
  assert.equal(sprawdzZgloszenie(dobre({ imie: '  ' }), TERAZ).blad, 'brak:imie');
  assert.equal(sprawdzZgloszenie(dobre({ email: 'jan@' }), TERAZ).blad, 'email');
  assert.equal(sprawdzZgloszenie(dobre({ zgoda: 'true' }), TERAZ).blad, 'brak:zgoda', 'zgoda tylko jako true');
  assert.equal(sprawdzZgloszenie(dobre({ uwagi: 'x'.repeat(3001) }), TERAZ).blad, 'za_dlugie:uwagi');
  assert.equal(sprawdzZgloszenie(dobre({ rodzaj: 'cokolwiek' }), TERAZ).pola.rodzaj, '', 'rodzaj spoza listy – pusty');
});

test('Listonosz: temat bez nowych linii (wstrzyknięcie nagłówków), treść z polami', () => {
  const { pola } = sprawdzZgloszenie(dobre({ imie: 'Jan\r\nBcc: x@y.pl' }), TERAZ);
  const { subject, text } = trescMaila(pola);
  assert.doesNotMatch(subject, /[\r\n]/);
  assert.equal(subject, 'Karta lokalizacji – 30 MW · Włocławek – Jan Bcc: x@y.pl');
  assert.match(text, /E-mail: jan@acme\.pl/);
  assert.match(text, /Rodzaj inwestycji: zaklad/);
});

test('Listonosz: tylko POST /api/karta z naszej strony; wysyła na ADRES_DO z odpowiedzią do zgłaszającego', async () => {
  const wyslane = [];
  const env = { ADRES_DO: 'odbiorca@example.com', EMAIL: { send: async (m) => wyslane.push(m) } };
  const zapytanie = (opcje = {}) => new Request('https://energysourcemap.com/api/karta', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://energysourcemap.com', ...opcje.headers },
    body: JSON.stringify(opcje.dane ?? dobre({ t: Date.now() - 10_000 })),
  });
  assert.equal((await listonosz.fetch(new Request('https://energysourcemap.com/inne'), env)).status, 404);
  assert.equal((await listonosz.fetch(new Request('https://energysourcemap.com/api/karta'), env)).status, 405);
  assert.equal((await listonosz.fetch(zapytanie({ headers: { Origin: 'https://zla-strona.pl' } }), env)).status, 403);
  const ok = await listonosz.fetch(zapytanie(), env);
  assert.equal(ok.status, 200);
  assert.equal(wyslane.length, 1);
  assert.equal(wyslane[0].to, 'odbiorca@example.com');
  assert.equal(wyslane[0].replyTo, 'jan@acme.pl');
  assert.equal(wyslane[0].from.email, 'formularz@energysourcemap.com');
  const robot = await listonosz.fetch(zapytanie({ dane: dobre({ strona_www: 'x', t: Date.now() - 10_000 }) }), env);
  assert.equal(robot.status, 200);
  assert.equal(wyslane.length, 1, 'robot – nic nie wysłano');
  const blad = await listonosz.fetch(zapytanie(), { ADRES_DO: 'odbiorca@example.com', EMAIL: { send: async () => { throw Object.assign(new Error('x'), { code: 'E_DELIVERY_FAILED' }); } } });
  assert.equal(blad.status, 502);
});

test('Listonosz: w repo nie ma adresu odbiorcy – tylko zmienna ADRES_DO z panelu', () => {
  const kod = plik('cloudflare/formularz/worker.js');
  assert.doesNotMatch(kod, /gmail\.com/i);
  assert.match(kod, /to: env\.ADRES_DO/);
});

test('Formularz na mapie: karta „zamow”, pułapka, zgoda, teksty PL i EN, wysyłka na /api/karta', () => {
  const mapa = plik('mapa/index.html');
  assert.match(mapa, /data-karta="zamow"/);
  assert.match(mapa, /name="strona_www" tabindex="-1"/);
  assert.match(mapa, /name="zgoda" required/);
  for (const d of [pl, en]) {
    for (const k of ['karta_duza.tytul.zamow', 'karta_duza.zrodla_zamow', 'zamow.wstep', 'zamow.zgoda', 'zamow.dane', 'zamow.ok', 'zamow.blad', 'zamow.wyslij']) {
      assert.equal(typeof d[k], 'string', k);
    }
    assert.doesNotMatch(d['zamow.wstep'] + d['zamow.dane'], /zł|PLN|€|\$|bezpłat|free of charge/i, 'bez ceny Karty (słowo „ceny” prądu – dozwolone)');
  }
  assert.match(plik('src/formularz-karty.js'), /fetch\('\/api\/karta'/);
});

// Test Ani na iPhonie (1.01.2027): Safari przybliżał stronę po dotknięciu pola (czcionka 14 px), link do polityki miał
// domyślny kolor przeglądarki, a zdanie o danych stało dwa razy (pod zgodą i w „Źródłach” karty).
test('telefon: pola formularza mają co najmniej 16 px (bez przybliżania w Safari); komputer bez zmian', () => {
  const css = readFileSync(resolve(import.meta.dirname, '..', 'src/style.css'), 'utf-8');
  const telefon = [...css.matchAll(/@media \(max-width: 640px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');
  const blok = telefon.match(/\.zamow input\[type='text'\],[\s\S]*?\.zamow textarea \{([^}]*)\}/);
  assert.ok(blok, 'brak reguły pól formularza w bloku telefonu');
  const px = Number(blok[1].match(/font-size:\s*(\d+)px/)?.[1]);
  assert.ok(px >= 16, `czcionka pól na telefonie: ${px}px`);
  assert.match(css, /\.zamow textarea \{\n  border[\s\S]*?font-size: 0\.875rem|\.zamow select,\n\.zamow textarea \{[\s\S]*?font-size: 0\.875rem/, 'komputer: 0.875rem jak dotąd');
});
test('link „Polityka prywatności” pod zgodą jest złoty; w „Źródłach” karty inne zdanie niż pod zgodą', () => {
  const css = readFileSync(resolve(import.meta.dirname, '..', 'src/style.css'), 'utf-8');
  assert.match(css, /\.zamow__dane a \{\n  color: var\(--zloto\);/);
  for (const s of [pl, en]) {
    assert.notEqual(s['karta_duza.zrodla_zamow'], s['zamow.dane']);
    assert.ok(!s['zamow.dane'].includes(s['karta_duza.zrodla_zamow'].split(/[.–]/)[0]), 'to samo zdanie w dwóch miejscach');
  }
  assert.match(pl['karta_duza.zrodla_zamow'], /„Źródła i licencje”/);
  assert.match(en['karta_duza.zrodla_zamow'], /“Sources and licences”/);
});
