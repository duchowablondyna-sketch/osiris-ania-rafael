// Robot źródeł – filtr „energetyka” (decyzje Ani 2.12.2026). Zwykły kod, bez AI.
// Kryteria (każde osobno, wynik pokazuje wszystkie trafione – Radar widzi, co złapało tylko jedno kryterium):
//   1. hasło ELI – tylko hasła, które dosłownie istnieją w /eli/keywords (sprawdzone 2.12.2026: 27 z 27),
//   2. wydawca ELI (releasedBy) – „MIN. ENERGII” (wartość występuje, np. DU/2026/1577),
//   3. rdzeń słowa w tytule (i opisie procesu Sejmu) – szukany od początku słowa,
//   4. wzorce „pomijaj” – wpis trafia do dziennika jako „pominięte: …” (ceny paliw w ME i ELI; od 18.12.2026 –
//      wariant B, decyzja Ani: utrudnienia drogowe w PEJ, przerwy w mapie sytuacji radiacyjnej w PAA).
// Całe źródła (bez filtra słów): ME, PEJ, OSGE, PAA – wszystko z nich jest o energetyce.
// Słowa bez hasła w ELI (przyłącz, rynek mocy, kogenerac, elektromobil, elektroenerget, ciepłown, morskie farmy)
// działają tylko jako rdzenie w tytule. Test: node --test scripts/robot-zrodla/testy.mjs.

export const HASLA_ELI = [
  // tematy
  'energetyka', 'energetyczne prawo', 'energetyczna gospodarka', 'odnawialne źródła energii', 'energetyka jądrowa',
  'atomowe prawo', 'dozór jądrowy', 'materiały jądrowe', 'gazociągi i sieci gazowe', 'paliwa', 'paliwa alternatywne',
  'biopaliwa', 'sektor naftowy', 'górnictwo', 'górnicze prawo', 'węgiel', 'ceny i stawki taryfowe',
  'urządzenia energetyczne', 'gazy cieplarniane', 'opłata klimatyczna', 'pojazdy elektryczne',
  // instytucje (też hasła w słowniku /eli/keywords)
  'Ministerstwo Energii', 'Min. Energii', 'Urząd Regulacji Energetyki', 'Prezes Urzędu Regulacji Energetyki',
  'Ministerstwo Klimatu i Środowiska', 'Państwowa Agencja Atomistyki',
];

export const WYDAWCY_ELI = ['MIN. ENERGII'];

// Rdzenie: nazwa (pokazywana w dzienniku) → wyrażenie dopasowane od początku słowa (wielkość liter bez znaczenia,
// z wyjątkiem „OZE”). Odmiana: „wodór/wodoru”, „rynek/rynku mocy”; „gaz” bez „gazeta/gazecie”.
const POCZATEK = '(?:^|[^\\p{L}\\p{N}])';
const rdzen = (nazwa, wzor = nazwa, flagi = 'iu') => ({ nazwa, re: new RegExp(POCZATEK + wzor, flagi) });
export const RDZENIE = [
  rdzen('energ'), rdzen('elektroenerget'), rdzen('odnawialn'), rdzen('OZE', 'OZE(?![\\p{L}])', 'u'),
  rdzen('wiatr'), rdzen('fotowolt'), rdzen('prosument'), rdzen('gaz', 'gaz(?!et|ec)'), rdzen('paliw'), rdzen('ciepł'),
  rdzen('ciepłownic'), rdzen('jądrow'), rdzen('atom'), rdzen('górnic'), rdzen('węgl'), rdzen('klimat'), rdzen('emisj'),
  rdzen('przesył'), rdzen('dystrybu'), rdzen('taryf'), rdzen('magazyn energii', 'magazyn\\p{L}* energii'),
  rdzen('wodór', 'wod[oó]r'), rdzen('biometan'), rdzen('biogaz'),
  // dodatki Ani 2.12.2026
  rdzen('przyłącz'), rdzen('rynek mocy', 'ryn(?:ek|ku|kiem) mocy'), rdzen('kogenerac'), rdzen('elektromobil'),
  rdzen('sieci elektroenergetyczn'),
  // pełne nazwy (z planu; i tak łapie je „energ”, zostają dla czytelności wyniku)
  rdzen('Prawo energetyczne', 'Prawo energetyczne'), rdzen('o odnawialnych źródłach energii', 'o odnawialnych źródłach energii'),
  rdzen('Urząd Regulacji Energetyki', 'Urz[ąę]d\\p{L}* Regulacji Energetyki'),
];
// „morsk” + „farm” – oba w tym samym tekście (morskie farmy wiatrowe).
const MORSKIE_FARMY = { nazwa: 'morsk + farm', re: [new RegExp(POCZATEK + 'morsk', 'iu'), new RegExp(POCZATEK + 'farm', 'iu')] };

// Wzorce do pomijania – te same co w zrodla/katalog.json → odczyt.pomijaj (test pilnuje zgodności).
// Wielkość liter bez znaczenia (np. „Czasowe zamknięcie Drogi Pożarowej”).
export const POMIJAJ = {
  'me-aktualnosci': [{ wzor: 'Maksymalna cena detaliczna paliw', powod: 'ceny paliw' }],
  eli: [{ wzor: 'w sprawie maksymalnej ceny paliw ciekłych', powod: 'ceny paliw' }],
  'sejm-api': [],
  'pej-aktualnosci': [
    { wzor: 'zamknięcie drogi', powod: 'utrudnienia drogowe' },
    { wzor: 'zamknięta do', powod: 'utrudnienia drogowe' },
  ],
  'osge-aktualnosci': [],
  'paa-aktualnosci': [{ wzor: 'utrudnienia w dostępie do mapy sytuacji radiacyjnej', powod: 'przerwa w mapie sytuacji radiacyjnej' }],
};

// Źródła przepuszczane w całości (filtr słów tylko dla Sejmu i ELI) – nazwa do dziennika („źródło: …”).
export const CALE_ZRODLA = {
  'me-aktualnosci': 'Ministerstwo Energii',
  'pej-aktualnosci': 'Polskie Elektrownie Jądrowe',
  'osge-aktualnosci': 'Orlen Synthos Green Energy',
  'paa-aktualnosci': 'Państwowa Agencja Atomistyki',
};

const male = (s) => s.toLocaleLowerCase('pl');

/**
 * Ocena jednego wpisu.
 * @param {{ zrodlo: string, tytul: string, opis?: string, hasla?: string[], wydawcy?: string[] }} w
 * @returns {{ wynik: 'tak'|'pominiete'|'nie', filtr: string }} filtr – tekst do dziennika
 */
export function ocen({ zrodlo, tytul, opis = '', hasla = [], wydawcy = [] }) {
  for (const p of POMIJAJ[zrodlo] ?? []) {
    if (male(tytul).includes(male(p.wzor))) return { wynik: 'pominiete', filtr: `pominięte: ${p.powod}` };
  }
  // ME, PEJ, OSGE, PAA – całe źródło jest energetyczne (filtr słów tylko dla Sejmu i ELI).
  if (zrodlo in CALE_ZRODLA) return { wynik: 'tak', filtr: `źródło: ${CALE_ZRODLA[zrodlo]}` };

  const powody = [];
  const haslaMale = new Set(hasla.map(male));
  for (const h of HASLA_ELI) if (haslaMale.has(male(h))) powody.push(`hasło ELI: ${h}`);
  for (const w of WYDAWCY_ELI) if (wydawcy.includes(w)) powody.push(`wydawca: ${w}`);
  const tekst = `${tytul}\n${opis}`;
  const trafione = RDZENIE.filter((r) => r.re.test(tekst)).map((r) => r.nazwa);
  if (MORSKIE_FARMY.re.every((re) => re.test(tekst))) trafione.push(MORSKIE_FARMY.nazwa);
  if (trafione.length) powody.push(`tytuł: ${trafione.join(', ')}`);

  return powody.length ? { wynik: 'tak', filtr: powody.join(' · ') } : { wynik: 'nie', filtr: 'nie' };
}
