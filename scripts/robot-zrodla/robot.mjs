// Robot źródeł (automatyzacja krok 3, decyzje Ani 2.12.2026) – zwykły skrypt, bez AI.
// Codziennie pyta po kolei: API Sejmu (procesy), ELI (zmiany w DU i MP), Ministerstwo Energii (aktualności),
// a od 18.12.2026 także PEJ (API WordPressa), OSGE (RSS) i PAA (aktualności gov.pl); filtruje sprawy
// energetyczne i przygotowuje wpisy do dziennika. Sam niczego nie wysyła: zapis na gałąź
// robot-dane robi zadanie „Zapisz” w .github/workflows/robot-zrodla.yml (scripts/robot-zrodla/zapisz.mjs).
//
// Uruchom: node scripts/robot-zrodla/robot.mjs --stan <stan.json> --wyjscie <folder> [--proba] [--teraz ISO]
//   --stan    poprzedni stan (z gałęzi robot-dane); gdy pliku nie ma – pierwszy przebieg (ostatnie 7 dni),
//   --proba   nic nie jest przeznaczone do zapisu; podsumowanie ma pełną listę odrzuconych.
// Wyjście: stan.json (nowy stan), wpisy.json (do dziennika), wynik.json (stan źródeł, do issue), podsumowanie.md.
// W dzienniku tylko: data, źródło, tytuł, link, status (nowy/zmiana), wynik filtra – bez treści dokumentów.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { utworzPobieranie, BladZrodla } from './pobierz.mjs';
import { ZRODLA, dzien, czasWarszawa, dniWstecz, zPrzyszlosci, DNI_SWIEZOSCI } from './zrodla.mjs';
import { ocen } from './filtr.mjs';

export const PAMIEC_DNI = 30; // tyle dni pamiętamy widziane zmiany i adresy
export const BLEDY_DO_ISSUE = 2; // decyzja Ani 2.12.2026: issue po 2 błędach z rzędu jednego źródła

export function nowyStan() {
  return {
    wersja: 1,
    ostatni_przebieg: null,
    zrodla: Object.fromEntries(ZRODLA.map((z) => [z.id, {
      ostatnio_widziany: null, ostatni_sukces: null, bledy_z_rzedu: 0, ostatni_blad: null, widziane: {}, znane: {},
    }])),
  };
}

const przytnij = (mapa, odDnia) => Object.fromEntries(Object.entries(mapa).filter(([, d]) => d >= odDnia));

/**
 * Jeden przebieg. pobierz – z utworzPobieranie (w testach: udawane odpowiedzi).
 * Zwraca { stan, wpisy, zrodla: [{ id, nazwa, stan: 'ok'|'blad', blad, od, pobrane, nowe, wpisane, odrzucone, odrzuconeTytuly }] }.
 */
export async function przebieg({ stan: poprzedni, teraz, pobierz }) {
  const stan = structuredClone(poprzedni ?? nowyStan());
  for (const z of ZRODLA) stan.zrodla[z.id] ??= nowyStan().zrodla[z.id];
  const dzis = dzien(teraz);
  const pamiecOd = dzien(new Date(teraz.getTime() - PAMIEC_DNI * 86_400_000));
  const wpisy = [];
  const raport = [];

  for (const z of ZRODLA) {
    const s = stan.zrodla[z.id];
    const r = { id: z.id, nazwa: z.nazwa, stan: 'ok', blad: null, od: null, pobrane: 0, nowe: 0, wpisane: 0, odrzucone: 0, odrzuconeTytuly: [] };
    raport.push(r);
    let odczyt;
    try {
      // Bezpiecznik (1.01.2027): data z przyszłości w pamięci → cofamy o DNI_SWIEZOSCI i nadrabiamy; „widziane” chroni przed
      // podwójnymi wpisami. Zapis w raporcie przebiegu (i w logu Actions), żeby było widać, że to się stało.
      if (zPrzyszlosci(s.ostatnio_widziany, teraz)) {
        const cofniete = czasWarszawa(dniWstecz(teraz, DNI_SWIEZOSCI)).slice(0, s.ostatnio_widziany.length);
        console.warn(`${z.id}: data „ostatnio widziany” z przyszłości (${s.ostatnio_widziany}) – cofam do ${cofniete} i nadrabiam`);
        r.cofnieto = { z: s.ostatnio_widziany, do: cofniete };
        s.ostatnio_widziany = cofniete;
      }
      odczyt = await z.czytaj({ pobierz, stan: s, teraz });
    } catch (e) {
      // Nie przesuwamy „ostatnio widziany” ani pamięci – następny przebieg spróbuje od tego samego miejsca.
      const komunikat = e instanceof BladZrodla ? e.message : `nieoczekiwany błąd: ${e?.name ?? 'Error'}`;
      s.bledy_z_rzedu += 1;
      s.ostatni_blad = { czas: teraz.toISOString(), komunikat: `nie mogę odczytać: ${komunikat}` };
      Object.assign(r, { stan: 'blad', blad: s.ostatni_blad.komunikat });
      continue;
    }
    r.od = odczyt.od;
    r.pobrane = odczyt.wpisy.length;
    for (const w of odczyt.wpisy) {
      if (w.klucz in s.widziane) continue; // ta sama zmiana już przerobiona (zapas 1 dnia w zapytaniu)
      s.widziane[w.klucz] = dzis;
      const status = w.swiezy && !(w.id in s.znane) ? 'nowy' : 'zmiana';
      s.znane[w.id] ??= dzis;
      if (w.tylkoZapamietaj) continue;
      r.nowe += 1;
      const { wynik, filtr } = ocen(w.ocena);
      if (wynik === 'nie') {
        r.odrzucone += 1;
        r.odrzuconeTytuly.push(w.tytul);
        continue;
      }
      r.wpisane += 1;
      wpisy.push({ data: w.data, zrodlo: z.id, tytul: w.tytul, link: w.link, status, filtr });
    }
    s.widziane = przytnij(s.widziane, pamiecOd);
    s.znane = przytnij(s.znane, pamiecOd);
    s.ostatnio_widziany = odczyt.ostatnio_widziany || s.ostatnio_widziany;
    s.ostatni_sukces = teraz.toISOString();
    s.bledy_z_rzedu = 0;
    s.ostatni_blad = null;
  }
  stan.ostatni_przebieg = teraz.toISOString();
  return { stan, wpisy, zrodla: raport };
}

// Tekst z zewnątrz w podsumowaniu (markdown GitHuba) – jako zwykły tekst: bez znaczników, linków i obrazków.
export const bezpiecznie = (s) => String(s).replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()<>#+!|~]/g, '\\$&');

export function podsumowanie({ wynik, proba }) {
  const l = [];
  l.push(`## Robot źródeł – ${proba ? 'tryb próba (nic nie zapisuje)' : 'tryb normalny'}`);
  l.push('');
  l.push('| Źródło | Stan | Od kiedy | Pobrane zmiany | Nowe | Do dziennika | Odrzucone |');
  l.push('|---|---|---|---|---|---|---|');
  for (const r of wynik.zrodla) {
    const st = r.stan === 'ok' ? 'ok' : `**${bezpiecznie(r.blad)}**`;
    l.push(`| ${r.nazwa} | ${st} | ${r.od ?? '–'} | ${r.pobrane} | ${r.nowe} | ${r.wpisane} | ${r.odrzucone} |`);
  }
  const bledy = Object.entries(wynik.stan.zrodla).filter(([, s]) => s.bledy_z_rzedu >= BLEDY_DO_ISSUE);
  if (bledy.length) {
    l.push('');
    l.push(`**${BLEDY_DO_ISSUE} lub więcej błędów z rzędu:** ${bledy.map(([id, s]) => `${id} (${s.bledy_z_rzedu})`).join(', ')} – zadanie „Zapisz” otworzy issue (jeśli nie ma otwartego).`);
  }
  l.push('');
  l.push(`### Do dziennika (${wynik.wpisy.length})`);
  if (!wynik.wpisy.length) l.push('', 'Nic nowego.');
  for (const w of wynik.wpisy) l.push(`- ${w.data} · ${w.zrodlo} · **${w.status}** · ${bezpiecznie(w.tytul)} · ${bezpiecznie(w.filtr)} · ${w.link}`);
  if (proba) {
    for (const r of wynik.zrodla.filter((x) => x.odrzucone)) {
      l.push('', `### Odrzucone przez filtr – ${r.nazwa} (${r.odrzucone})`);
      for (const t of r.odrzuconeTytuly) l.push(`- ${bezpiecznie(t)}`);
    }
  }
  return l.join('\n') + '\n';
}

async function main() {
  const { values: a } = parseArgs({
    options: { stan: { type: 'string' }, wyjscie: { type: 'string' }, proba: { type: 'boolean', default: false }, teraz: { type: 'string' } },
  });
  if (!a.stan || !a.wyjscie) throw new Error('użycie: robot.mjs --stan <stan.json> --wyjscie <folder> [--proba] [--teraz ISO]');
  const teraz = a.teraz ? new Date(a.teraz) : new Date();
  if (Number.isNaN(teraz.getTime())) throw new Error('--teraz: niepoprawna data');
  const poprzedni = existsSync(a.stan) ? JSON.parse(readFileSync(a.stan, 'utf-8')) : null;
  const wynik = await przebieg({ stan: poprzedni, teraz, pobierz: utworzPobieranie() });
  mkdirSync(a.wyjscie, { recursive: true });
  const zapisz = (plik, dane) => writeFileSync(join(a.wyjscie, plik), JSON.stringify(dane, null, 1) + '\n');
  zapisz('stan.json', wynik.stan);
  zapisz('wpisy.json', wynik.wpisy);
  zapisz('wynik.json', {
    tryb: a.proba ? 'proba' : 'normalny',
    pierwszy_przebieg: poprzedni === null,
    przebieg: wynik.stan.ostatni_przebieg,
    zrodla: wynik.zrodla.map(({ odrzuconeTytuly, ...r }) => ({ ...r, bledy_z_rzedu: wynik.stan.zrodla[r.id].bledy_z_rzedu })),
  });
  writeFileSync(join(a.wyjscie, 'podsumowanie.md'), podsumowanie({ wynik, proba: a.proba }));
  const zle = wynik.zrodla.filter((r) => r.stan !== 'ok');
  console.log(`Robot źródeł: ${wynik.wpisy.length} wpisów do dziennika; błędy: ${zle.length ? zle.map((r) => `${r.id} – ${r.blad}`).join('; ') : 'brak'}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(`Robot źródeł – przerwany: ${e.message}`);
    process.exit(1);
  });
}
