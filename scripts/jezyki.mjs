// Wersja PL i EN z jednego szablonu strony (decyzja Ani 23.11.2026) – bez kopiowania kodu stron.
// W index.html i mapa/index.html zamiast tekstu stoi znacznik {{klucz}}; tekst bierze się ze słownika
// src/teksty/pl.js albo src/teksty/en.js. Znaczniki specjalne (wylicza je ten plik):
//   {{@adres:tytulowa}}, {{@adres:mapa}} – adres strony w języku tej wersji,
//   {{@adres-pelny}} – pełny adres tej strony (og:url),
//   {{@adres-pelny:pl}}, {{@adres-pelny:en}} – pełny adres tej strony w podanym języku (hreflang),
//   {{@dane:plik:pole}} – data z public/data/plik.json (S1, decyzja Ani 11.12.2026), np. {{@dane:moce-pse:stan_na}};
//     może stać w tekście słownika (stopka). PL 30.11.2026, EN 30 Nov 2026; brak pliku, pola albo zła data – błąd budowania.
// Przy budowaniu wtyczka tworzy też /data/teksty-mcp.json – zdania ze słowników dla serwera MCP (M2b, scripts/teksty-mcp.mjs)
// – i /data/kalendarz-format.mjs: src/kalendarz-format.js bez zmian, zapis terminów dla serwera (M2c).
// <!-- JEZYKI --> – przełącznik PL | EN (prowadzi do tej samej strony w drugim języku).
// Wtyczka Vite: przy budowaniu każda strona dostaje wersję PL (pod starym adresem) i EN (pod /en/…);
// w `npm run dev` adres /en/… pokazuje wersję angielską. Test: node --test scripts/testy-jezyki.mjs.
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import cytatyPse from '../src/teksty/cytaty-pse.js';
import cytatyOsd from '../src/teksty/cytaty-osd.js';
import { readFileSync } from 'node:fs';
import { zbudujTekstyMcp, PLIK_TEKSTOW_MCP, opisFormatuTerminow, ZRODLO_FORMATU_TERMINOW, PLIK_FORMATU_TERMINOW } from './teksty-mcp.mjs';
import * as formatTerminow from '../src/kalendarz-format.js';
import { resolve } from 'node:path';

export const SLOWNIKI = { pl, en };
// Adres strony – jedno miejsce (domena od 27.11.2026). Z niego og:url i hreflang na wszystkich stronach.
export const ADRES_SERWISU = 'https://energysourcemap.com';

// Strony i ich adresy (en: null – angielskiej wersji jeszcze nie ma).
// przelacznik: wygląd PL | EN – „tekst” (strona tytułowa, obok zegara) albo „pigulka” (mapa, para z DZIEŃ | NOC).
export const STRONY = {
  tytulowa: { plik: 'index.html', pl: '/', en: '/en/', przelacznik: 'tekst' },
  mapa: { plik: 'mapa/index.html', pl: '/mapa/', en: '/en/map/', przelacznik: 'pigulka' },
  onas: { plik: 'o-nas/index.html', pl: '/o-nas/', en: '/en/about/', przelacznik: 'tekst' },
  // Polityka prywatności (1.01.2027) – wygląd jak „O nas”, bez skryptu (test: scripts/testy-prywatnosc.mjs).
  prywatnosc: { plik: 'polityka-prywatnosci/index.html', pl: '/polityka-prywatnosci/', en: '/en/privacy/', przelacznik: 'tekst' },
};

// Daty z plików danych (S1): te same pola, z których biorą je sekcje na mapie i linijka „stan na” w panelu GDZIE (D6.2c).
// Tylko te pliki – robot PSE i ręczne aktualizacje operatorów zmieniają je, a stopka idzie za nimi przy następnym budowaniu.
export const PLIKI_DAT = ['moce-pse', 'rozdzielnie-pse', 'osd-pge', 'osd-energa'];
const KATALOG_DANYCH = resolve(import.meta.dirname, '..', 'public', 'data');
export const czytajDaneDat = () => Object.fromEntries(PLIKI_DAT.map((n) => [n, JSON.parse(readFileSync(resolve(KATALOG_DANYCH, `${n}.json`), 'utf-8'))]));

// RRRR-MM-DD → PL 30.11.2026, EN 30 Nov 2026 (en-GB, jak formatDoby w src/jezyk.js).
export function formatDatyDanych(rrrrMmDd, jezyk) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rrrrMmDd ?? '')) throw new Error(`To nie data RRRR-MM-DD: „${rrrrMmDd}”`);
  if (jezyk !== 'en') return rrrrMmDd.split('-').reverse().join('.');
  return new Date(`${rrrrMmDd}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
}

function dataZDanych(znacznik, jezyk, dane, strona) {
  const [plik, pole] = znacznik.slice('@dane:'.length).split(':');
  if (!PLIKI_DAT.includes(plik)) throw new Error(`Nieznany plik danych w {{${znacznik}}} – strona ${strona} (dozwolone: ${PLIKI_DAT.join(', ')})`);
  const wartosc = pole?.split('.').reduce((o, k) => o?.[k], dane[plik]);
  if (wartosc == null) throw new Error(`Brak pola „${pole}” w public/data/${plik}.json ({{${znacznik}}}, strona ${strona})`);
  return formatDatyDanych(wartosc, jezyk);
}

const adres = (strona, jezyk) => STRONY[strona][jezyk] ?? STRONY[strona].pl;

const doAtrybutu = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Przełącznik PL | EN. Każda nazwa języka w swoim języku (lang), bieżący – aria-current.
// „tekst”: PL | EN jak zegar (strona tytułowa); „pigulka”: dwa przyciski w szkle, jak DZIEŃ | NOC (mapa).
function przelacznik(strona, jezyk) {
  const pigulka = STRONY[strona].przelacznik === 'pigulka';
  const klasa = pigulka ? 'przelacznik__opcja' : 'jezyki__link';
  const link = (j, skrot, nazwa) =>
    `<a class="${klasa}" href="${adres(strona, j)}" lang="${j}" hreflang="${j}" aria-label="${nazwa}"` +
    `${j === jezyk ? ' aria-current="page"' : ''}>${skrot}</a>`;
  const etykieta = doAtrybutu(SLOWNIKI[jezyk]['wspolne.jezyki_etykieta']);
  if (pigulka) {
    return `<nav class="przelacznik przelacznik--jezyki" aria-label="${etykieta}">${link('pl', 'PL', 'Polski')}${link('en', 'EN', 'English')}</nav>`;
  }
  return (
    `<nav class="jezyki" aria-label="${etykieta}">` +
    `${link('pl', 'PL', 'Polski')}<span class="jezyki__kreska" aria-hidden="true">|</span>${link('en', 'EN', 'English')}</nav>`
  );
}

// Szablon strony → gotowy HTML w danym języku. Rzuca błąd, gdy brakuje tekstu (budowanie się zatrzyma).
// dane – do testów (domyślnie pliki z public/data/, czytane przy każdym wywołaniu: budowanie widzi bieżące dane).
export function wypelnij(html, jezyk, strona, dane = null) {
  const slownik = SLOWNIKI[jezyk];
  const wartosc = (klucz) => {
    if (klucz.startsWith('@dane:')) return dataZDanych(klucz, jezyk, (dane ??= czytajDaneDat()), strona);
    if (klucz.startsWith('@adres:')) return adres(klucz.slice('@adres:'.length), jezyk);
    if (klucz === '@adres-pelny') return ADRES_SERWISU + adres(strona, jezyk);
    if (klucz.startsWith('@adres-pelny:')) {
      const j = klucz.slice('@adres-pelny:'.length);
      if (!SLOWNIKI[j]) throw new Error(`Nieznany język „${j}” w znaczniku ${klucz} – strona ${strona}`);
      return ADRES_SERWISU + adres(strona, j);
    }
    const w = slownik[klucz];
    if (typeof w !== 'string') throw new Error(`Brak tekstu „${klucz}” (${jezyk}) albo to nie napis – strona ${strona}`);
    return w;
  };
  let wynik = html.replace(/<html lang="[^"]*"/, `<html lang="${jezyk}"`);
  if (wynik.includes('<!-- JEZYKI -->')) {
    if (!STRONY[strona].en) throw new Error(`Przełącznik języka na stronie ${strona}, której nie ma jeszcze po angielsku`);
    wynik = wynik.replace('<!-- JEZYKI -->', przelacznik(strona, jezyk));
  }
  // Najpierw atrybuty (cała wartość = jeden znacznik) – z zamianą cudzysłowów; potem zwykły tekst.
  wynik = wynik.replace(/="\{\{([@\w.:-]+)\}\}"/g, (_, k) => `="${doAtrybutu(wartosc(k))}"`);
  wynik = wynik.replace(/\{\{([@\w.:-]+)\}\}/g, (_, k) => wartosc(k));
  // Druga runda – znaczniki dat, które przyszły z tekstów słownika (stopka).
  wynik = wynik.replace(/\{\{(@dane:[\w.:-]+)\}\}/g, (_, k) => wartosc(k));
  return wynik;
}

// ── SEO (1.01.2027): strona 404, sitemap.xml i robots.txt – z tej samej listy stron i ADRES_SERWISU (jedno miejsce). ──
export const PLIK_404 = '404.html';
const TRESC_404 = resolve(import.meta.dirname, '..', 'src', 'czesci', '404-tresc.html');

/** Strona 404: w szablonie znaczniki <!-- TRESC:pl --> i <!-- TRESC:en --> → ta sama treść w obu językach. */
export function zbuduj404(szablon, tresc = readFileSync(TRESC_404, 'utf-8')) {
  let html = szablon;
  for (const j of ['pl', 'en']) {
    const znacznik = `<!-- TRESC:${j} -->`;
    if (!html.includes(znacznik)) throw new Error(`Brak znacznika ${znacznik} w ${PLIK_404}`);
    html = html.replace(znacznik, tresc.replace('<section ', `<section lang="${j}" `).replace(/\{\{[@\w.:-]+\}\}/g, (z) => wypelnij(z, j, 'onas')));
  }
  if (/\{\{/.test(html)) throw new Error(`Został znacznik {{…}} w ${PLIK_404}`);
  return html;
}

/** sitemap.xml: każda strona PL i EN z parą hreflang (pl, en, x-default) – jak linki w <head>. */
export function zbudujSitemap() {
  const pelny = (s, j) => ADRES_SERWISU + (s[j] ?? s.pl);
  const alternatywy = (s) =>
    [['pl', pelny(s, 'pl')], ['en', pelny(s, 'en')], ['x-default', pelny(s, 'pl')]]
      .map(([h, a]) => `    <xhtml:link rel="alternate" hreflang="${h}" href="${a}"/>`).join('\n');
  const adresy = Object.values(STRONY).flatMap((s) => (s.en ? ['pl', 'en'] : ['pl']).map((j) => `  <url>\n    <loc>${pelny(s, j)}</loc>\n${alternatywy(s)}\n  </url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${adresy.join('\n')}\n</urlset>\n`;
}

/** robots.txt: wszystkim wolno (wyszukiwarki i narzędzia AI), adres mapy strony. */
export const zbudujRobots = () => `User-agent: *\nAllow: /\n\nSitemap: ${ADRES_SERWISU}/sitemap.xml\n`;

const stronaZPliku = (plik) => Object.keys(STRONY).find((s) => STRONY[s].plik === plik.replace(/^\//, ''));

export function wtyczkaJezykow() {
  return {
    name: 'osiris-jezyki',
    // 'post' – po wtyczkach Vite: dopiero wtedy w generateBundle jest gotowy HTML (z adresami plików z hashem).
    enforce: 'post',
    // `npm run dev`: /en/ → szablon index.html (język rozpoznaje transformIndexHtml po pierwotnym adresie).
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [sciezka, zapytanie = ''] = req.url.split('?');
        const strona = Object.values(STRONY).find((s) => s.en && s.en === sciezka);
        if (strona) req.url = `/${strona.plik}${zapytanie && `?${zapytanie}`}`;
        next();
      });
    },
    transformIndexHtml(html, ctx) {
      if (!ctx.server) return html; // przy budowaniu – niżej, w generateBundle (obie wersje z gotowego HTML)
      const strona = stronaZPliku(ctx.path);
      const sciezka = (ctx.originalUrl ?? ctx.path).split('?')[0];
      const jezyk = Object.values(STRONY).some((s) => s.en === sciezka) ? 'en' : 'pl';
      return wypelnij(html, jezyk, strona);
    },
    generateBundle(_opcje, paczka) {
      for (const [strona, s] of Object.entries(STRONY)) {
        const plik = paczka[s.plik];
        if (!plik) throw new Error(`Brak ${s.plik} w gotowej stronie – wtyczka języków nie widzi HTML`);
        const szablon = String(plik.source);
        plik.source = wypelnij(szablon, 'pl', strona);
        if (s.en) this.emitFile({ type: 'asset', fileName: `${s.en.slice(1)}index.html`, source: wypelnij(szablon, 'en', strona) });
      }
      // SEO (1.01.2027): strona 404 (obie wersje językowe w jednym pliku), sitemap.xml i robots.txt.
      const plik404 = paczka[PLIK_404];
      if (!plik404) throw new Error(`Brak ${PLIK_404} w gotowej stronie`);
      plik404.source = zbuduj404(String(plik404.source));
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: zbudujSitemap() });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: zbudujRobots() });
      // M2b: zdania dla serwera MCP – z tych samych słowników i z datami z tych samych plików danych co stopka.
      const dane = czytajDaneDat();
      // M2c: zapis terminów – bajty pliku źródłowego bez zmian (bez Vite); sha256 tych bajtów idzie do teksty-mcp.json.
      const kodFormatu = readFileSync(resolve(import.meta.dirname, '..', ZRODLO_FORMATU_TERMINOW));
      this.emitFile({ type: 'asset', fileName: PLIK_FORMATU_TERMINOW, source: kodFormatu });
      const teksty = zbudujTekstyMcp({
        slowniki: SLOWNIKI,
        cytaty: { pse: cytatyPse, osd: cytatyOsd },
        wypelnijDaty: (tekst, jezyk) => wypelnij(tekst, jezyk, 'mapa', dane),
        zbudowano: new Date().toISOString(),
        commit: process.env.CF_PAGES_COMMIT_SHA ?? null,
        formatowanieTerminow: opisFormatuTerminow(kodFormatu, formatTerminow),
      });
      this.emitFile({ type: 'asset', fileName: PLIK_TEKSTOW_MCP, source: JSON.stringify(teksty) });
    },
  };
}
