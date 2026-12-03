// Historia cen RCE – testy (bez sieci). Uruchom: node --test scripts/rce-historia/testy.mjs (także w npm run sprawdz).
// Dane testowe są SYNTETYCZNE (PRZYKŁAD TESTOWY): rekordy w kształcie odpowiedzi API rce-pln (pola jak w odczycie
// 3.12.2026: dtime, period, rce_pln, dtime_utc, period_utc, business_date, publication_ts, publication_ts_utc),
// ceny wymyślone. Surowych kwadransów PSE nie trzymamy w repo (decyzja Ani 3.12.2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  liczDobe, liczMiesiac, kwadransowDoby, polnocPL, godzinaPL, oknoOd, wstawMiesiac, miesiacPelny, pustaHistoria,
  KWADRANS_MS, PRZETWORZENIE, METODA, ZRODLO, API_RCE,
} from './licz.mjs';
import {
  utworzPobieranie, pobierzMiesiac, przebieg, adresMiesiaca, BladApi, USER_AGENT, PRZERWA_MS, LIMIT_CZASU_MS, MAKS_STRON,
} from './pobierz.mjs';

// ── Generator PRZYKŁADU TESTOWEGO ──────────────────────────────────────────────────────────────────────

const fmtUtc = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const hhmm = (ms) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));

/** Rekordy jednej doby; cena(i) – cena i-tego kwadransu (od 0). W dobie zmiany czasu jesienią powtórzona
 *  godzina 2 ma w dtime/period zapis „02a”, jak w API (odczyt 3.12.2026). */
function doba(d, cena = (i) => 100 + i) {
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
const ok = (w) => { assert.equal(w.ok, true, w.powod); return w.dane; };

// ── a) zwykła doba ─────────────────────────────────────────────────────────────────────────────────────

test('a) zwykła doba (PRZYKŁAD TESTOWY 2026-11-15): 96 kwadransów → 24 godziny, średnie jak liczone ręcznie', () => {
  const r = doba('2026-11-15', (i) => [400, 410.5, 420.25, 430.01][i % 4] + Math.floor(i / 4) * 10);
  assert.equal(r.length, 96);
  const w = ok(liczDobe('2026-11-15', r));
  assert.equal(w.od_utc, '2026-11-14T23:00:00Z');
  assert.deepEqual(w.godz, Array.from({ length: 24 }, (_, h) => h));
  // godz. 0: (400 + 410,5 + 420,25 + 430,01) / 4 = 415,19 (dokładnie 415,19); godz. 23: + 230
  assert.equal(w.srednia[0], 415.19);
  assert.equal(w.srednia[23], 645.19);
  assert.deepEqual(w.ujemne, Array(24).fill(0));
});

// ── b) doba zmiany czasu wiosną ────────────────────────────────────────────────────────────────────────

test('b) 2026-03-29 (PRZYKŁAD TESTOWY): 92 kwadranse → 23 godziny, bez godziny 2', () => {
  assert.equal(kwadransowDoby('2026-03-29'), 92);
  const w = ok(liczDobe('2026-03-29', doba('2026-03-29')));
  assert.equal(w.od_utc, '2026-03-28T23:00:00Z');
  assert.equal(w.godz.length, 23);
  assert.deepEqual(w.godz.slice(0, 4), [0, 1, 3, 4]);
  assert.ok(!w.godz.includes(2));
});

// ── c) doba zmiany czasu jesienią, „02a” ───────────────────────────────────────────────────────────────

test('c) 2026-10-25 (PRZYKŁAD TESTOWY): 100 kwadransów → 25 godzin, godzina 2 dwa razy; „02a” w dtime/period nie zmienia wyniku', () => {
  assert.equal(kwadransowDoby('2026-10-25'), 100);
  const r = doba('2026-10-25');
  assert.ok(r.some((x) => x.dtime.includes('02a:')), 'generator ma odtwarzać „02a” z API');
  const w = ok(liczDobe('2026-10-25', r));
  assert.equal(w.od_utc, '2026-10-24T22:00:00Z');
  assert.equal(w.godz.length, 25);
  assert.deepEqual(w.godz.slice(0, 5), [0, 1, 2, 2, 3]);
  // dtime i period zupełnie popsute – wynik ten sam (liczymy tylko z dtime_utc)
  const popsute = r.map((x) => ({ ...x, dtime: '02a:15', period: '03:00 - 02a:15' }));
  assert.deepEqual(ok(liczDobe('2026-10-25', popsute)), w);
  // kolejność rekordów bez znaczenia
  assert.deepEqual(ok(liczDobe('2026-10-25', [...r].reverse())), w);
});

// ── d) ceny ujemne ─────────────────────────────────────────────────────────────────────────────────────

test('d) ceny ujemne (PRZYKŁAD TESTOWY): liczba ujemnych 0–4, średnia może być ujemna', () => {
  const ceny = { 0: [-10, -20, -30, -40], 1: [-5, 10, 20, 30], 2: [0, 1, 2, 3] }; // 0 to nie cena ujemna
  const w = ok(liczDobe('2026-11-15', doba('2026-11-15', (i) => ceny[Math.floor(i / 4)]?.[i % 4] ?? 50)));
  assert.deepEqual(w.ujemne.slice(0, 4), [4, 1, 0, 0]);
  assert.equal(w.srednia[0], -25);
  assert.equal(w.srednia[1], 13.75);
  assert.equal(w.srednia[2], 1.5);
});

// ── e) doba niepełna ───────────────────────────────────────────────────────────────────────────────────

test('e) doba niepełna (PRZYKŁAD TESTOWY): brak kwadransu, dziura, powtórka → brak z powodem, bez części doby', () => {
  const r = doba('2026-11-15');
  assert.match(liczDobe('2026-11-15', r.slice(0, 95)).powod, /^niepełna: 95 z 96 kwadransów$/);
  // dziura: kwadrans 10 zastąpiony powtórką kwadransu 9 (liczba się zgadza, czasy nie)
  const powtorka = r.map((x, i) => (i === 10 ? { ...r[9] } : x));
  const w = liczDobe('2026-11-15', powtorka);
  assert.equal(w.ok, false);
  assert.match(w.powod, /dziura albo powtórka/);
  assert.equal(w.dane, undefined);
  // 97 kwadransów (dodatkowy) – też niepełna
  assert.match(liczDobe('2026-11-15', [...r, { ...r[0] }]).powod, /97 z 96/);
});

// ── f) brak doby ───────────────────────────────────────────────────────────────────────────────────────

test('f) brak doby w odpowiedzi (PRZYKŁAD TESTOWY) → na liście brakujących, reszta miesiąca policzona', () => {
  const rek = ['2026-11-01', '2026-11-02', '2026-11-04'].flatMap((d) => doba(d));
  const w = liczMiesiac('2026-11', rek, '2026-11-04');
  assert.deepEqual(Object.keys(w.doby), ['2026-11-01', '2026-11-02', '2026-11-04']);
  assert.deepEqual(w.brakujace, [{ doba: '2026-11-03', powod: 'brak w odpowiedzi API' }]);
  assert.deepEqual(liczDobe('2026-11-03', []), { ok: false, powod: 'brak w odpowiedzi API' });
});

// ── g) błędny rekord ───────────────────────────────────────────────────────────────────────────────────

test('g) błędny rekord (PRZYKŁAD TESTOWY) → cała doba jako brak; rekord spoza miesiąca → błąd przebiegu', () => {
  const r = doba('2026-11-15');
  const zly = (zmiana) => liczDobe('2026-11-15', r.map((x, i) => (i === 7 ? { ...x, ...zmiana } : x)));
  assert.match(zly({ rce_pln: '412.30' }).powod, /^błędny rekord 8: rce_pln "412.30"$/);
  assert.match(zly({ rce_pln: null }).powod, /rce_pln null/);
  assert.match(zly({ rce_pln: 412.305 }).powod, /rce_pln 412.305/); // więcej niż 2 miejsca po przecinku
  assert.match(zly({ dtime_utc: undefined }).powod, /dtime_utc/);
  assert.match(zly({ dtime_utc: '2026-11-15T00:00:00Z' }).powod, /dtime_utc/);
  assert.match(zly({ business_date: '2026-11-16' }).powod, /business_date/);
  assert.throws(() => liczMiesiac('2026-11', [...doba('2026-11-01'), ...doba('2026-12-01')], '2026-11-30'), /spoza miesiąca 2026-11/);
});

// ── h) i i) pobieranie: nextLink tylko z API PSE, limit stron ─────────────────────────────────────────

const odp = (cialo, status = 200) => new Response(JSON.stringify(cialo), { status });

test('h) nextLink na obcy host, inną ścieżkę albo http → błąd, bez połączenia z tym adresem', async () => {
  for (const obcy of ['https://example.com/api/rce-pln?x', 'https://api.raporty.pse.pl/api/his-wlk-cal?x', 'http://api.raporty.pse.pl/api/rce-pln?x']) {
    const odwiedzone = [];
    const licznik = { zapytan: 0 };
    const pobierz = utworzPobieranie({ przerwaMs: 0, licznik, fetch: async (url) => { odwiedzone.push(url.href); return odp({ value: [], nextLink: obcy }); } });
    await assert.rejects(pobierzMiesiac({ pobierz, miesiac: '2026-11', doDoby: null }), BladApi);
    assert.equal(odwiedzone.length, 1, `połączenie z ${obcy}`);
  }
  await assert.rejects(utworzPobieranie({ przerwaMs: 0 })('https://example.com/'), /adres spoza/);
});

test('i) więcej stron niż limit → błąd (pobieranie nie zapętla się)', async () => {
  const pobierz = utworzPobieranie({ przerwaMs: 0, fetch: async () => odp({ value: [], nextLink: `${API_RCE}?$after=X` }) });
  await assert.rejects(pobierzMiesiac({ pobierz, miesiac: '2026-11', doDoby: null }), new RegExp(`więcej niż ${MAKS_STRON} stron`));
});

test('h/i) zły kod HTTP, zły JSON, odpowiedź bez value → błąd', async () => {
  await assert.rejects(utworzPobieranie({ przerwaMs: 0, fetch: async () => odp({}, 503) })(API_RCE), /HTTP 503/);
  await assert.rejects(utworzPobieranie({ przerwaMs: 0, fetch: async () => new Response('<html>') })(API_RCE), /niepoprawny JSON/);
  await assert.rejects(utworzPobieranie({ przerwaMs: 0, fetch: async () => odp({ error: {} }) })(API_RCE), /bez listy value/);
});

// ── j) okno kroczące, k) ten sam plik ──────────────────────────────────────────────────────────────────

test('j) okno 13 pełnych miesięcy + bieżący: stare doby, braki i daty pobrań są przycinane', () => {
  assert.equal(oknoOd('2026-12-03'), '2025-11');
  assert.equal(oknoOd('2027-01-01'), '2025-12');
  const opcje = { czasPobrania: '2026-12-03T08:00:00.000Z', dzis: '2026-12-03' };
  let h = wstawMiesiac(pustaHistoria(), '2025-10', liczMiesiac('2025-10', doba('2025-10-31'), null), opcje);
  assert.equal(Object.keys(h.doby).length, 0, 'październik 2025 jest przed oknem');
  h = wstawMiesiac(pustaHistoria(), '2025-11', liczMiesiac('2025-11', doba('2025-11-01'), '2025-11-01'), opcje);
  assert.deepEqual(Object.keys(h.doby), ['2025-11-01']);
  // miesiąc później okno przesuwa się – listopad 2025 wypada
  h = wstawMiesiac(h, '2026-12', liczMiesiac('2026-12', doba('2026-12-01'), '2026-12-01'), { czasPobrania: '2027-01-02T08:00:00.000Z', dzis: '2027-01-02' });
  assert.deepEqual(Object.keys(h.doby), ['2026-12-01']);
  assert.deepEqual(Object.keys(h.meta.pobrania_miesiecy), ['2026-12']);
});

test('k) te same dane → ten sam plik (kolejność dób i kluczy stała), ponowne wstawienie miesiąca go zastępuje', () => {
  const opcje = { czasPobrania: '2026-12-03T08:00:00.000Z', dzis: '2026-12-03' };
  const nov = liczMiesiac('2026-11', ['2026-11-02', '2026-11-01'].flatMap((d) => doba(d)), '2026-11-02');
  const paz = liczMiesiac('2026-10', doba('2026-10-25'), '2026-10-25');
  const a = wstawMiesiac(wstawMiesiac(pustaHistoria(), '2026-11', nov, opcje), '2026-10', paz, opcje);
  const b = wstawMiesiac(wstawMiesiac(pustaHistoria(), '2026-10', paz, opcje), '2026-11', nov, opcje);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(Object.keys(a.doby), ['2026-10-25', '2026-11-01', '2026-11-02']);
  assert.equal(JSON.stringify(wstawMiesiac(a, '2026-11', nov, opcje)), JSON.stringify(a));
  // meta: źródło, API, okres, metoda PL i EN, zdanie o przetworzeniu z warunków PSE (BIP)
  assert.equal(a.meta.zrodlo, ZRODLO);
  assert.equal(a.meta.api, 'https://api.raporty.pse.pl/api/rce-pln');
  assert.deepEqual(a.meta.okres, { od: '2026-10-01', do: '2026-11-02' });
  assert.deepEqual(a.meta.metoda, METODA);
  assert.equal(a.meta.przetworzenie.tekst, 'Informacja została przetworzona w całości lub w części.');
  assert.match(PRZETWORZENIE.zrodlo, /https:\/\/www\.pse\.pl\/bip\/ponowne-wykorzystanie-informacji-publicznej/);
  // w danych doby tylko średnie i liczby ujemnych – bez surowych kwadransów
  assert.deepEqual(Object.keys(a.doby['2026-11-01']), ['od_utc', 'godz', 'srednia', 'ujemne']);
});

// ── l) zaokrąglenie ────────────────────────────────────────────────────────────────────────────────────

test('l) zaokrąglenie do 0,01 zł/MWh, połówki od zera, bez „-0”', () => {
  const sr = (czworka) => ok(liczDobe('2026-11-15', doba('2026-11-15', (i) => (i < 4 ? czworka[i] : 1)))).srednia[0];
  assert.equal(sr([100, 100.01, 100.02, 100.03]), 100.02); // 100,015 → 100,02
  assert.equal(sr([-100, -100.01, -100.02, -100.03]), -100.02); // −100,015 → −100,02
  assert.equal(sr([0.01, -0.01, 0.01, -0.02]), 0); // −0,0025 → 0 (nie −0)
  assert.ok(Object.is(sr([0.01, -0.01, 0.01, -0.02]), 0));
  assert.equal(sr([0.1, 0.2, 0.3, 0.4]), 0.25); // bez błędu 0,1 + 0,2
});

// ── m) grzecznie wobec API ─────────────────────────────────────────────────────────────────────────────

test('m) User-Agent SOURCE, przerwa ≥ 2 s, limit czasu, bez przekierowań; zapytanie miesięczne z zakresem dat', async () => {
  assert.equal(USER_AGENT, 'SOURCE-robot/0.1 (+https://energysourcemap.com)');
  assert.ok(PRZERWA_MS >= 2000);
  assert.ok(LIMIT_CZASU_MS > 0 && LIMIT_CZASU_MS <= 60_000);
  let opcje;
  await utworzPobieranie({ przerwaMs: 0, fetch: async (url, o) => { opcje = o; return odp({ value: [] }); } })(API_RCE);
  assert.equal(opcje.headers['User-Agent'], USER_AGENT);
  assert.equal(opcje.redirect, 'error');
  assert.ok(opcje.signal instanceof AbortSignal);
  assert.equal(decodeURIComponent(adresMiesiaca('2026-11', null)), `${API_RCE}?$filter=business_date ge '2026-11-01' and business_date le '2026-11-30'`);
  assert.equal(decodeURIComponent(adresMiesiaca('2026-12', '2026-12-02')).split('$filter=')[1], "business_date ge '2026-12-01' and business_date le '2026-12-02'");
});

// ── Przebieg: zapis po każdym miesiącu, wznowienie, pomijanie pełnych ─────────────────────────────────

const zakresy = new Map(); // rekordy zakresu liczone raz (przyspiesza test)
function udawaneApi({ zepsuty = null } = {}) {
  return async (url) => {
    const f = decodeURIComponent(url.searchParams.get('$filter') ?? '');
    const [, od, doD] = f.match(/ge '(\S+)' and business_date le '(\S+)'/);
    if (zepsuty && od.startsWith(zepsuty)) return odp({}, 500);
    if (!zakresy.has(f)) {
      const r = [];
      for (let d = od; d <= doD; d = new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10)) r.push(...doba(d));
      zakresy.set(f, r);
    }
    const rek = zakresy.get(f);
    // strony po 100 rekordów jak w API; kursor $after = numer strony (PRZYKŁAD TESTOWY)
    const nr = Number(url.searchParams.get('$after') ?? 0);
    const value = rek.slice(nr * 100, nr * 100 + 100);
    const dalej = (nr + 1) * 100 < rek.length ? `${url.origin}${url.pathname}?$filter=${encodeURIComponent(f)}&$after=${nr + 1}` : undefined;
    return odp(dalej ? { value, nextLink: dalej } : { value });
  };
}

test('przebieg: zapis po każdym miesiącu; po przerwaniu ponowne uruchomienie pomija miesiące pełne; bieżący zawsze', async () => {
  const teraz = new Date('2026-12-03T08:00:00Z');
  const zapisy = [];
  const licznik1 = { zapytan: 0 };
  // 1. przebieg: listopad pada (HTTP 500) – październik zapisany
  await assert.rejects(przebieg({
    od: '2026-10', do: '2026-12', historia: null, teraz, licznik: licznik1,
    pobierz: utworzPobieranie({ przerwaMs: 0, licznik: licznik1, fetch: udawaneApi({ zepsuty: '2026-11' }) }),
    zapisz: (h) => zapisy.push(h),
  }), /HTTP 500/);
  assert.equal(zapisy.length, 1);
  assert.equal(Object.keys(zapisy[0].doby).length, 31);
  // 2. przebieg: październik pominięty (pełny), listopad i grudzień (do wczoraj) pobrane
  const licznik2 = { zapytan: 0 };
  const w = await przebieg({
    od: '2026-10', do: '2026-12', historia: zapisy.at(-1), teraz, licznik: licznik2,
    pobierz: utworzPobieranie({ przerwaMs: 0, licznik: licznik2, fetch: udawaneApi() }),
    zapisz: (h) => zapisy.push(h),
  });
  assert.deepEqual(w.pominiete, ['2026-10 (już pełny)']);
  assert.equal(w.pelnych, 31 + 30 + 2);
  assert.deepEqual(w.brakujacych, []);
  assert.equal(licznik2.zapytan, Math.ceil((30 * 96) / 100) + Math.ceil((2 * 96) / 100));
  assert.deepEqual(Object.keys(w.historia.doby).at(-1), '2026-12-02'); // do wczoraj
  assert.ok(miesiacPelny(w.historia, '2026-11', null));
  // 3. przebieg: tylko grudzień (bieżący) pobierany ponownie
  const licznik3 = { zapytan: 0 };
  const w3 = await przebieg({
    od: '2026-10', do: '2026-12', historia: w.historia, teraz, licznik: licznik3,
    pobierz: utworzPobieranie({ przerwaMs: 0, licznik: licznik3, fetch: udawaneApi() }),
    zapisz: () => {},
  });
  assert.deepEqual(w3.pominiete, ['2026-10 (już pełny)', '2026-11 (już pełny)']);
  assert.equal(licznik3.zapytan, 2);
});

test('przebieg: miesiące przed oknem i bez pełnych dób są pomijane', async () => {
  const licznik = { zapytan: 0 };
  const w = await przebieg({
    od: '2025-10', do: '2027-01', historia: null, teraz: new Date('2026-12-01T08:00:00Z'), licznik,
    pobierz: utworzPobieranie({ przerwaMs: 0, licznik, fetch: async () => odp({ value: [] }) }),
    zapisz: () => {},
  });
  assert.ok(w.pominiete.includes('2025-10 (przed oknem, od 2025-11)'));
  assert.ok(w.pominiete.includes('2026-12 (jeszcze bez pełnych dób)'));
  assert.ok(w.pominiete.includes('2027-01 (jeszcze bez pełnych dób)'));
  assert.equal(w.brakujacych.length, 30 + 31 + 31 + 28 + 31 + 30 + 31 + 30 + 31 + 31 + 30 + 31 + 30); // 2025-11 … 2026-11: same braki
});

test('pomocnicze: godzina polska z chwili UTC, północ polska zimą i latem', () => {
  assert.equal(polnocPL('2026-11-15'), Date.parse('2026-11-14T23:00:00Z'));
  assert.equal(polnocPL('2026-07-01'), Date.parse('2026-06-30T22:00:00Z'));
  assert.equal(godzinaPL(Date.parse('2026-10-25T00:30:00Z')), 2);
  assert.equal(godzinaPL(Date.parse('2026-10-25T01:30:00Z')), 2);
  assert.equal(kwadransowDoby('2026-11-15'), 96);
});
