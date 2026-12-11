// Zapis terminów kalendarza energetyki (M2c, decyzje Ani 11.12.2026) – jedno źródło prawdy dla strony i serwera MCP.
// Czysty plik: bez importów, bez DOM, bez stanu globalnego – język zawsze parametrem: 'pl' albo 'en' (inny – błąd).
// Korzystają: src/kalendarz.js (terminy i wielkości w kalendarzu), słowniki (klucze karta.kal_rok … karta.kal_wstepnie
// i karta.kal_ilosc.* wskazują na wzory stąd), src/jezyk.js (LOKALE i nazwa miesiąca – formatMiesiaca na całej stronie).
// Serwer MCP (osobne repo): przy budowaniu strony ten plik bez zmian trafia do /data/kalendarz-format.mjs, a jego sha256
// do /data/teksty-mcp.json (pole formatowanie_terminow); serwer kopiuje go przy swoim budowaniu i sprawdza sha256.
// Twarde spacje (\u00a0) jak na stronie – nie zamieniać na zwykłe. Test: node --test scripts/testy-kalendarz-format.mjs.

export const WERSJA_FORMATU_TERMINOW = 1;

// Formaty liczb i dat: PL – 8,3 GW, 23.11.2026; EN – 8.3 GW, 23 Nov 2026 (angielski brytyjski).
export const LOKALE = { pl: 'pl-PL', en: 'en-GB' };

// Wzory zapisu jednego terminu (przeniesione ze słowników bez zmiany znaku).
export const FORMATY_TERMINOW = {
  pl: {
    rok: (r) => `${r}\u00a0r.`,
    kwartal: (q, r) => `${['I', 'II', 'III', 'IV'][q - 1]}\u00a0kw.\u00a0${r}\u00a0r.`,
    polrocze: (h, r) => `${h === 1 ? 'I' : 'II'}\u00a0półr.\u00a0${r}\u00a0r.`,
    miesiac: (m) => `${m}\u00a0r.`,
    dzien: (d) => `${d}\u00a0r.`,
    zakres: (a, b) => `${a} – ${b}`,
    zakres_lat: (a, b) => `${a}–${b}\u00a0r.`,
    nie_pozniej_rok: (r) => `do końca ${r}\u00a0r.`,
    nie_pozniej: (p) => `nie później niż ${p}`,
    koniec: (r) => `koniec ${r}\u00a0r.`,
    okolo: (p) => `ok. ${p}`,
    przelom: (p) => `przełom ${p}`,
    wstepnie: (p) => `${p} (wstępnie)`,
  },
  en: {
    rok: (r) => `${r}`,
    kwartal: (q, r) => `Q${q}\u00a0${r}`,
    polrocze: (h, r) => `H${h} ${r}`,
    miesiac: (m) => `${m}`,
    dzien: (d) => `${d}`,
    zakres: (a, b) => `${a} – ${b}`,
    zakres_lat: (a, b) => `${a}–${b}`,
    nie_pozniej_rok: (r) => `by the end of ${r}`,
    nie_pozniej: (p) => `${p} at the latest`,
    koniec: (r) => `end of ${r}`,
    okolo: (p) => `around ${p}`,
    przelom: (p) => `turn of ${p}`,
    wstepnie: (p) => `${p} (preliminary)`,
  },
};

// Wielkość przy terminie: „4 GW”, „0,1925 zł/kWh netto”, „800 mln zł” / „PLN 800 million”.
export const JEDNOSTKI = {
  pl: {
    gw: (n) => `${n} GW`,
    zl_mwh: (n) => `${n} zł/MWh`,
    zl_kwh_netto: (n) => `${n} zł/kWh netto`,
    mln_zl: (n) => `${n} mln zł`,
  },
  en: {
    gw: (n) => `${n} GW`,
    zl_mwh: (n) => `PLN ${n}/MWh`,
    zl_kwh_netto: (n) => `PLN ${n}/kWh net`,
    mln_zl: (n) => `PLN ${n} million`,
  },
};

// Liczba miejsc po przecinku jak w dokumencie (dane trzymają liczbę, np. 0.195 = „0,1950” u URE).
export const MIEJSCA_JEDNOSTEK = { zl_kwh_netto: 4, zl_mwh: 2 };

function jezykZapisu(jezyk) {
  if (!Object.hasOwn(LOKALE, jezyk)) throw new Error(`kalendarz-format: język „${jezyk}” – tylko 'pl' albo 'en'`);
  return jezyk;
}

// Miesiąc i rok z RRRR-MM: „lipiec 2026” / „July 2026”.
export function nazwaMiesiaca(rrrrMm, jezyk) {
  const s = new Date(`${rrrrMm}-15T12:00:00Z`).toLocaleDateString(LOKALE[jezykZapisu(jezyk)], { timeZone: 'UTC', month: 'long', year: 'numeric' });
  return jezyk === 'pl' ? s.replace(/^./, (z) => z.toLowerCase()) : s;
}

// Jeden punkt w czasie z dokładnością źródła: „2036 r.”, „I kw. 2027 r.”, „1 stycznia 2027 r.”, „czerwiec 2026 r.”.
// Pole od / do z kalendarz.json: RRRR (rok), RRRR-Qn (kwartal), RRRR-Hn (polrocze), RRRR-MM (miesiac), RRRR-MM-DD (dzien).
export function punktTerminu(wartosc, dokladnosc, jezyk) {
  const f = FORMATY_TERMINOW[jezykZapisu(jezyk)];
  const rok = wartosc.slice(0, 4);
  if (dokladnosc === 'rok') return f.rok(rok);
  if (dokladnosc === 'kwartal') return f.kwartal(Number(wartosc.slice(6)), rok);
  if (dokladnosc === 'polrocze') return f.polrocze(Number(wartosc.slice(6)), rok);
  if (dokladnosc === 'miesiac') return f.miesiac(nazwaMiesiaca(wartosc, jezyk));
  const dzien = new Date(`${wartosc}T12:00:00Z`).toLocaleDateString(LOKALE[jezyk], { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  return f.dzien(dzien);
}

// Termin (albo stary termin z historii) z przybliżeniem: „do końca 2026 r.”, „nie później niż I kw. 2027 r.”, „2026–2027 r.”.
// Pola: od, do (zakres), dokladnosc, dokladnosc_do (gdy koniec zakresu ma inną dokładność), przyblizenie.
export function formatTerminu(x, jezyk) {
  const f = FORMATY_TERMINOW[jezykZapisu(jezyk)];
  if (x.do) {
    const dokladnoscDo = x.dokladnosc_do ?? x.dokladnosc;
    if (x.dokladnosc === 'rok' && dokladnoscDo === 'rok') return f.zakres_lat(x.od, x.do);
    return f.zakres(punktTerminu(x.od, x.dokladnosc, jezyk), punktTerminu(x.do, dokladnoscDo, jezyk));
  }
  const p = punktTerminu(x.od, x.dokladnosc, jezyk);
  switch (x.przyblizenie) {
    case 'nie_pozniej_niz':
      return x.dokladnosc === 'rok' ? f.nie_pozniej_rok(x.od) : f.nie_pozniej(p);
    case 'koniec':
      return f.koniec(x.od.slice(0, 4));
    case 'okolo':
      return f.okolo(p);
    case 'przelom':
      return f.przelom(p);
    case 'wstepnie':
      return f.wstepnie(p);
    default:
      return p;
  }
}

// Jednostka z danych → klucz: „zł/kWh netto” → zl_kwh_netto, „mln zł” → mln_zl, „GW” → gw.
export function kluczJednostki(jednostka) {
  return jednostka
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '_');
}

// Wielkość przy terminie ({ wartosc, jednostka } z kalendarz.json) – liczba wg języka, miejsca jak w dokumencie.
export function iloscTerminu(wielkosc, jezyk) {
  const klucz = kluczJednostki(wielkosc.jednostka);
  const wzor = JEDNOSTKI[jezykZapisu(jezyk)][klucz];
  if (!wzor) throw new Error(`kalendarz-format: nieznana jednostka „${wielkosc.jednostka}” (${klucz})`);
  const miejsca = MIEJSCA_JEDNOSTEK[klucz];
  const opcje = miejsca === undefined ? {} : { minimumFractionDigits: miejsca, maximumFractionDigits: miejsca };
  return wzor(wielkosc.wartosc.toLocaleString(LOKALE[jezyk], opcje));
}
