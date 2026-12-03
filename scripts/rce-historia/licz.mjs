// Historia cen RCE (E2, PR 1a, decyzje Ani 3.12.2026) – same obliczenia, bez sieci.
// Z kwadransów raportu PSE rce-pln liczy dla każdej doby i godziny (czas polski) średnią cenę i liczbę
// kwadransów z ceną ujemną. Surowych kwadransów nie zapisujemy (licencja API PSE – do potwierdzenia).
//
// Zasady (decyzje Ani 3.12.2026):
// - godziny po polsku liczone wyłącznie z dtime_utc (koniec kwadransu w UTC); pól dtime i period nie czytamy –
//   w dobie zmiany czasu jesienią PSE zapisuje tam „02a:15” (odczyt 3.12.2026);
// - doba pełna = tyle kwadransów, ile wynika z kalendarza (92, 96 albo 100), kolejno co 15 min od północy
//   polskiej, bez dziur i powtórek, każda cena liczbą z co najwyżej 2 miejscami po przecinku;
// - doba niepełna albo brakująca – na liście brakujących z powodem, nigdy nie uzupełniamy;
// - średnia: arytmetyczna z 4 kwadransów, liczona w groszach (bez błędów liczb zmiennoprzecinkowych),
//   zaokrąglona do 0,01 zł/MWh, połówki od zera.
// Plik public/data/rce-historia.json: meta, doby, brakujace (budowa – ZRODLA.md, wpis pse-rce).

export const STREFA = 'Europe/Warsaw';
export const KWADRANS_MS = 15 * 60_000;
export const GODZINA_MS = 60 * 60_000;
export const OKNO_MIESIECY = 13; // 13 pełnych miesięcy + bieżący (decyzja Ani 3.12.2026)

export const ZRODLO = 'PSE S.A., raporty.pse.pl (raport rce-pln, pole rce_pln)';
export const API_RCE = 'https://api.raporty.pse.pl/api/rce-pln';
export const METODA = {
  pl: 'Średnia arytmetyczna cen RCE z kwadransów danej godziny (czas polski), zaokrąglona do 0,01 zł/MWh, oraz liczba kwadransów z ceną ujemną (0–4). Godzina liczona z czasu UTC (pole dtime_utc). Doby niepełne nie są uzupełniane – są na liście brakujących.',
  en: 'Arithmetic mean of the RCE quarter-hour prices within each hour (Polish time), rounded to 0.01 PLN/MWh, and the number of quarter-hours with a negative price (0–4). Hours derived from UTC time (dtime_utc field). Incomplete days are not filled in – they are listed as missing.',
};
// Zdanie z warunków PSE (BIP, ponowne wykorzystywanie informacji; odczyt 2.12.2026) – w oryginale, bez tłumaczenia.
export const PRZETWORZENIE = {
  tekst: 'Informacja została przetworzona w całości lub w części.',
  zrodlo: 'Warunki ponownego wykorzystywania informacji, PSE S.A., BIP: https://www.pse.pl/bip/ponowne-wykorzystanie-informacji-publicznej (odczyt 2.12.2026)',
};

// Jeden formater na zestaw opcji (tworzenie Intl.DateTimeFormat jest wolne).
const formatery = new Map();
const czesci = (ms, opcje) => {
  const klucz = JSON.stringify(opcje);
  if (!formatery.has(klucz)) formatery.set(klucz, new Intl.DateTimeFormat('en-GB', { timeZone: STREFA, hourCycle: 'h23', ...opcje }));
  return Object.fromEntries(formatery.get(klucz).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
};

/** Data RRRR-MM-DD w czasie polskim dla chwili ms. */
export function dobaPL(ms) {
  const p = czesci(ms, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${p.year}-${p.month}-${p.day}`;
}

/** Godzina (0–23) w czasie polskim dla chwili ms. */
export function godzinaPL(ms) {
  return Number(czesci(ms, { hour: '2-digit' }).hour);
}

/** Chwila (ms UTC) północy polskiej rozpoczynającej dobę RRRR-MM-DD. */
export function polnocPL(doba) {
  const [r, m, d] = doba.split('-').map(Number);
  // Polska: UTC+1 albo UTC+2, zmiana czasu nie o północy – północ to 22:00 albo 23:00 UTC dnia poprzedniego.
  for (const przesuniecie of [1, 2]) {
    const ms = Date.UTC(r, m - 1, d) - przesuniecie * GODZINA_MS;
    const p = czesci(ms, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    if (`${p.year}-${p.month}-${p.day}` === doba && p.hour === '00' && p.minute === '00') return ms;
  }
  throw new Error(`nie umiem wyznaczyć północy dla ${doba}`);
}

export const nastepnaDoba = (doba) => {
  const [r, m, d] = doba.split('-').map(Number);
  return new Date(Date.UTC(r, m - 1, d + 1)).toISOString().slice(0, 10);
};

/** Liczba kwadransów doby wg kalendarza: 96, w dniu zmiany czasu 92 (wiosna) albo 100 (jesień). */
export const kwadransowDoby = (doba) => (polnocPL(nastepnaDoba(doba)) - polnocPL(doba)) / KWADRANS_MS;

/** Wszystkie doby miesiąca RRRR-MM (do dnia doDoby włącznie, jeśli podany). */
export function dobyMiesiaca(miesiac, doDoby = null) {
  const wynik = [];
  for (let d = `${miesiac}-01`; d.startsWith(miesiac); d = nastepnaDoba(d)) {
    if (doDoby && d > doDoby) break;
    wynik.push(d);
  }
  return wynik;
}

// dtime_utc z API: „RRRR-MM-DD GG:MM:SS” (bywa z ułamkiem sekundy) – koniec kwadransu w UTC.
const DTIME_UTC = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/;
function koniecUtc(tekst) {
  const z = typeof tekst === 'string' ? tekst.match(DTIME_UTC) : null;
  if (!z) return null;
  const ms = Date.parse(`${z[1]}T${z[2]}:${z[3]}:${z[4]}Z`);
  return Number.isFinite(ms) ? ms : null;
}

// Cena w groszach za MWh (liczba całkowita) – tylko gdy rce_pln to liczba z co najwyżej 2 miejscami po przecinku.
function grosze(cena) {
  if (typeof cena !== 'number' || !Number.isFinite(cena)) return null;
  const g = Math.round(cena * 100);
  return Math.abs(cena * 100 - g) < 1e-6 ? g : null;
}

// Średnia z sumy groszy i liczby kwadransów, zaokrąglona do grosza (połówki od zera), w zł/MWh.
function srednia(sumaGroszy, n) {
  const g = Math.sign(sumaGroszy) * Math.round(Math.abs(sumaGroszy) / n);
  return g / 100 || 0; // bez „-0”
}

/**
 * Jedna doba z rekordów API (tylko rekordy z business_date tej doby).
 * Zwraca { ok: true, dane: { od_utc, godz, srednia, ujemne } } albo { ok: false, powod }.
 */
export function liczDobe(doba, rekordy) {
  if (!rekordy.length) return { ok: false, powod: 'brak w odpowiedzi API' };
  const oczekiwane = kwadransowDoby(doba);
  const start = polnocPL(doba);
  const kw = [];
  for (const [i, r] of rekordy.entries()) {
    if (r?.business_date !== doba) return { ok: false, powod: `błędny rekord ${i + 1}: business_date ${JSON.stringify(r?.business_date)}` };
    const koniec = koniecUtc(r.dtime_utc);
    if (koniec === null) return { ok: false, powod: `błędny rekord ${i + 1}: dtime_utc ${JSON.stringify(r.dtime_utc)}` };
    const g = grosze(r.rce_pln);
    if (g === null) return { ok: false, powod: `błędny rekord ${i + 1}: rce_pln ${JSON.stringify(r.rce_pln)}` };
    kw.push({ start: koniec - KWADRANS_MS, g });
  }
  if (kw.length !== oczekiwane) return { ok: false, powod: `niepełna: ${kw.length} z ${oczekiwane} kwadransów` };
  kw.sort((a, b) => a.start - b.start);
  for (const [i, k] of kw.entries()) {
    if (k.start !== start + i * KWADRANS_MS) {
      return { ok: false, powod: `niepełna: kwadrans nr ${i + 1} zaczyna się ${new Date(k.start).toISOString()} zamiast ${new Date(start + i * KWADRANS_MS).toISOString()} (dziura albo powtórka)` };
    }
  }
  // Północ polska to pełna godzina UTC, więc kolejne 4 kwadranse = jedna godzina.
  const dane = { od_utc: new Date(start).toISOString().replace('.000Z', 'Z'), godz: [], srednia: [], ujemne: [] };
  for (let h = 0; h < oczekiwane / 4; h++) {
    const czworka = kw.slice(h * 4, h * 4 + 4);
    dane.godz.push(godzinaPL(start + h * GODZINA_MS));
    dane.srednia.push(srednia(czworka.reduce((s, k) => s + k.g, 0), 4));
    dane.ujemne.push(czworka.filter((k) => k.g < 0).length);
  }
  return { ok: true, dane };
}

/** Wszystkie doby miesiąca z rekordów API. Zwraca { doby: {doba: dane}, brakujace: [{doba, powod}] }. */
export function liczMiesiac(miesiac, rekordy, doDoby = null) {
  const wgDoby = new Map();
  for (const r of rekordy) {
    const d = r?.business_date;
    if (!wgDoby.has(d)) wgDoby.set(d, []);
    wgDoby.get(d).push(r);
  }
  const dozwolone = new Set(dobyMiesiaca(miesiac, doDoby));
  const obce = [...wgDoby.keys()].filter((d) => !dozwolone.has(d));
  if (obce.length) throw new Error(`rekordy spoza miesiąca ${miesiac}: ${obce.slice(0, 3).map((d) => JSON.stringify(d)).join(', ')}`);
  const doby = {};
  const brakujace = [];
  for (const d of dozwolone) {
    const w = liczDobe(d, wgDoby.get(d) ?? []);
    if (w.ok) doby[d] = w.dane;
    else brakujace.push({ doba: d, powod: w.powod });
  }
  return { doby, brakujace };
}

/** Pierwszy miesiąc okna kroczącego (13 pełnych miesięcy + bieżący) dla doby „dziś” RRRR-MM-DD. */
export function oknoOd(dzis) {
  const [r, m] = dzis.split('-').map(Number);
  return new Date(Date.UTC(r, m - 1 - OKNO_MIESIECY, 1)).toISOString().slice(0, 7);
}

export const pustaHistoria = () => ({ meta: null, doby: {}, brakujace: [] });

/**
 * Wstawia wynik miesiąca do historii (zastępuje wszystko z tego miesiąca), przycina okno i porządkuje.
 * Ta sama historia i te same dane dają zawsze ten sam plik (kolejność dób i kluczy stała).
 */
export function wstawMiesiac(historia, miesiac, wynik, { czasPobrania, dzis }) {
  const odMiesiaca = oknoOd(dzis);
  const wMiesiacu = (d) => d.startsWith(`${miesiac}-`);
  const wOknie = (d) => d.slice(0, 7) >= odMiesiaca;
  const doby = Object.fromEntries(
    [...Object.entries(historia.doby).filter(([d]) => !wMiesiacu(d)), ...Object.entries(wynik.doby)]
      .filter(([d]) => wOknie(d))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, v]) => [d, { od_utc: v.od_utc, godz: v.godz, srednia: v.srednia, ujemne: v.ujemne }]),
  );
  const brakujace = [...historia.brakujace.filter((b) => !wMiesiacu(b.doba)), ...wynik.brakujace]
    .filter((b) => wOknie(b.doba))
    .sort((a, b) => a.doba.localeCompare(b.doba))
    .map(({ doba, powod }) => ({ doba, powod }));
  const pobrania = Object.fromEntries(
    Object.entries({ ...(historia.meta?.pobrania_miesiecy ?? {}), [miesiac]: czasPobrania })
      .filter(([m]) => m >= odMiesiaca)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  const wszystkie = [...Object.keys(doby), ...brakujace.map((b) => b.doba)].sort();
  return {
    meta: {
      zrodlo: ZRODLO,
      api: API_RCE,
      jednostka: 'zł/MWh',
      strefa: STREFA,
      okres: { od: wszystkie[0] ?? null, do: wszystkie.at(-1) ?? null },
      okno: `13 pełnych miesięcy + bieżący (od ${odMiesiaca})`,
      pobrania_miesiecy: pobrania,
      metoda: METODA,
      przetworzenie: PRZETWORZENIE,
    },
    doby,
    brakujace,
  };
}

/** Czy miesiąc jest już pełny w historii: każda doba (do doDoby) policzona, żadnej brakującej. */
export function miesiacPelny(historia, miesiac, doDoby) {
  const doby = dobyMiesiaca(miesiac, doDoby);
  return doby.length > 0 && doby.every((d) => d in historia.doby) && !historia.brakujace.some((b) => b.doba.startsWith(`${miesiac}-`));
}
