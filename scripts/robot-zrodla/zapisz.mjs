// Robot źródeł – zapis na gałąź robot-dane (zadanie „Zapisz” w .github/workflows/robot-zrodla.yml).
// Ten plik tylko zapisuje pliki w podanym folderze (kopii gałęzi robot-dane); commit i push robi workflow,
// zawsze i tylko poleceniem: git push origin HEAD:refs/heads/robot-dane.
//
//   node zapisz.mjs dziennik    --wynik <folder robota> --dane <kopia robot-dane>
//   node zapisz.mjs zgloszenia  --wynik <folder robota> --otwarte <otwarte.json> --przebieg <adres przebiegu> --wyjscie <folder>
//
// Gałąź robot-dane: README.md, stan.json, dziennik/RRRR-MM.jsonl (pierwsza linia – nagłówek ze źródłami
// i licencjami, potem jeden wpis na linię: data, zrodlo, tytul, link, status, filtr).
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { BLEDY_DO_ISSUE } from './robot.mjs';

export const NAGLOWEK = {
  naglowek: 'Dziennik robota źródeł SOURCE (wewnętrznie: OSIRIS) – sprawy energetyczne z Sejmu, ELI, Ministerstwa Energii, PEJ, OSGE i PAA',
  zrodla: [
    { id: 'sejm-api', nazwa: 'API Sejmu RP – procesy legislacyjne', licencja: 'nie podana' },
    { id: 'eli', nazwa: 'ELI – Dziennik Ustaw i Monitor Polski (API Sejmu)', licencja: 'nie podana' },
    { id: 'me-aktualnosci', nazwa: 'Ministerstwo Energii – aktualności (gov.pl)', licencja: 'teksty gov.pl: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)' },
    { id: 'pej-aktualnosci', nazwa: 'Polskie Elektrownie Jądrowe – aktualności (pej.pl)', licencja: 'nie podana' },
    { id: 'osge-aktualnosci', nazwa: 'Orlen Synthos Green Energy – aktualności (osge.com, RSS)', licencja: 'nie podana' },
    { id: 'paa-aktualnosci', nazwa: 'Państwowa Agencja Atomistyki – aktualności (gov.pl)', licencja: 'teksty gov.pl: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)' },
  ],
  pola: {
    data: 'data zmiany w źródle (RRRR-MM-DD)',
    zrodlo: 'id karty w zrodla/katalog.json',
    tytul: 'tytuł ze źródła, bez zmian',
    link: 'adres wpisu (Sejm i ELI – adres w API)',
    status: 'nowy – pierwszy raz widziany i ogłoszony/rozpoczęty w ostatnich 14 dniach (ME, PEJ, OSGE, PAA: każdy nowy adres); zmiana – zmiana czegoś starszego',
    filtr: 'dlaczego wpis jest w dzienniku (hasło ELI, wydawca, rdzeń w tytule, „pominięte: …”)',
  },
  karty: 'zrodla/katalog.json i ZRODLA.md na gałęzi main',
};

export const README = `# robot-dane – dziennik robota źródeł

Tę gałąź pisze tylko robot (\`.github/workflows/robot-zrodla.yml\` na main). Nie ma wspólnej historii z \`main\`
i nie jest stroną – nic stąd nie trafia na energysourcemap.com. Nie scalać do main.

- \`dziennik/RRRR-MM.jsonl\` – jeden plik na miesiąc. Pierwsza linia: nagłówek ze źródłami i licencjami.
  Potem jeden wpis na linię: \`data\`, \`zrodlo\`, \`tytul\`, \`link\`, \`status\` (nowy/zmiana), \`filtr\`.
  Bez treści dokumentów.
- \`stan.json\` – skąd robot zaczyna następnym razem (ostatnio widziana zmiana, błędy z rzędu,
  widziane zmiany i adresy z ostatnich 30 dni).

Źródła i licencje:
- API Sejmu RP (procesy legislacyjne) – licencja nie podana.
- ELI – Dziennik Ustaw i Monitor Polski (API Sejmu) – licencja nie podana.
- Ministerstwo Energii, aktualności (gov.pl) – teksty CC BY-SA 4.0.
- Polskie Elektrownie Jądrowe, aktualności (pej.pl) – licencja nie podana.
- Orlen Synthos Green Energy, aktualności (osge.com, RSS) – licencja nie podana.
- Państwowa Agencja Atomistyki, aktualności (gov.pl) – teksty CC BY-SA 4.0.

Z PEJ i OSGE (licencja nie podana) zapisujemy tylko datę, tytuł i link – jak z API Sejmu.

Karty źródeł: \`zrodla/katalog.json\`, opis: \`ZRODLA.md\`, bezpieczeństwo: \`BEZPIECZENSTWO.md\` (main).
`;

const czytaj = (plik) => JSON.parse(readFileSync(plik, 'utf-8'));

// Stan bez samych godzin przebiegu – te zmieniają się zawsze i same nie są powodem do zapisu.
export function stanBezGodzin(stan) {
  const s = structuredClone(stan);
  delete s.ostatni_przebieg;
  for (const z of Object.values(s.zrodla ?? {})) {
    delete z.ostatni_sukces;
    if (z.ostatni_blad && typeof z.ostatni_blad === 'object') delete z.ostatni_blad.czas;
  }
  return s;
}

// Reguła zapisu (decyzja Ani 3.12.2026): zapisujemy, gdy są wpisy do dziennika ALBO stan – porównany jako dane
// (sparsowany JSON, kolejność pól bez znaczenia), bez godzin – się zmienił: licznik i komunikat błędu,
// „ostatnio widziany”, pamięć widzianych zmian. Brak poprzedniego stanu (pierwszy przebieg) – zapis.
// Drugi przebieg tego samego dnia bez nowości niczego nie zapisuje (bez commita).
export function trzebaZapisac({ wpisy, poprzedni, nowy }) {
  if (wpisy.length) return true;
  if (!poprzedni) return true;
  return !isDeepStrictEqual(stanBezGodzin(poprzedni), stanBezGodzin(nowy));
}

export function zapiszDziennik({ wynik: folderWyniku, dane }) {
  const wynik = czytaj(join(folderWyniku, 'wynik.json'));
  if (wynik.tryb === 'proba') throw new Error('tryb próba – nic nie zapisuję');
  const wpisy = czytaj(join(folderWyniku, 'wpisy.json'));
  const stanPlik = join(dane, 'stan.json');
  const poprzedni = existsSync(stanPlik) ? czytaj(stanPlik) : null;
  const nowy = czytaj(join(folderWyniku, 'stan.json'));
  // Bez zmian – nie ruszamy żadnego pliku; workflow widzi pusty diff („Nic do zapisania.”) i nie robi commita.
  if (!trzebaZapisac({ wpisy, poprzedni, nowy })) return { plik: null, dopisane: 0, zapisane: false };
  const miesiac = wynik.przebieg.slice(0, 7);
  mkdirSync(join(dane, 'dziennik'), { recursive: true });
  const plik = join(dane, 'dziennik', `${miesiac}.jsonl`);
  if (!existsSync(plik)) writeFileSync(plik, JSON.stringify(NAGLOWEK) + '\n');
  if (wpisy.length) appendFileSync(plik, wpisy.map((w) => JSON.stringify(w)).join('\n') + '\n');
  writeFileSync(join(dane, 'stan.json'), readFileSync(join(folderWyniku, 'stan.json')));
  writeFileSync(join(dane, 'README.md'), README);
  return { plik, dopisane: wpisy.length, zapisane: true };
}

export const tytulIssue = (id) => `[Robot źródeł] Problem z danymi: ${id}`;

// Issue po BLEDY_DO_ISSUE błędach z rzędu jednego źródła – tylko gdy nie ma otwartego issue o tym tytule.
export function doZgloszenia({ wynik, otwarteTytuly, przebieg }) {
  const otwarte = new Set(otwarteTytuly);
  return wynik.zrodla
    .filter((r) => r.stan === 'blad' && r.bledy_z_rzedu >= BLEDY_DO_ISSUE && !otwarte.has(tytulIssue(r.id)))
    .map((r) => ({
      tytul: tytulIssue(r.id),
      tresc: [
        `Robot źródeł nie może odczytać źródła **${r.id}** (${r.nazwa}) – ${r.bledy_z_rzedu} przebiegi z rzędu.`,
        '',
        `- Ostatni błąd: ${r.blad}`,
        `- Przebieg: ${przebieg}`,
        '- Data „ostatnio widziany” nie jest przesuwana – po naprawie robot nadrobi zaległość.',
        '',
        'Co zrobić: otworzyć źródło (adres w karcie `zrodla/katalog.json`), porównać z komunikatem i zdecydować:',
        'poprawić odczyt (`scripts/robot-zrodla/`, testy) albo opisać zmianę u źródła. Gdy źródło znów działa,',
        'robot sam wyzeruje licznik; to issue trzeba zamknąć ręcznie. Robot nigdy nic nie scala.',
      ].join('\n'),
    }));
}

function main() {
  const [polecenie, ...reszta] = process.argv.slice(2);
  const { values: a } = parseArgs({
    args: reszta,
    options: { wynik: { type: 'string' }, dane: { type: 'string' }, otwarte: { type: 'string' }, przebieg: { type: 'string' }, wyjscie: { type: 'string' } },
  });
  if (polecenie === 'dziennik' && a.wynik && a.dane) {
    const { plik, dopisane, zapisane } = zapiszDziennik(a);
    console.log(zapisane
      ? `Dziennik: ${plik} (+${dopisane} wpisów), stan.json, README.md`
      : 'Bez nowych wpisów i bez zmian stanu (poza godzinami) – nic nie zapisuję.');
  } else if (polecenie === 'zgloszenia' && a.wynik && a.otwarte && a.przebieg && a.wyjscie) {
    const lista = doZgloszenia({
      wynik: czytaj(join(a.wynik, 'wynik.json')),
      otwarteTytuly: czytaj(a.otwarte).map((i) => i.title),
      przebieg: a.przebieg,
    });
    mkdirSync(a.wyjscie, { recursive: true });
    lista.forEach((z, i) => writeFileSync(join(a.wyjscie, `${i + 1}.json`), JSON.stringify(z) + '\n'));
    console.log(`Issue do otwarcia: ${lista.length}`);
  } else {
    throw new Error('użycie: zapisz.mjs dziennik --wynik … --dane …  |  zapisz.mjs zgloszenia --wynik … --otwarte … --przebieg … --wyjscie …');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (e) {
    console.error(`Robot źródeł (zapis) – przerwany: ${e.message}`);
    process.exit(1);
  }
}
