import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { wtyczkaJezykow } from './scripts/jezyki.mjs';

// Cztery strony: strona tytułowa (/), mapa (/mapa/), „O nas” (/o-nas/) i „Polityka prywatności” (/polityka-prywatnosci/).
// Wspólna stopka „Źródła i licencje” jest w jednym pliku (src/czesci/stopka.html) i trafia do obu stron
// w miejsce znacznika <!-- STOPKA --> – bez kopiowania tej samej treści w dwóch miejscach.
const KATALOG = import.meta.dirname;
const wstawStopke = {
  name: 'osiris-wstaw-stopke',
  transformIndexHtml(html) {
    const stopka = readFileSync(resolve(KATALOG, 'src/czesci/stopka.html'), 'utf-8');
    // „O nas” celowo bez tej stopki (daty w niej wypełnia skrypt mapy) – oznaczona <!-- BEZ STOPKI -->.
    if (html.includes('<!-- BEZ STOPKI -->')) return html;
    if (!html.includes('<!-- STOPKA -->')) throw new Error('Brak znacznika <!-- STOPKA --> w stronie HTML');
    return html.replace('<!-- STOPKA -->', stopka);
  },
};

// Etap A1: liczba planowanych elektrowni jądrowych w napisie przycisku („… (7)”) – z pliku danych przy budowaniu,
// żeby strona nie musiała pobierać pliku przy starcie (pobiera go dopiero przycisk – src/atom.js).
const LICZBA_ATOMU = JSON.parse(readFileSync(resolve(KATALOG, 'public/data/atom-planowane.json'), 'utf-8')).features.length;

export default defineConfig({
  define: { __ATOM_LICZBA__: JSON.stringify(LICZBA_ATOMU) },
  // Kolejność ma znaczenie: najpierw stopka, potem teksty PL/EN (stopka też może mieć znaczniki {{…}}).
  // Wersja angielska (/en/…) – scripts/jezyki.mjs.
  plugins: [wstawStopke, wtyczkaJezykow()],
  build: {
    rolldownOptions: {
      input: {
        tytulowa: resolve(KATALOG, 'index.html'),
        mapa: resolve(KATALOG, 'mapa/index.html'),
        onas: resolve(KATALOG, 'o-nas/index.html'),
        prywatnosc: resolve(KATALOG, 'polityka-prywatnosci/index.html'),
        // SEO (1.01.2027): strona 404 – Cloudflare Pages zwraca ją dla adresów, których nie ma (scripts/jezyki.mjs).
        blad404: resolve(KATALOG, '404.html'),
      },
    },
  },
});
