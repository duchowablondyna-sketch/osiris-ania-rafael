// Historia cen RCE – generator PRZYKŁADU TESTOWEGO (wspólny dla testy.mjs i testy-robot.mjs; bez sieci).
// Dane SYNTETYCZNE: rekordy w kształcie odpowiedzi API rce-pln (pola jak w odczycie 3.12.2026: dtime, period, rce_pln,
// dtime_utc, period_utc, business_date, publication_ts, publication_ts_utc), ceny wymyślone.
// Surowych kwadransów PSE nie trzymamy w repo (decyzja Ani 3.12.2026).
import { polnocPL, kwadransowDoby, KWADRANS_MS } from './licz.mjs';

const fmtUtc = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const fmtHhmm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const hhmm = (ms) => fmtHhmm.format(new Date(ms));

/** Rekordy jednej doby; cena(i) – cena i-tego kwadransu (od 0). W dobie zmiany czasu jesienią powtórzona
 *  godzina 2 ma w dtime/period zapis „02a”, jak w API (odczyt 3.12.2026). */
export function doba(d, cena = (i) => 100 + i) {
  const start = polnocPL(d);
  const n = kwadransowDoby(d);
  const widziane = new Set();
  return Array.from({ length: n }, (_, i) => {
    const koniec = start + (i + 1) * KWADRANS_MS;
    let lok = hhmm(koniec);
    const klucz = `${lok}`;
    if (widziane.has(klucz)) lok = lok.replace(/^(\d\d)/, '$1a');
    widziane.add(klucz);
    return {
      dtime: `${d} ${lok}:00`, period: `${hhmm(koniec - KWADRANS_MS)} - ${lok}`, rce_pln: cena(i),
      dtime_utc: fmtUtc(koniec), period_utc: `${fmtUtc(koniec - KWADRANS_MS).slice(11, 16)} - ${fmtUtc(koniec).slice(11, 16)}`,
      business_date: d, publication_ts: `${d} 13:45:00.000`, publication_ts_utc: `${d} 12:45:00.000`,
    };
  });
}

/** Odpowiedź HTTP z JSON. */
export const odp = (cialo, status = 200) => new Response(JSON.stringify(cialo), { status });

/**
 * Udawane API rce-pln (fetch do utworzPobieranie): zakres dat z $filter, strony po 100 rekordów, kursor $after.
 * zepsuty – miesiąc RRRR-MM, dla którego API odpowiada HTTP 500; cena(d, i) – cena i-tego kwadransu doby d;
 * pomin – doby, których nie ma w odpowiedzi.
 */
export function udawaneApi({ zepsuty = null, cena = (d, i) => 100 + i, pomin = [] } = {}) {
  const zakresy = new Map(); // rekordy zakresu liczone raz (przyspiesza test)
  return async (url) => {
    const f = decodeURIComponent(url.searchParams.get('$filter') ?? '');
    const [, od, doD] = f.match(/ge '(\S+)' and business_date le '(\S+)'/);
    if (zepsuty && od.startsWith(zepsuty)) return odp({}, 500);
    if (!zakresy.has(f)) {
      const r = [];
      for (let d = od; d <= doD; d = new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10)) {
        if (!pomin.includes(d)) r.push(...doba(d, (i) => cena(d, i)));
      }
      zakresy.set(f, r);
    }
    const rek = zakresy.get(f);
    const nr = Number(url.searchParams.get('$after') ?? 0);
    const value = rek.slice(nr * 100, nr * 100 + 100);
    const dalej = (nr + 1) * 100 < rek.length ? `${url.origin}${url.pathname}?$filter=${encodeURIComponent(f)}&$after=${nr + 1}` : undefined;
    return odp(dalej ? { value, nextLink: dalej } : { value });
  };
}
