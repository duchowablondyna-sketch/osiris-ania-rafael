// Robot źródeł – wszystkie zapytania przechodzą przez ten plik (decyzje Ani 2.12.2026).
// - tylko https i tylko hosty z listy, sprawdzane PRZED każdym połączeniem, także po przekierowaniu
//   (przekierowania prowadzimy sami – połączenie z obcym hostem w ogóle nie powstaje),
// - jedno połączenie naraz, przerwa między zapytaniami, 30 s na zapytanie,
// - limit rozmiaru odpowiedzi: JSON 5 MB, HTML 2 MB, XML (RSS) 1 MB,
// - User-Agent z nazwą SOURCE i adresem strony (ADRES_SERWISU – jedno miejsce, scripts/jezyki.mjs).
// Komunikaty błędów są nasze (kod HTTP, ścieżka) – nigdy treść odpowiedzi serwera.
// Hosty (decyzje Ani): api.sejm.gov.pl i www.gov.pl (2.12.2026); pej.pl i osge.com (18.12.2026, PEJ i OSGE).
import { ADRES_SERWISU } from '../jezyki.mjs';

export const HOSTY = new Set(['api.sejm.gov.pl', 'www.gov.pl', 'pej.pl', 'osge.com']);
export const USER_AGENT = `SOURCE-robot/0.1 (+${ADRES_SERWISU})`;
export const LIMITY = { json: 5 * 1024 * 1024, html: 2 * 1024 * 1024, xml: 1024 * 1024 };
const ACCEPT = { json: 'application/json', html: 'text/html', xml: 'application/rss+xml, application/xml' };
const PRZEKIEROWANIA = new Set([301, 302, 303, 307, 308]);
const MAKS_PRZEKIEROWAN = 3;

export class BladZrodla extends Error {
  constructor(komunikat) {
    super(komunikat);
    this.name = 'BladZrodla';
  }
}

export function sprawdzAdres(url) {
  if (url.protocol !== 'https:') throw new BladZrodla(`adres nie https: ${url.protocol}//${url.hostname}`);
  if (!HOSTY.has(url.hostname)) throw new BladZrodla(`host spoza listy: ${url.hostname}`);
}

async function czytajZLimitem(odp, limit) {
  const czytnik = odp.body?.getReader();
  if (!czytnik) return '';
  const kawalki = [];
  let razem = 0;
  for (;;) {
    const { done, value } = await czytnik.read();
    if (done) break;
    razem += value.byteLength;
    if (razem > limit) {
      await czytnik.cancel();
      throw new BladZrodla(`odpowiedź większa niż ${Math.round(limit / 1024 / 1024)} MB`);
    }
    kawalki.push(value);
  }
  return Buffer.concat(kawalki).toString('utf-8');
}

/**
 * Tworzy funkcję pobierz(adres, rodzaj) – rodzaj 'json', 'html' albo 'xml' (RSS; oddaje tekst).
 * W testach podajemy własne fetch i przerwaMs: 0.
 */
export function utworzPobieranie({ fetch = globalThis.fetch, przerwaMs = 1500, czasMs = 30_000 } = {}) {
  let ostatnie = 0;
  const odczekaj = async () => {
    const zostalo = ostatnie + przerwaMs - Date.now();
    if (ostatnie && zostalo > 0) await new Promise((r) => setTimeout(r, zostalo));
  };

  return async function pobierz(adres, rodzaj) {
    if (!(rodzaj in LIMITY)) throw new Error(`nieznany rodzaj odpowiedzi: ${rodzaj}`);
    let url = new URL(adres);
    for (let skok = 0; skok <= MAKS_PRZEKIEROWAN; skok++) {
      sprawdzAdres(url);
      await odczekaj();
      let odp;
      try {
        odp = await fetch(url, {
          redirect: 'manual',
          headers: { 'User-Agent': USER_AGENT, Accept: ACCEPT[rodzaj] },
          signal: AbortSignal.timeout(czasMs),
        });
      } catch (e) {
        throw new BladZrodla(e?.name === 'TimeoutError' ? `brak odpowiedzi w ${czasMs / 1000} s (${url.pathname})` : `błąd połączenia (${url.pathname})`);
      } finally {
        ostatnie = Date.now();
      }
      if (PRZEKIEROWANIA.has(odp.status)) {
        const dokad = odp.headers.get('location');
        await odp.body?.cancel();
        if (!dokad) throw new BladZrodla(`przekierowanie bez adresu (${url.pathname})`);
        url = new URL(dokad, url);
        continue;
      }
      if (odp.status !== 200) {
        await odp.body?.cancel();
        throw new BladZrodla(`HTTP ${odp.status} (${url.pathname})`);
      }
      const tekst = await czytajZLimitem(odp, LIMITY[rodzaj]);
      if (rodzaj !== 'json') return tekst;
      try {
        return JSON.parse(tekst);
      } catch {
        throw new BladZrodla(`niepoprawny JSON (${url.pathname})`);
      }
    }
    throw new BladZrodla(`więcej niż ${MAKS_PRZEKIEROWAN} przekierowania`);
  };
}
