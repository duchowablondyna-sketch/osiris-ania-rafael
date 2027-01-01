// SEO – podstawy (PR 1, decyzja Ani 1.01.2027): robots.txt, sitemap.xml, canonical na każdej stronie i strona 404.
// Wcześniej każdy zły adres (także /robots.txt i /sitemap.xml) pokazywał stronę tytułową z kodem 200.
// Uruchom: node --test scripts/testy-seo.mjs (w npm run sprawdz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { STRONY, ADRES_SERWISU, wypelnij, zbudujSitemap, zbudujRobots, zbuduj404, PLIK_404 } from './jezyki.mjs';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const KATALOG = resolve(import.meta.dirname, '..');
const czytaj = (p) => readFileSync(resolve(KATALOG, p), 'utf-8');

test('robots.txt: wszystkim wolno (wyszukiwarki i narzędzia AI), adres mapy strony z ADRES_SERWISU', () => {
  assert.equal(zbudujRobots(), `User-agent: *\nAllow: /\n\nSitemap: ${ADRES_SERWISU}/sitemap.xml\n`);
  assert.ok(!/Disallow/.test(zbudujRobots()));
});

test('sitemap.xml: każda strona z listy STRONY po polsku i po angielsku, z parą hreflang; bez strony 404', () => {
  const s = zbudujSitemap();
  assert.match(s, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const adresy = [...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const oczekiwane = Object.values(STRONY).flatMap((x) => [x.pl, ...(x.en ? [x.en] : [])]).map((p) => ADRES_SERWISU + p);
  assert.deepEqual(adresy, oczekiwane);
  assert.equal(adresy.length, 8);
  assert.equal((s.match(/hreflang="x-default"/g) ?? []).length, 8);
  assert.ok(!s.includes('404'), 'strona 404 nie może być w mapie strony');
  for (const a of adresy) assert.ok(a.startsWith('https://energysourcemap.com/') && a.endsWith('/'), a);
});

test('canonical: każda strona w obu językach wskazuje samą siebie (ADRES_SERWISU + ścieżka tej wersji)', () => {
  for (const [strona, s] of Object.entries(STRONY)) {
    for (const jezyk of ['pl', 'en']) {
      const html = wypelnij(czytaj(s.plik), jezyk, strona);
      const linki = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(linki, [ADRES_SERWISU + (s[jezyk] ?? s.pl)], `${s.plik} (${jezyk})`);
    }
  }
});

test('strona 404: obie wersje językowe, linki w swoim języku, noindex, bez skryptu, w budowaniu Vite', () => {
  const szablon = czytaj(PLIK_404);
  assert.ok(!/<script/i.test(szablon));
  assert.match(szablon, /<meta name="robots" content="noindex" \/>/);
  const html = zbuduj404(szablon);
  assert.ok(!/\{\{|<!-- TRESC/.test(html));
  assert.ok(html.includes(`<h1>${pl['blad404.tytul']}</h1>`) && html.includes(`<h1>${en['blad404.tytul']}</h1>`));
  assert.match(html, /<section lang="pl" class="o-nas__blad">[\s\S]*href="\/mapa\/"[\s\S]*<section lang="en" class="o-nas__blad">[\s\S]*href="\/en\/map\/"/);
  assert.match(czytaj('vite.config.js'), /blad404: resolve\(KATALOG, '404\.html'\)/);
  assert.throws(() => zbuduj404('<main></main>'), /Brak znacznika <!-- TRESC:pl -->/);
});

test('po zbudowaniu (jeśli jest dist/): robots.txt, sitemap.xml i 404.html w głównym folderze strony', (t) => {
  if (!existsSync(resolve(KATALOG, 'dist', 'index.html'))) return t.skip('brak dist/ – najpierw vite build');
  for (const p of ['robots.txt', 'sitemap.xml', '404.html']) assert.ok(existsSync(resolve(KATALOG, 'dist', p)), `brak dist/${p}`);
  assert.equal(readFileSync(resolve(KATALOG, 'dist', 'robots.txt'), 'utf-8'), zbudujRobots());
  const html404 = readFileSync(resolve(KATALOG, 'dist', '404.html'), 'utf-8');
  assert.ok(html404.includes(pl['blad404.tytul']) && html404.includes(en['blad404.tytul']) && !/\{\{/.test(html404));
});
