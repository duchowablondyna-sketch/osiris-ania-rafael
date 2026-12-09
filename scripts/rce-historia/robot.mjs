// Robot RCE (PR 1b, decyzje Ani 9.12.2026) – zadanie „Pobierz z API PSE” w .github/workflows/robot-rce.yml.
// Czyta public/data/rce-historia.json, pobiera ponownie wybrane miesiące (porownaj.mjs → miesiaceDoPobrania),
// porównuje starą i nową historię i zapisuje wynik do katalogu --wyjscie:
//   wynik.json (zawsze), podsumowanie.md (zawsze), opis.md i rce-historia.json (tylko gdy przebieg się udał).
// Zasada wszystko albo nic: przy jakimkolwiek błędzie (API, obliczenia, plik) nie ma pliku z danymi ani opisu PR,
// a proces kończy się kodem 1 (czerwony przebieg → zadanie „Zgłoś problem” otwiera issue).
// Doba brakująca w odpowiedzi API to NIE błąd – tylko pozycja w opisie PR.
//
//   node scripts/rce-historia/robot.mjs --wyjscie <katalog> [--tryb normalny|proba|wymus-pr|wymus-problem] [--plik …]
//
// Połączenia: tylko przez utworzPobieranie() z pobierz.mjs (https://api.raporty.pse.pl/api/rce-pln, przerwa 2 s).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { dobaPL, oknoOd } from './licz.mjs';
import { przebieg, utworzPobieranie, BladApi } from './pobierz.mjs';
import { miesiaceDoPobrania, porownaj, decyzja, powodBezPR, opisPR, ostatniaDoba, tytulPR } from './porownaj.mjs';

export const TRYBY = ['normalny', 'proba', 'wymus-pr', 'wymus-problem'];
export const KOMUNIKAT_SYMULACJI = 'SYMULACJA – udawany błąd pobierania (tryb wymus-problem), bez połączenia z API PSE';
const MAKS_KOMUNIKATU = 500;

const rozmiary = (tekst) => ({ bajty: Buffer.byteLength(tekst), gzip: gzipSync(tekst).length });

/**
 * Cały przebieg robota bez zapisu na dysk. pobierz/licznik podmieniane w testach (bez sieci).
 * Zwraca { stan: 'zmiany' | 'bez-zmian' | 'blad', wynik, podsumowanie, opis?, plik?, roznice?, wybor? }.
 */
export async function uruchomRobota({ tekst, teraz = new Date(), pobierz, licznik = { zapytan: 0 }, tryb = 'normalny', log = () => {} }) {
  const naglowek = (stan) => `## Robot OSIRIS – historia RCE: \`${stan}\` (tryb: ${tryb})\n\n`;
  try {
    if (tryb === 'wymus-problem') throw new BladApi(KOMUNIKAT_SYMULACJI);
    const stara = JSON.parse(tekst);
    if (!stara?.doby || !Array.isArray(stara?.brakujace)) throw new Error('plik historii bez pól doby/brakujace');
    const wybor = miesiaceDoPobrania(stara, teraz);
    log(`Ostatnia doba w pliku: ${wybor.ostatnia}; pobieram ponownie: ${wybor.ponownie.join(', ')}`);
    const w = await przebieg({
      od: wybor.od, do: wybor.do, historia: stara, pobierz, licznik, teraz, log, ponownie: wybor.ponownie,
      zapisz: () => {}, // nic na dysk w trakcie – zapis dopiero po całym udanym przebiegu
    });
    const nowa = w.historia;
    const plik = JSON.stringify(nowa) + '\n';
    const roznice = porownaj(stara, nowa, { odOkna: oknoOd(dobaPL(teraz.getTime())) });
    const stan = decyzja(roznice);
    const przed = rozmiary(tekst), po = rozmiary(plik);
    const opis = opisPR({
      roznice, stara, nowa, czasPobrania: teraz, zapytan: licznik.zapytan, ponownie: wybor.ponownie,
      rozmiar: { przed: przed.bajty, po: po.bajty, gzipPrzed: przed.gzip, gzipPo: po.gzip },
    });
    const ostatnia = ostatniaDoba(nowa);
    const wynik = {
      stan, tryb, ostatnia, zmian_wstecz: roznice.zmianWstecz, doszlo: roznice.doszly.length,
      zapytan: licznik.zapytan, czas_pobrania: teraz.toISOString(),
    };
    let uwaga = '';
    if (stan === 'zmiany') uwaga = `Tytuł PR: „${tytulPR({ ostatnia, zmianWstecz: roznice.zmianWstecz, test: tryb === 'wymus-pr' })}”\n\n`;
    else uwaga = `${powodBezPR(roznice)}${tryb === 'wymus-pr' ? ' Tryb wymus-pr: testowy PR i tak powstanie.' : ''}\n\n`;
    if (tryb === 'proba') uwaga += `**Tryb próba:** ${stan === 'zmiany' ? 'robot otworzyłby teraz PR' : 'robot nie otworzyłby PR'} – w tym trybie nic nie wysyła.\n\n`;
    return { stan, wynik, opis, plik, roznice, wybor, podsumowanie: naglowek(stan) + uwaga + opis };
  } catch (e) {
    const komunikat = String(e?.message ?? e).slice(0, MAKS_KOMUNIKATU);
    const wynik = { stan: 'blad', tryb, komunikat, zapytan: licznik.zapytan, czas_pobrania: teraz.toISOString() };
    const podsumowanie = naglowek('blad') +
      `**Błąd:** ${komunikat.replace(/[`\r\n]/g, ' ')}\n\n` +
      'Zasada wszystko albo nic: żadnego PR z częścią danych – plik `public/data/rce-historia.json` na main bez zmian.\n\n' +
      (tryb === 'proba' ? '**Tryb próba:** bez issue.\n' : 'Zadanie „Zgłoś problem” otworzy issue (bez duplikatów).\n');
    return { stan: 'blad', wynik, podsumowanie };
  }
}

/** Zapis wyniku do katalogu. Plik danych i opis PR – tylko gdy przebieg się udał. */
export function zapiszWyjscie(katalog, r) {
  mkdirSync(katalog, { recursive: true });
  writeFileSync(join(katalog, 'wynik.json'), JSON.stringify(r.wynik, null, 2) + '\n');
  writeFileSync(join(katalog, 'podsumowanie.md'), r.podsumowanie);
  if (r.stan !== 'blad') {
    writeFileSync(join(katalog, 'opis.md'), r.opis);
    writeFileSync(join(katalog, 'rce-historia.json'), r.plik);
  }
}

async function main() {
  const { values: a } = parseArgs({
    options: {
      wyjscie: { type: 'string' },
      tryb: { type: 'string', default: 'normalny' },
      plik: { type: 'string', default: 'public/data/rce-historia.json' },
    },
  });
  if (!a.wyjscie || !TRYBY.includes(a.tryb)) {
    console.error(`Użycie: node scripts/rce-historia/robot.mjs --wyjscie <katalog> [--tryb ${TRYBY.join('|')}] [--plik …]`);
    process.exit(2);
  }
  let tekst = '';
  try {
    tekst = readFileSync(a.plik, 'utf-8');
  } catch (e) {
    tekst = ''; // brak pliku → błąd w uruchomRobota (JSON.parse) – też issue
  }
  const licznik = { zapytan: 0 };
  const r = await uruchomRobota({ tekst, licznik, tryb: a.tryb, pobierz: utworzPobieranie({ licznik }), log: (t) => console.log(t) });
  zapiszWyjscie(a.wyjscie, r);
  console.log(r.podsumowanie);
  if (r.stan === 'blad') process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(`Robot RCE – nieoczekiwany błąd: ${e.message}`);
    process.exit(1);
  });
}
