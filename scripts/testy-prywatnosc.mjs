// Polityka prywatności (decyzje Ani 1.01.2027): strona /polityka-prywatnosci/ i /en/privacy/, administratorzy Anna Kołodziejczyk
// i Rafael Knuth, maile trzymane 12 miesięcy od ostatniego kontaktu, link z formularza „Zamów Kartę lokalizacji”, z „O nas”
// i z rozwijanej stopki. Strona bez skryptu (jak „O nas”). Uruchom: node --test scripts/testy-prywatnosc.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { STRONY } from './jezyki.mjs';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const KATALOG = resolve(import.meta.dirname, '..');
const czytaj = (p) => readFileSync(resolve(KATALOG, p), 'utf-8');
const SZABLON = 'polityka-prywatnosci/index.html';

test('strona jest na liście stron: PL /polityka-prywatnosci/, EN /en/privacy/, i w budowaniu Vite', () => {
  assert.deepEqual(
    { plik: STRONY.prywatnosc.plik, pl: STRONY.prywatnosc.pl, en: STRONY.prywatnosc.en },
    { plik: SZABLON, pl: '/polityka-prywatnosci/', en: '/en/privacy/' },
  );
  assert.match(czytaj('vite.config.js'), /prywatnosc: resolve\(KATALOG, 'polityka-prywatnosci\/index\.html'\)/);
});

test('szablon: bez skryptu, bez wspólnej stopki, przełącznik języka, każdy klucz prywatnosc.* jest w PL i EN', () => {
  const html = czytaj(SZABLON);
  assert.ok(!/<script/i.test(html), 'strona ma być bez skryptu');
  assert.ok(html.includes('<!-- BEZ STOPKI -->') && html.includes('<!-- JEZYKI -->'));
  const klucze = [...html.matchAll(/\{\{(prywatnosc\.[\w.]+)\}\}/g)].map((m) => m[1]);
  assert.ok(klucze.length >= 25, `za mało tekstów: ${klucze.length}`);
  for (const k of klucze) {
    assert.equal(typeof pl[k], 'string', `pl: ${k}`);
    assert.equal(typeof en[k], 'string', `en: ${k}`);
  }
  // Adres kontaktowy zapisany encjami (jak w „O nas”), nie zwykłym tekstem.
  assert.ok(!html.includes('kontakt@energysourcemap.com'));
  assert.ok(html.includes('&#107;&#111;&#110;&#116;&#97;&#107;&#116;&#64;'));
});

test('treść: administratorzy, zgoda z formularza, 12 miesięcy, brak ciasteczek, NASA, UODO – w obu językach', () => {
  const tekst = (s) => Object.entries(s).filter(([k]) => k.startsWith('prywatnosc.')).map(([, v]) => v).join(' ');
  for (const [jezyk, s, wzory] of [
    ['pl', pl, [/Anna Kołodziejczyk i Rafael Knuth/, /art\. 6 ust\. 1 lit\. a RODO/, /12\u00a0miesięcy od ostatniego kontaktu/, /nie używa ciasteczek/, /gibs\.earthdata\.nasa\.gov/, /uodo\.gov\.pl/]],
    ['en', en, [/Anna Kołodziejczyk and Rafael Knuth/, /Article 6\(1\)\(a\) GDPR/, /12\u00a0months from our last contact/, /does not use cookies/, /gibs\.earthdata\.nasa\.gov/, /uodo\.gov\.pl/]],
  ]) {
    const t = tekst(s);
    for (const w of wzory) assert.match(t, w, `${jezyk}: ${w}`);
  }
  // Te same fakty, które strona obiecuje w formularzu: „Strona ich nie zapisuje”.
  assert.match(pl['zamow.dane'], /nie zapisuje/);
  assert.match(pl['prywatnosc.formularz_droga'], /nie zapisuje danych z formularza w żadnej bazie/);
});

test('linki do polityki: formularz (pod zgodą), „O nas” (na dole), rozwijana stopka – w szablonach', () => {
  assert.match(czytaj('mapa/index.html'), /<p class="zamow__dane">\{\{zamow\.dane\}\} <a href="\{\{@adres:prywatnosc\}\}">\{\{zamow\.polityka\}\}<\/a><\/p>/);
  assert.match(czytaj('o-nas/index.html'), /<a href="\{\{@adres:prywatnosc\}\}">\{\{onas\.prywatnosc\}\}<\/a>/);
  const stopka = czytaj('src/czesci/stopka.html');
  assert.match(stopka, /\{\{stopka\.prywatnosc\}\}<a href="\{\{@adres:prywatnosc\}\}">\{\{stopka\.prywatnosc_link\}\}<\/a>/);
  // Wiersz stopki (© i „O nas”) bez zmian – link jest tylko w rozwijanej treści.
  const wiersz = stopka.slice(stopka.indexOf('<div class="stopka__prawo">'), stopka.indexOf('</div>'));
  assert.ok(!wiersz.includes('prywatnosc'));
});

test('po zbudowaniu (jeśli jest dist/): obie wersje istnieją, linki prowadzą do strony w tym samym języku', (t) => {
  const pliki = ['polityka-prywatnosci/index.html', 'en/privacy/index.html', 'mapa/index.html', 'en/map/index.html'];
  if (!pliki.every((p) => existsSync(resolve(KATALOG, 'dist', p)))) return t.skip('brak dist/ – uruchom vite build');
  const d = (p) => readFileSync(resolve(KATALOG, 'dist', p), 'utf-8');
  assert.match(d('polityka-prywatnosci/index.html'), /<html lang="pl">[\s\S]*<h1>Polityka prywatności<\/h1>/);
  assert.match(d('en/privacy/index.html'), /<h1>Privacy policy<\/h1>/);
  assert.ok(d('mapa/index.html').includes('href="/polityka-prywatnosci/"'));
  assert.ok(d('en/map/index.html').includes('href="/en/privacy/"'));
});
