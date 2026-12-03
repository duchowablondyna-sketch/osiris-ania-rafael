// Kalkulator kosztu energii po cenie RCE (E2, PR 2; decyzje Ani 3.12.2026) – same obliczenia, bez DOM.
// Testy w Node: node --test scripts/testy-kalkulator.mjs.
// Dane: public/data/rce-historia.json (PR 1a) – dla każdej doby i godziny (czas polski) średnia RCE z 4 kwadransów
// i liczba kwadransów z ceną ujemną. Doby zmiany czasu mają 23 albo 25 godzin – każda godzina to osobny wpis.
//
// Wzór: koszt = Σ po dobach Σ po wybranych godzinach  P × 1 h × ś_h,  ś_h = (c₁+c₂+c₃+c₄)/4.
// Z kwadransów: Σ P × 0,25 h × c_q = P × 0,25 × (c₁+…+c₄) = P × 1 h × ś_h – przy stałej mocy to samo.
// Średnia ś_h w pliku jest zaokrąglona do 0,01 zł/MWh: błąd najwyżej 0,005 zł/MWh × MW × h.
//
// Zasady (decyzje Ani 3.12.2026):
// – godziny: cała doba albo od–do; „od” > „do” – zmiana nocna przez północ (np. 22–6); godzina liczy się w dobie,
//   w której wypada (wg zapisu w pliku);
// – dni: wszystkie albo poniedziałek–piątek (wg daty doby); święta liczone jak zwykłe dni;
// – okres: ostatnie 30 dób albo ostatnie 12 pełnych miesięcy – liczone od OSTATNIEJ doby w pliku, nie od dziś;
// – doby bez danych w okresie: nie liczone i nie uzupełniane – wypisane przy wyniku;
// – najtańsze i najdroższe godziny – ze wszystkich 24 godzin doby (średnio w okresie i wybranych dniach),
//   remis – wcześniejsza godzina.

const DZIEN_MS = 86_400_000;
const dataUtc = (d) => Date.parse(`${d}T12:00:00Z`);
const zUtc = (ms) => new Date(ms).toISOString().slice(0, 10);

export const plusDni = (d, n) => zUtc(dataUtc(d) + n * DZIEN_MS);

// Dzień tygodnia doby RRRR-MM-DD: 0 – niedziela … 6 – sobota (data kalendarzowa, bez stref).
export const dzienTygodnia = (d) => new Date(dataUtc(d)).getUTCDay();
export const roboczy = (d) => {
  const n = dzienTygodnia(d);
  return n >= 1 && n <= 5;
};

// Ostatni dzień miesiąca RRRR-MM.
const ostatniDzien = (m) => {
  const [r, mm] = m.split('-').map(Number);
  return zUtc(Date.UTC(r, mm, 0, 12));
};
const miesiacPrzed = (m, n) => {
  const [r, mm] = m.split('-').map(Number);
  return new Date(Date.UTC(r, mm - 1 - n, 15)).toISOString().slice(0, 7);
};

// Ostatnia doba w pliku – koniec okresu z meta, a bez niego najpóźniejsza doba (pełna albo brakująca).
export function ostatniaDoba(historia) {
  const doby = [...Object.keys(historia?.doby ?? {}), ...(historia?.brakujace ?? []).map((b) => b.doba)].sort();
  return historia?.meta?.okres?.do ?? doby.at(-1) ?? null;
}

// Okres: '30' – 30 dób do ostatniej doby w pliku; '12m' – 12 pełnych miesięcy (miesiąc ostatniej doby liczy się,
// tylko gdy ta doba jest ostatnim dniem miesiąca). Zwraca { od, do } (RRRR-MM-DD) albo null.
export function okres(historia, rodzaj) {
  const koniec = ostatniaDoba(historia);
  if (!koniec) return null;
  if (rodzaj === '30') return { od: plusDni(koniec, -29), do: koniec };
  if (rodzaj === '12m') {
    const m = koniec.slice(0, 7);
    const ostatniPelny = ostatniDzien(m) === koniec ? m : miesiacPrzed(m, 1);
    return { od: `${miesiacPrzed(ostatniPelny, 11)}-01`, do: ostatniDzien(ostatniPelny) };
  }
  throw new Error(`nieznany okres: ${rodzaj}`);
}

// Kolejne doby od..do włącznie.
export function dobyOkresu({ od, do: doDoby }) {
  const wynik = [];
  for (let d = od; d <= doDoby; d = plusDni(d, 1)) wynik.push(d);
  return wynik;
}

// Czy godzina (0–23, początek godziny w czasie polskim) jest wybrana. godziny: { od: 0–23, do: 1–24 }.
// od < do – zwykły przedział [od, do); od > do – przez północ: [od, 24) i [0, do). od === do – nic (błąd wpisu).
export function wGodzinach(h, { od, do: doGodz }) {
  if (od < doGodz) return h >= od && h < doGodz;
  if (od > doGodz) return h >= od || h < doGodz;
  return false;
}

export const CALA_DOBA = Object.freeze({ od: 0, do: 24 });

/**
 * Liczy wynik. Wejście:
 *   historia – zawartość rce-historia.json; mw – średni pobór (MW, > 0);
 *   godziny – { od, do } (CALA_DOBA – cała doba); dni – 'wszystkie' | 'robocze'; rodzajOkresu – '30' | '12m'.
 * Wynik: { okres, dobPoliczonych, dobWOkresie, brakujace: [doby], godzin, energiaMwh, koszt, srednia,
 *          ujemne, profil: [{ godz, srednia, wybrana }], najtansze, najdrozsze } albo { blad }.
 */
export function policz({ historia, mw, godziny, dni, rodzajOkresu }) {
  if (!(mw > 0)) return { blad: 'mw' };
  if (godziny.od === godziny.do) return { blad: 'godziny' };
  const zakres = okres(historia, rodzajOkresu);
  if (!zakres) return { blad: 'dane' };
  const doby = dobyOkresu(zakres).filter((d) => dni !== 'robocze' || roboczy(d));
  const brakujace = [];
  let godzin = 0;
  let sumaSrednich = 0; // zł/MWh × h, w groszach – bez błędów dodawania ułamków
  let ujemne = 0;
  const kubelki = Array.from({ length: 24 }, () => ({ suma: 0, n: 0 }));
  for (const d of doby) {
    const doba = historia.doby?.[d];
    if (!doba) {
      brakujace.push(d);
      continue;
    }
    doba.godz.forEach((h, i) => {
      const grosze = Math.round(doba.srednia[i] * 100);
      kubelki[h].suma += grosze;
      kubelki[h].n += 1;
      if (!wGodzinach(h, godziny)) return;
      godzin += 1;
      sumaSrednich += grosze;
      ujemne += doba.ujemne[i];
    });
  }
  const dobPoliczonych = doby.length - brakujace.length;
  if (!godzin) return { blad: 'brak-godzin', okres: zakres, dobPoliczonych, dobWOkresie: doby.length, brakujace };
  const profil = kubelki
    .map((k, godz) => ({ godz, srednia: k.n ? k.suma / k.n / 100 : null, wybrana: wGodzinach(godz, godziny) }))
    .filter((p) => p.srednia !== null);
  const rosnaco = [...profil].sort((a, b) => a.srednia - b.srednia || a.godz - b.godz);
  const malejaco = [...profil].sort((a, b) => b.srednia - a.srednia || a.godz - b.godz);
  return {
    okres: zakres,
    dobPoliczonych,
    dobWOkresie: doby.length,
    brakujace,
    godzin,
    energiaMwh: mw * godzin,
    koszt: (mw * sumaSrednich) / 100,
    srednia: sumaSrednich / godzin / 100,
    ujemne,
    profil,
    najtansze: rosnaco.slice(0, 3),
    najdrozsze: malejaco.slice(0, 3),
  };
}

// Zaokrąglenie do 3 cyfr znaczących (decyzja Ani 3.12.2026) – rozbite na liczbę i rząd wielkości do zapisu słownego:
// 4 563 210 → { liczba: 4.56, rzad: 'mln' }; 456 321 → { 456, 'tys' }; 987,6 → { 988, '' }; 0 → { 0, '' }.
export function trzyCyfry(x) {
  if (!Number.isFinite(x)) return null;
  if (x === 0) return { liczba: 0, rzad: '' };
  const z = Number(x.toPrecision(3));
  const a = Math.abs(z);
  if (a >= 1e9) return { liczba: Number((z / 1e9).toPrecision(3)), rzad: 'mld' };
  if (a >= 1e6) return { liczba: Number((z / 1e6).toPrecision(3)), rzad: 'mln' };
  if (a >= 1e3) return { liczba: Number((z / 1e3).toPrecision(3)), rzad: 'tys' };
  return { liczba: z, rzad: '' };
}

// Data pobrania do linijki źródła przy wyniku: czasy pobrania miesięcy z okresu (meta.pobrania_miesiecy) –
// najwcześniejszy i najpóźniejszy (ISO; zwykle ten sam dzień).
export function datyPobrania(historia, { od, do: doDoby }) {
  const p = historia?.meta?.pobrania_miesiecy ?? {};
  const daty = Object.entries(p)
    .filter(([m]) => m >= od.slice(0, 7) && m <= doDoby.slice(0, 7))
    .map(([, czas]) => czas)
    .sort();
  return daty.length ? { od: daty[0], do: daty.at(-1) } : null;
}
