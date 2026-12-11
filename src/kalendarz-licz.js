// Kalendarz energetyki – reguły bez strony i bez słowników (D6.2b). Jedno miejsce dla kalendarza (src/kalendarz.js)
// i linijki „Najbliższy termin” w panelu „Co się zmieni?” – ta sama reguła sortowania, bez kopii.
// Testy: scripts/testy-kalendarz.mjs.

// Klucz do sortowania: rok, potem początek okresu; termin z dokładnością do roku – na końcu swojego roku.
export function kluczTerminu(x) {
  const rok = x.od.slice(0, 4);
  if (x.dokladnosc === 'rok') return `${rok}-99`;
  if (x.dokladnosc === 'kwartal') return `${rok}-${String((Number(x.od.slice(6)) - 1) * 3 + 1).padStart(2, '0')}`;
  if (x.dokladnosc === 'polrocze') return `${rok}-${x.od.slice(6) === '1' ? '01' : '07'}`;
  return x.od;
}

export const porownajTerminy = (a, b) => kluczTerminu(a).localeCompare(kluczTerminu(b));

const dwa = (n) => String(n).padStart(2, '0');
// Ostatni dzień miesiąca (1–12) w roku – bez stref czasowych.
const ostatniDzien = (rok, miesiac) => new Date(Date.UTC(Number(rok), miesiac, 0)).getUTCDate();

// Ostatni dzień okresu „wartosc” z dokładnością „dokladnosc” – RRRR-MM-DD.
function koniecOkresu(wartosc, dokladnosc) {
  const rok = wartosc.slice(0, 4);
  if (dokladnosc === 'rok') return `${rok}-12-31`;
  if (dokladnosc === 'kwartal') {
    const m = Number(wartosc.slice(6)) * 3;
    return `${rok}-${dwa(m)}-${dwa(ostatniDzien(rok, m))}`;
  }
  if (dokladnosc === 'polrocze') return wartosc.slice(6) === '1' ? `${rok}-06-30` : `${rok}-12-31`;
  if (dokladnosc === 'miesiac') {
    const m = Number(wartosc.slice(5, 7));
    return `${rok}-${dwa(m)}-${dwa(ostatniDzien(rok, m))}`;
  }
  return wartosc; // dzień
}

// Koniec całego terminu (decyzja Ani 11.12.2026): koniec okresu, a przy zakresie – koniec okresu „do”.
export function koniecTerminu(x) {
  return x.do ? koniecOkresu(x.do, x.dokladnosc_do ?? x.dokladnosc) : koniecOkresu(x.od, x.dokladnosc);
}

// Termin minął, gdy cały jego okres skończył się przed dniem „dzis” (RRRR-MM-DD, czas polski).
export const minal = (x, dzis) => koniecTerminu(x) < dzis;

// Dzisiejsza data w Warszawie (RRRR-MM-DD).
export function dzisWarszawa(teraz = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(teraz);
}

// Wszystkie terminy kalendarza po kolei: ta sama reguła co kalendarz (kluczTerminu); przy równym kluczu – kolejność
// wpisów w danych i terminów we wpisie (sortowanie stabilne).
export function wszystkieTerminy(wpisy) {
  return wpisy.flatMap((wpis) => wpis.terminy.map((termin) => ({ wpis, termin }))).sort((a, b) => porownajTerminy(a.termin, b.termin));
}

// Najbliższy termin (decyzje Ani 11.12.2026): pierwszy po kolei, który jeszcze nie minął; „pozostale” – liczba
// wszystkich innych terminów w kalendarzu (karta pokazuje wszystkie). Gdy wszystkie minęły – najblizszy: null.
export function najblizszyTermin(wpisy, dzis) {
  const lista = wszystkieTerminy(wpisy);
  const najblizszy = lista.find((p) => !minal(p.termin, dzis)) ?? null;
  return { najblizszy, pozostale: najblizszy ? lista.length - 1 : lista.length };
}

// Pierwsze zdanie tekstu wpisu (decyzja Ani 11.12.2026: zdanie wycięte z tekstu wpisu, nie nowy tekst). Koniec zdania:
// kropka, „!” albo „?”, po nich spacja i wielka litera (np. „… 1 stycznia 2027 r. Wsparcie …”). Skrót przed małą literą
// albo cyfrą („z 2026 r. podaje”, „od 7.00”) zdania nie kończy. Data dokumentu po „z” („W odpowiedzi z 23 lipca
// 2026 r. Ministerstwo …”) też nie – to środek zdania. Bez takiego miejsca – cały tekst.
// Wszystkie wpisy PL i EN sprawdza scripts/testy-kalendarz.mjs.
const KONIEC_ZDANIA = /[.!?](?=\s+\p{Lu})/gu;
const DATA_PO_Z = /(?:^|\s)z (?:\d{1,2} \p{L}+ )?\d{4} r\.$/u;
export function pierwszeZdanie(tekst) {
  for (const m of tekst.matchAll(KONIEC_ZDANIA)) {
    const zdanie = tekst.slice(0, m.index + 1);
    if (!DATA_PO_Z.test(zdanie)) return zdanie.trim();
  }
  return tekst.trim();
}
