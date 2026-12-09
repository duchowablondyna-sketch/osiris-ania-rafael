// Historia cen RCE (E2, PR 1a, decyzje Ani 3.12.2026) – pobieranie z API PSE miesiąc po miesiącu.
// Uruchamiany ręcznie na komputerze (nie przy budowaniu strony). Tygodniowe odświeżanie – robot (PR 1b, decyzje Ani
// 9.12.2026): scripts/rce-historia/robot.mjs i .github/workflows/robot-rce.yml – korzysta z funkcji przebieg niżej.
//
//   node scripts/rce-historia/pobierz.mjs --od RRRR-MM --do RRRR-MM [--plik public/data/rce-historia.json]
//
// Po każdym miesiącu zapisuje plik – można przerwać (Ctrl+C) i uruchomić ponownie: miesiące już pełne
// (każda doba policzona, żadnej brakującej) są pomijane; bieżący miesiąc jest pobierany zawsze (dochodzą doby).
// Doby do wczoraj (czas polski). Miesiące spoza okna (13 pełnych miesięcy + bieżący) są pomijane.
// Grzecznie wobec API: jedno połączenie naraz, przerwa ≥ 2 s przed każdym zapytaniem, limit czasu, nasz
// User-Agent, tylko https://api.raporty.pse.pl/api/rce-pln (także w nextLink), limit stron na miesiąc.
// Przy błędzie (HTTP, zły JSON, obcy nextLink, za dużo stron) przerywa – zapisane miesiące zostają.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { API_RCE, dobaPL, liczMiesiac, wstawMiesiac, miesiacPelny, oknoOd, pustaHistoria, dobyMiesiaca } from './licz.mjs';

export const USER_AGENT = 'SOURCE-robot/0.1 (+https://energysourcemap.com)';
export const PRZERWA_MS = 2000;
export const LIMIT_CZASU_MS = 30_000;
export const MAKS_STRON = 40; // miesiąc to ok. 30 stron po 100 rekordów
export const MAKS_BAJTOW = 5 * 1024 * 1024;
const DOZWOLONY = new URL(API_RCE);

export class BladApi extends Error {}

function sprawdzAdres(adres) {
  let u;
  try {
    u = new URL(adres);
  } catch {
    throw new BladApi(`zły adres: ${String(adres).slice(0, 80)}`);
  }
  if (u.protocol !== 'https:' || u.host !== DOZWOLONY.host || u.pathname !== DOZWOLONY.pathname) {
    throw new BladApi(`adres spoza https://${DOZWOLONY.host}${DOZWOLONY.pathname}: ${u.protocol}//${u.host}${u.pathname}`);
  }
  return u;
}

/** Pobieranie z przerwą przed każdym zapytaniem. fetch i przerwaMs podmieniane w testach. */
export function utworzPobieranie({ fetch = globalThis.fetch, przerwaMs = PRZERWA_MS, licznik = { zapytan: 0 } } = {}) {
  const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));
  return async function pobierz(adres) {
    const url = sprawdzAdres(adres);
    if (przerwaMs > 0) await czekaj(przerwaMs);
    licznik.zapytan += 1;
    let odp;
    try {
      odp = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(LIMIT_CZASU_MS),
      });
    } catch (e) {
      throw new BladApi(`błąd połączenia (${e?.name ?? 'Error'})`);
    }
    if (!odp.ok) throw new BladApi(`HTTP ${odp.status}`);
    const tekst = await odp.text();
    if (tekst.length > MAKS_BAJTOW) throw new BladApi('odpowiedź większa niż 5 MB');
    let json;
    try {
      json = JSON.parse(tekst);
    } catch {
      throw new BladApi('niepoprawny JSON');
    }
    if (!Array.isArray(json?.value)) throw new BladApi('odpowiedź bez listy value');
    return json;
  };
}

/** Adres pierwszej strony miesiąca: business_date od 1. dnia do ostatniego (albo do doDoby). */
export function adresMiesiaca(miesiac, doDoby) {
  const doby = dobyMiesiaca(miesiac, doDoby);
  const filtr = `business_date ge '${doby[0]}' and business_date le '${doby.at(-1)}'`;
  return `${API_RCE}?$filter=${encodeURIComponent(filtr)}`;
}

/** Wszystkie rekordy miesiąca (kolejne strony przez nextLink). */
export async function pobierzMiesiac({ pobierz, miesiac, doDoby }) {
  const rekordy = [];
  let adres = adresMiesiaca(miesiac, doDoby);
  for (let strona = 1; adres; strona++) {
    if (strona > MAKS_STRON) throw new BladApi(`więcej niż ${MAKS_STRON} stron dla ${miesiac}`);
    const json = await pobierz(adres);
    rekordy.push(...json.value);
    adres = json.nextLink ?? null;
  }
  return rekordy;
}

const miesiacPo = (m) => {
  const [r, mm] = m.split('-').map(Number);
  return new Date(Date.UTC(r, mm, 1)).toISOString().slice(0, 7);
};

/**
 * Cały przebieg: miesiące od..do, zapis po każdym. zapisz(historia) – zapis pliku (w testach: do pamięci).
 * ponownie – miesiące pobierane jeszcze raz, nawet gdy w historii są już pełne (robot: kilka dób wstecz).
 * Zwraca podsumowanie { pelnych, brakujacych, pominiete, zapytan, ms }.
 */
export async function przebieg({ od, do: doMiesiaca, historia, pobierz, licznik, zapisz, teraz = new Date(), log = () => {}, ponownie = [] }) {
  const t0 = Date.now();
  const dzis = dobaPL(teraz.getTime());
  const wczoraj = dobaPL(teraz.getTime() - 86_400_000);
  const biezacy = dzis.slice(0, 7);
  const odOkna = oknoOd(dzis);
  const pominiete = [];
  let h = historia ?? pustaHistoria();
  for (let m = od; m <= doMiesiaca; m = miesiacPo(m)) {
    if (m < odOkna) { pominiete.push(`${m} (przed oknem, od ${odOkna})`); continue; }
    if (`${m}-01` > wczoraj) { pominiete.push(`${m} (jeszcze bez pełnych dób)`); continue; }
    if (m < biezacy && !ponownie.includes(m) && miesiacPelny(h, m, null)) { pominiete.push(`${m} (już pełny)`); continue; }
    const doDoby = m === biezacy || m === wczoraj.slice(0, 7) ? wczoraj : null;
    const przed = licznik.zapytan;
    const rekordy = await pobierzMiesiac({ pobierz, miesiac: m, doDoby });
    const wynik = liczMiesiac(m, rekordy, doDoby);
    h = wstawMiesiac(h, m, wynik, { czasPobrania: new Date().toISOString(), dzis });
    zapisz(h);
    log(`${m}: ${Object.keys(wynik.doby).length} dób pełnych, ${wynik.brakujace.length} brakujących, ${licznik.zapytan - przed} zapytań`);
  }
  const zakres = (d) => d.slice(0, 7) >= od && d.slice(0, 7) <= doMiesiaca;
  return {
    pelnych: Object.keys(h.doby).filter(zakres).length,
    brakujacych: h.brakujace.filter((b) => zakres(b.doba)),
    pominiete,
    zapytan: licznik.zapytan,
    ms: Date.now() - t0,
    historia: h,
  };
}

// Zapis przez plik tymczasowy – przerwanie w trakcie zapisu nie zostawi uszkodzonego pliku.
export function zapiszPlik(plik, historia) {
  const tmp = `${plik}.tmp`;
  writeFileSync(tmp, JSON.stringify(historia) + '\n');
  renameSync(tmp, plik);
}

async function main() {
  const { values: a } = parseArgs({
    options: { od: { type: 'string' }, do: { type: 'string' }, plik: { type: 'string', default: 'public/data/rce-historia.json' } },
  });
  const MIESIAC = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!MIESIAC.test(a.od ?? '') || !MIESIAC.test(a.do ?? '') || a.od > a.do) {
    throw new Error('użycie: node scripts/rce-historia/pobierz.mjs --od RRRR-MM --do RRRR-MM [--plik …]');
  }
  const historia = existsSync(a.plik) ? JSON.parse(readFileSync(a.plik, 'utf-8')) : null;
  const licznik = { zapytan: 0 };
  const w = await przebieg({
    od: a.od, do: a.do, historia, licznik,
    pobierz: utworzPobieranie({ licznik }),
    zapisz: (h) => zapiszPlik(a.plik, h),
    log: (t) => console.log(t),
  });
  const min = Math.floor(w.ms / 60_000), s = Math.round((w.ms % 60_000) / 1000);
  console.log('\nPodsumowanie');
  console.log(`- dób pełnych (${a.od} … ${a.do}): ${w.pelnych}`);
  console.log(`- dób brakujących: ${w.brakujacych.length}${w.brakujacych.length ? ' – ' + w.brakujacych.map((b) => `${b.doba} (${b.powod})`).join('; ') : ''}`);
  if (w.pominiete.length) console.log(`- pominięte miesiące: ${w.pominiete.join(', ')}`);
  console.log(`- zapytań do API: ${w.zapytan}`);
  console.log(`- czas: ${min} min ${s} s`);
  console.log(`- plik: ${a.plik} (${Object.keys(w.historia.doby).length} dób w pliku, ${w.historia.brakujace.length} brakujących)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(`Historia RCE – przerwana: ${e.message}`);
    console.error('Miesiące zapisane przed błędem zostają w pliku – uruchom ponownie to samo polecenie, żeby dokończyć.');
    process.exit(1);
  });
}
