// Robot RCE (PR 1b, decyzje Ani 9.12.2026) – część bez sieci: które miesiące pobrać ponownie, porównanie starej
// i nowej historii, decyzja „PR albo nie”, tytuł i opis PR. Testy: scripts/rce-historia/testy-robot.mjs.
//
// Zasady:
// - ponownie pobieramy każdy miesiąc, w który wpada przedział „ostatnia doba w pliku minus 14 dób … wczoraj”
//   (także miesiące już pełne), oraz każdy miesiąc z dobami na liście brakujących;
// - porównujemy średnie godzinowe i liczby kwadransów ujemnych – surowych kwadransów nie trzymamy, więc na poziomie
//   kwadransu porównać się nie da (opis PR mówi to wprost);
// - godzinę rozpoznajemy po od_utc doby i numerze godziny w dobie (w dobie 100-kwadransowej godzina „2” jest dwa razy);
// - PR tylko gdy doszły co najmniej 2 nowe pełne doby ALBO są zmiany wstecz (zmieniona godzina, doba pełna → brakująca,
//   brakująca → pełna, doba zniknęła spoza okna); inaczej stan „bez-zmian”.
import { dobaPL, oknoOd, nastepnaDoba, GODZINA_MS } from './licz.mjs';

export const DNI_WSTECZ = 14;
export const MIN_NOWYCH_DOB = 2;
export const PREFIKS_PR = '[Robot OSIRIS] Historia RCE';
export const PREFIKS_PR_TEST = '[Robot OSIRIS][TEST] Historia RCE';
export const MAKS_WIERSZY = 150; // tabela zmienionych godzin w opisie PR (GitHub ma limit długości opisu)
export const ZDANIE_KWADRANSE =
  'Porównujemy średnie godzinowe i liczby kwadransów z ceną ujemną – na poziomie pojedynczego kwadransu porównać się nie da, bo surowych kwadransów nie trzymamy.';

// ── Daty i liczby po polsku ────────────────────────────────────────────────────────────────────────────

/** 2026-12-02 → 02.12.2026 */
export const dataPL = (d) => d.split('-').reverse().join('.');

/** Liczba z przecinkiem dziesiętnym (2 miejsca): 412.3 → „412,30”. */
export const liczbaPL = (n, miejsc = 2) => (n < 0 ? '-' : '') + Math.abs(n).toFixed(miejsc).replace('.', ',');

/** Liczba całkowita ze spacjami co 3 cyfry: 142487 → „142 487”. */
export const tysiace = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** 1 doba, 2–4 doby, 5+ dób (12–14 – dób). */
export function dob(n) {
  if (n === 1) return 'doba';
  const j = n % 10, d = n % 100;
  return j >= 2 && j <= 4 && !(d >= 12 && d <= 14) ? 'doby' : 'dób';
}

/** Chwila → „09.12.2026, 07:41” (czas polski). */
export function czasPL(chwila) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(chwila).map((x) => [x.type, x.value]),
  );
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
}

const minusDob = (doba, n) => {
  const [r, m, d] = doba.split('-').map(Number);
  return new Date(Date.UTC(r, m - 1, d - n)).toISOString().slice(0, 10);
};
const miesiacPo = (m) => {
  const [r, mm] = m.split('-').map(Number);
  return new Date(Date.UTC(r, mm, 1)).toISOString().slice(0, 7);
};

/** Ostatnia doba w pliku (pełna albo brakująca) albo null. */
export function ostatniaDoba(historia) {
  return [...Object.keys(historia?.doby ?? {}), ...(historia?.brakujace ?? []).map((b) => b.doba)].sort().at(-1) ?? null;
}

// ── Wybór miesięcy ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Które miesiące pobrać. Zwraca { od, do, ponownie, ostatnia } dla przebieg() z pobierz.mjs.
 * Pustej historii robot nie buduje od zera (ok. 400 zapytań) – to błąd.
 */
export function miesiaceDoPobrania(historia, teraz = new Date()) {
  const ostatnia = ostatniaDoba(historia);
  if (!ostatnia) throw new Error('plik historii jest pusty albo bez dób – robot nie buduje historii od zera (uruchom ręcznie pobierz.mjs)');
  const dzis = dobaPL(teraz.getTime());
  const wczoraj = dobaPL(teraz.getTime() - 86_400_000);
  const odOkna = oknoOd(dzis);
  const doM = wczoraj.slice(0, 7);
  const odWstecz = [minusDob(ostatnia, DNI_WSTECZ).slice(0, 7), odOkna].sort().at(-1);
  const ponownie = new Set();
  for (let m = odWstecz; m <= doM; m = miesiacPo(m)) ponownie.add(m);
  for (const b of historia.brakujace ?? []) {
    const m = b.doba.slice(0, 7);
    if (m >= odOkna && m <= doM) ponownie.add(m);
  }
  const lista = [...ponownie].sort();
  return { od: lista[0] ?? doM, do: doM, ponownie: lista, ostatnia };
}

// ── Porównanie ─────────────────────────────────────────────────────────────────────────────────────────

/** Opis godziny i-tej doby: numer godziny, „pierwsza”/„druga” przy powtórzonej godzinie, początek w UTC. */
export function godzinaDoby(dane, i) {
  const g = dane.godz[i];
  const powtorzona = dane.godz.filter((x) => x === g).length > 1;
  const ktora = powtorzona ? (dane.godz.indexOf(g) === i ? 'pierwsza' : 'druga') : null;
  const od_utc = new Date(Date.parse(dane.od_utc) + i * GODZINA_MS).toISOString().replace('.000Z', 'Z');
  return { godz: g, ktora, od_utc };
}

export const etykietaGodziny = ({ godz, ktora }) => `${String(godz).padStart(2, '0')}:00${ktora ? ` (${ktora})` : ''}`;

/** Różnice godzin jednej doby (ta sama doba w obu historiach). */
function roznicaDoby(a, b) {
  if (a.od_utc !== b.od_utc || a.godz.length !== b.godz.length || a.godz.some((g, i) => g !== b.godz[i])) {
    return { budowa: true, godziny: [] };
  }
  const godziny = [];
  for (let i = 0; i < b.godz.length; i++) {
    if (a.srednia[i] !== b.srednia[i] || a.ujemne[i] !== b.ujemne[i]) {
      godziny.push({ ...godzinaDoby(b, i), srednia: [a.srednia[i], b.srednia[i]], ujemne: [a.ujemne[i], b.ujemne[i]] });
    }
  }
  return { budowa: false, godziny };
}

/**
 * Porównanie starej i nowej historii. odOkna – pierwszy miesiąc nowego okna (doby sprzed niego „ubyły”).
 * Zwraca listy: doszly, ubyly, zmienione, pelneNaBrakujace, uzupelnione, zniknely, brakujace (+ liczba zmianWstecz).
 */
export function porownaj(stara, nowa, { odOkna }) {
  const sd = stara.doby, nd = nowa.doby;
  const sb = new Map(stara.brakujace.map((b) => [b.doba, b.powod]));
  const nb = new Map(nowa.brakujace.map((b) => [b.doba, b.powod]));
  const wStarej = (d) => d in sd || sb.has(d);
  const wNowej = (d) => d in nd || nb.has(d);

  const doszly = Object.keys(nd).filter((d) => !wStarej(d));
  const zmienione = [];
  for (const d of Object.keys(nd)) {
    if (!(d in sd)) continue;
    const r = roznicaDoby(sd[d], nd[d]);
    if (r.budowa || r.godziny.length) zmienione.push({ doba: d, ...r });
  }
  const pelneNaBrakujace = Object.keys(sd).filter((d) => nb.has(d)).map((d) => ({ doba: d, powod: nb.get(d) }));
  const uzupelnione = [...sb.keys()].filter((d) => d in nd);
  const stare = [...Object.keys(sd), ...sb.keys()].filter((d) => !wNowej(d)).sort();
  const ubyly = stare.filter((d) => d.slice(0, 7) < odOkna);
  const zniknely = stare.filter((d) => d.slice(0, 7) >= odOkna);
  const brakujace = nowa.brakujace.map((b) => ({
    doba: b.doba, powod: b.powod,
    status: statusBraku(b, sd, sb),
  }));
  const zmianWstecz = zmienione.length + pelneNaBrakujace.length + uzupelnione.length + zniknely.length;
  return { doszly, ubyly, zmienione, pelneNaBrakujace, uzupelnione, zniknely, brakujace, zmianWstecz };
}

function statusBraku(b, sd, sb) {
  if (b.doba in sd) return 'była pełna';
  if (!sb.has(b.doba)) return 'nowa';
  return sb.get(b.doba) === b.powod ? 'już była' : `już była (wcześniej: ${sb.get(b.doba)})`;
}

/** „zmiany” (PR) albo „bez-zmian” (bez PR). */
export const decyzja = (r) => (r.zmianWstecz > 0 || r.doszly.length >= MIN_NOWYCH_DOB ? 'zmiany' : 'bez-zmian');

/** Dlaczego bez PR – jedno zdanie do podsumowania przebiegu. */
export function powodBezPR(r) {
  return `Bez PR: ${r.doszly.length === 0 ? 'nie doszła żadna nowa doba' : `doszła ${r.doszly.length} nowa doba`} i brak zmian wstecz ` +
    `(PR dopiero przy co najmniej ${MIN_NOWYCH_DOB} nowych dobach albo przy zmianach wstecz).`;
}

// ── Tytuł i opis PR ────────────────────────────────────────────────────────────────────────────────────

export function tytulPR({ ostatnia, zmianWstecz, test = false }) {
  const t = `${test ? PREFIKS_PR_TEST : PREFIKS_PR} – doby do ${dataPL(ostatnia)}`;
  return zmianWstecz > 0 ? `${t} · zmiany wstecz: ${zmianWstecz} ${dob(zmianWstecz)}` : t;
}

/** Kolejne doby jako zakresy: „01.12.2026 – 07.12.2026 (7 dób)”, pojedyncze – sama data. */
export function zakresyDob(doby) {
  const lista = [...doby].sort();
  const wynik = [];
  for (let i = 0; i < lista.length;) {
    let j = i;
    while (j + 1 < lista.length && nastepnaDoba(lista[j]) === lista[j + 1]) j++;
    const n = j - i + 1;
    wynik.push(n === 1 ? dataPL(lista[i]) : `${dataPL(lista[i])} – ${dataPL(lista[j])} (${n} ${dob(n)})`);
    i = j + 1;
  }
  return wynik.join('; ');
}

function okres(h) {
  const wszystkie = [...Object.keys(h.doby), ...h.brakujace.map((b) => b.doba)].sort();
  const pelne = Object.keys(h.doby).length;
  if (!wszystkie.length) return 'pusto';
  return `${dataPL(wszystkie[0])} – ${dataPL(wszystkie.at(-1))} (pełnych dób: ${pelne}, brakujących: ${h.brakujace.length})`;
}

/** Kilka średnich do porównania z raporty.pse.pl: ostatnia doba 12:00, pierwsza nowa doba 19:00, pierwsza zmiana. */
function doSprawdzenia(nowa, r) {
  const punkty = [];
  const dodaj = (doba, godz) => {
    const dane = nowa.doby[doba];
    const i = dane?.godz.indexOf(godz) ?? -1;
    if (i < 0 || punkty.some((p) => p.doba === doba && p.i === i)) return;
    punkty.push({ doba, i, tekst: `${dataPL(doba)}, ${etykietaGodziny(godzinaDoby(dane, i))}: ${liczbaPL(dane.srednia[i])} zł/MWh` });
  };
  const pelne = Object.keys(nowa.doby);
  if (pelne.length) dodaj(pelne.at(-1), 12);
  if (r.doszly.length) dodaj(r.doszly[0], 19);
  const z = r.zmienione.find((x) => x.godziny.length);
  if (z) dodaj(z.doba, z.godziny[0].godz);
  return punkty.map((p) => p.tekst);
}

/**
 * Opis PR (Markdown). Ten sam tekst idzie do podsumowania przebiegu (także przy „bez-zmian” i w trybie próba).
 * rozmiar: { przed, po, gzipPrzed, gzipPo } w bajtach; ponownie – miesiące pobrane ponownie.
 */
export function opisPR({ roznice: r, stara, nowa, czasPobrania, rozmiar, zapytan, ponownie }) {
  const L = [];
  L.push('## Historia cen RCE – tygodniowe odświeżenie (Robot OSIRIS)', '');
  L.push(`- **Pobrano z API PSE:** ${czasPL(czasPobrania)} (czas polski) · zapytań do API: ${zapytan}`);
  L.push(`- **Pobrane ponownie miesiące:** ${ponownie.join(', ') || 'brak'}`);
  L.push(`- **Okno przed:** ${okres(stara)}`);
  L.push(`- **Okno po:** ${okres(nowa)}`);
  L.push(`- **Rozmiar pliku:** ${tysiace(rozmiar.przed)} B → ${tysiace(rozmiar.po)} B (po gzip: ${tysiace(rozmiar.gzipPrzed)} B → ${tysiace(rozmiar.gzipPo)} B)`);
  L.push('');
  L.push('| | Liczba dób |', '|---|---|');
  L.push(`| Doszły | ${r.doszly.length} |`);
  L.push(`| Ubyły (miesiąc wypadł z okna) | ${r.ubyly.length} |`);
  L.push(`| Zmienione wstecz | ${r.zmienione.length} |`);
  L.push(`| Pełne → brakujące | ${r.pelneNaBrakujace.length} |`);
  L.push(`| Uzupełnione (brakujące → pełne) | ${r.uzupelnione.length} |`);
  if (r.zniknely.length) L.push(`| Zniknęły z pliku (w oknie!) | ${r.zniknely.length} |`);
  L.push(`| Brakujące w pliku po odświeżeniu | ${r.brakujace.length} (nowe: ${r.brakujace.filter((b) => b.status === 'nowa').length}) |`);
  L.push('', ZDANIE_KWADRANSE, '');

  L.push('### Doszły', r.doszly.length ? zakresyDob(r.doszly) : 'brak', '');
  L.push('### Ubyły (miesiąc wypadł z okna 13 pełnych miesięcy + bieżący)', r.ubyly.length ? zakresyDob(r.ubyly) : 'brak', '');

  L.push('### Zmienione wstecz');
  if (!r.zmienione.length) L.push('brak');
  else {
    const budowa = r.zmienione.filter((z) => z.budowa);
    if (budowa.length) L.push(`Zmieniła się budowa doby (godziny albo początek doby): ${budowa.map((z) => dataPL(z.doba)).join(', ')}`, '');
    const wiersze = r.zmienione.flatMap((z) => z.godziny.map((g) => ({ doba: z.doba, ...g })));
    if (wiersze.length) {
      L.push('| Doba | Godzina | Średnia przed (zł/MWh) | Średnia po (zł/MWh) | Kwadranse ujemne przed | Kwadranse ujemne po |', '|---|---|---|---|---|---|');
      for (const w of wiersze.slice(0, MAKS_WIERSZY)) {
        L.push(`| ${dataPL(w.doba)} | ${etykietaGodziny(w)} | ${liczbaPL(w.srednia[0])} | ${liczbaPL(w.srednia[1])} | ${w.ujemne[0]} | ${w.ujemne[1]} |`);
      }
      if (wiersze.length > MAKS_WIERSZY) L.push('', `… i ${wiersze.length - MAKS_WIERSZY} więcej zmienionych godzin (pełny plik w zakładce Files changed).`);
    }
  }
  L.push('');
  L.push('### Pełne → brakujące', r.pelneNaBrakujace.length ? r.pelneNaBrakujace.map((b) => `- ${dataPL(b.doba)} – ${b.powod}`).join('\n') : 'brak', '');
  L.push('### Uzupełnione (były brakujące, teraz pełne)', r.uzupelnione.length ? zakresyDob(r.uzupelnione) : 'brak', '');
  if (r.zniknely.length) L.push('### Zniknęły z pliku, choć są w oknie – sprawdzić!', zakresyDob(r.zniknely), '');
  L.push('### Brakujące (z powodem)', r.brakujace.length ? r.brakujace.map((b) => `- ${dataPL(b.doba)} – ${b.powod} (${b.status})`).join('\n') : 'brak', '');

  L.push('### Przed scaleniem (Ania)');
  L.push('1. **Files changed** – przejrzeć zmiany (zmienia się tylko `public/data/rce-historia.json`).');
  L.push('2. **„Approve workflows to run”** (na dole PR) i poczekać na zielony **„Sprawdzian strony”**.');
  const punkty = doSprawdzenia(nowa, r);
  L.push(`3. Porównać kilka średnich z [raporty.pse.pl](https://raporty.pse.pl) (raport RCE – średnia z 4 kwadransów danej godziny)${punkty.length ? ', np.:' : '.'}`);
  for (const p of punkty) L.push(`   - ${p}`);
  L.push('4. Scala tylko Ania. Robot nigdy nie scala.');
  return L.join('\n') + '\n';
}
