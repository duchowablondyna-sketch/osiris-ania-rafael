// Sprawdzian PR, poziom 2: zbudowana strona (dist/) w Chrome bez okna.
// Na 6 stronach (PL i EN) nie może być błędów naszego JavaScriptu; na mapie musi się pojawić sama mapa i przyciski okien.
// Działa bez internetu: przeglądarka dostaje tylko nasz serwer (vite preview na 127.0.0.1) – NASA, PSE i wszystko
// inne jest odcinane od razu. Pliki z danymi PSE (powstają przy budowaniu na Cloudflare) dostają „brak” (404),
// także lokalnie, gdzie zostały po wcześniejszym budowaniu – test sprawdza, że strona przeżywa awarię PSE (wariant (a),
// decyzja Ani 25.11.2026).
// Czerwono: nieprzechwycony błąd JS albo odrzucona obietnica, każdy console.error z naszego kodu (np. „Brak tekstu …”).
// Nie czerwono: nieudane wczytanie zasobu (odcięty kafelek, brakujący JSON).
// Uruchamianie: najpierw vite build, potem node scripts/testy-przegladarka.mjs (albo całość: npm run sprawdz).
// Przeglądarka: Google Chrome zainstalowany w systemie (na GitHubie jest na ubuntu-24.04) – playwright-core nic nie pobiera.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { zbudujKarte } from './karta/licz.mjs';
import { PROG_STARYCH_H } from '../src/karta-teksty.js';
import { najblizszyTermin, pierwszeZdanie, dzisWarszawa } from '../src/kalendarz-licz.js';
import { formatTerminu, iloscTerminu } from '../src/kalendarz-format.js';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const KATALOG = resolve(import.meta.dirname, '..');
const PORT = 4173;
const BAZA = `http://127.0.0.1:${PORT}`;
const STRONY = ['/', '/mapa/', '/en/', '/en/map/', '/o-nas/', '/en/about/', '/polityka-prywatnosci/', '/en/privacy/'];
const MAPY = new Set(['/mapa/', '/en/map/']);
// Mapa: płótno MapLibre i 4 pytania menu (D6.1; na telefonie – przyciski przy lewej krawędzi).
const PYTANIA = ['skad', 'cena', 'siec', 'zmiany'];
const NA_MAPIE = ['canvas.maplibregl-canvas', ...PYTANIA.map((p) => `.menu-pytan [data-pytanie="${p}"]`)];
// Otwiera panel pytania (D6.1) – zamiast dawnego „Karta Polski” + zakładka.
const otworzPytanie = (strona, pytanie) => strona.locator(`.menu-pytan [data-pytanie="${pytanie}"]`).click();
// Prawa autorskie (25.11.2026) muszą być widoczne: „O nas” – na dole; inne strony – w wierszu stopki (komputer)
// albo na górze rozwiniętej sekcji „Źródła i licencje” (telefon).
// Polityka prywatności ma ten sam układ co „O nas” (prawa autorskie na dole, klasa .o-nas__prawa).
const O_NAS = new Set(['/o-nas/', '/en/about/', '/polityka-prywatnosci/', '/en/privacy/']);
const prawaAutorskie = (widok, sciezka) =>
  O_NAS.has(sciezka) ? '.o-nas__prawa' : widok.nazwa === 'telefon' ? '.stopka__prawa--zrodla' : '.stopka__prawa--wiersz';
const BEZ_PSE = new Set(
  ['wiatr', 'rce', 'doba', 'karta', 'podsumowanie', 'moce-pse-sprawdzono'].map((n) => `/data/${n}.json`),
);
const WIDOKI = [
  { nazwa: 'komputer', viewport: { width: 1280, height: 800 } },
  { nazwa: 'telefon', viewport: { width: 390, height: 844 } },
];

if (!existsSync(join(KATALOG, 'dist', 'index.html'))) {
  console.error('Brak dist/ – najpierw zbuduj stronę: npx vite build');
  process.exit(1);
}

// Port zajęty (np. stary podgląd z innej sesji – 25.11.2026 na 4174 wisiał serwer z 23.11 z próbną wersją strony):
// nasz serwer by nie wystartował, a test sprawdziłby cudzą stronę. Dlatego najpierw: czy ktoś już słucha na porcie.
function portZajety() {
  return new Promise((gotowe) => {
    const gniazdo = connect({ host: '127.0.0.1', port: PORT });
    gniazdo.setTimeout(1000);
    gniazdo.once('connect', () => (gniazdo.destroy(), gotowe(true)));
    gniazdo.once('timeout', () => (gniazdo.destroy(), gotowe(true)));
    gniazdo.once('error', () => gotowe(false));
  });
}

async function uruchomSerwer() {
  if (await portZajety()) {
    throw new Error(
      `port ${PORT} jest zajęty przez inny program – test nie sprawdzi cudzej strony.\n` +
        `  Sprawdź, co to jest: lsof -nP -iTCP:${PORT} -sTCP:LISTEN (i zatrzymaj, jeśli to stary podgląd).`,
    );
  }
  const vite = join(KATALOG, 'node_modules', 'vite', 'bin', 'vite.js');
  const serwer = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: KATALOG,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 100; i++) {
    if (serwer.exitCode !== null) throw new Error(`vite preview zakończył się (kod ${serwer.exitCode})`);
    let odp;
    try {
      odp = await fetch(BAZA + '/');
    } catch {
      // serwer jeszcze nie słucha
    }
    if (odp?.ok) {
      // Drugi bezpiecznik: serwer musi podawać dokładnie naszą zbudowaną stronę tytułową.
      if ((await odp.text()) === readFileSync(join(KATALOG, 'dist', 'index.html'), 'utf-8')) return serwer;
      serwer.kill();
      throw new Error(`${BAZA}/ podaje inną stronę niż dist/index.html – to nie jest nasz podgląd.`);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  serwer.kill();
  throw new Error('vite preview nie odpowiada po 15 s');
}

// E1 „Planuję inwestycję” (26.11.2026): pytanie „Gdzie się podłączyć?”, pole „Ile MW potrzebujesz?” filtruje listę stacji.
// Dane mocy i planu są w repo (public/data), więc działa także „bez PSE”. Sprawdza po kodach stacji – niezależnie od języka.
// Wyszukiwarka „Gdzie” (E1, F2.1, F2.2, narzędzia 27.11.2026) – od D6.2c (decyzje Ani 11.12.2026, wariant A) pola
// i podsumowanie na operatorów stoją w panelu, a listy PSE, PGE i Energi w dużej karcie „siec”. Oczekiwania liczbowe
// bez zmian; listy i zdania „brak” sprawdzamy w otwartej karcie. Do tego: pozycja podsumowania otwiera kartę od razu
// przy sekcji swojego operatora, linijka filtra pod nagłówkiem karty (bez filtra ukryta), po zamknięciu fokus wraca
// na tę samą pozycję, „zobacz listę operatorów” → karta przy liście OSD z fokusem na pierwszym linku, okienka „?”
// przy stacji PSE, liczbie grup PGE i grupie Energi działają w karcie (pierwsze Esc – okienko, drugie – karta),
// na telefonie pola dotyku min. 44 px, przy 150 i 400% (grupy rozwinięte) nic nie przewija się w bok.
// Daty „stan na” w linijce „Wolna moc dla odbiorców” – z tych samych plików i pól co sekcje operatorów; format jak na
// stronie (PL 30.11.2026, EN 30 Nov 2026 – en-GB), liczony tu niezależnie od kodu strony.
const MOCE = JSON.parse(readFileSync(join(KATALOG, 'public/data/moce-pse.json'), 'utf-8'));
const OSD_PGE = JSON.parse(readFileSync(join(KATALOG, 'public/data/osd-pge.json'), 'utf-8'));
const OSD_ENERGA = JSON.parse(readFileSync(join(KATALOG, 'public/data/osd-energa.json'), 'utf-8'));
// „Dane pobierane raz” (D6.2c): 7 plików wolnej mocy – PSE (5) i operatorów (2) – pobiera strona przy starcie, po razie;
// otwieranie karty „siec” nie pobiera ich ponownie. Licznik zapytań zakłada sprawdzStrone przed wczytaniem strony.
const PLIKI_GDZIE = ['moce-pse', 'rozdzielnie-pse', 'plan-rozwoju-pse', 'pse-szukanie', 'moce-pse-sprawdzono', 'osd-pge', 'osd-energa'].map((n) => `/data/${n}.json`);
const policzPlikiGdzie = (zapytania) => PLIKI_GDZIE.map((p) => `${p.slice(6)} ${zapytania.filter((z) => z === p).length}×`).filter((x) => !x.endsWith(' 1×'));
const formatDobyTestu = (d, poAngielsku) =>
  poAngielsku
    ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
    : d.split('-').reverse().join('.');
async function sprawdzWyszukiwarke(strona, widok, zapytaniaDanych) {
  const bledy = [];
  const slownik = new URL(strona.url()).pathname.startsWith('/en/') ? en : pl;
  const telefon = widok.nazwa === 'telefon';
  const widoczne = () =>
    strona.evaluate(() => [...document.querySelectorAll('#moce-lista-1 li, #moce-lista-2 li')].filter((l) => !l.hidden).map((l) => l.dataset.kod));
  const grupy = (id) => strona.evaluate((id) => [...document.querySelectorAll(`#${id}-lista li`)].filter((l) => !l.hidden).map((l) => l.dataset.nr).join(','), id);
  const pozycja = (op) => strona.locator(`#gdzie-podsumowanie li[data-operator="${op}"]`).textContent();
  const przyciskow = (op) => strona.locator(`#gdzie-podsumowanie li[data-operator="${op}"] button`).count();
  const karta = strona.locator('#karta-duza');
  const otwarta = () => karta.isVisible();
  const filtr = () => strona.evaluate(() => { const f = document.getElementById('karta-siec-filtr'); return f.getClientRects().length ? f.textContent.trim() : null; });
  // Pozycja podsumowania → karta przy sekcji operatora (u góry treści karty). PSE – jak przed D6.2c: pierwsza widoczna
  // lista stacji (ta z wynikami), PGE i Energa – sekcja operatora.
  const CEL = { pse: null, pge: 'osd-pge', energa: 'osd-energa' };
  const otworzZPozycji = async (op) => {
    await strona.locator(`#gdzie-podsumowanie li[data-operator="${op}"] button`).click();
    await karta.waitFor({ state: 'visible', timeout: 5_000 });
    const { g, id } = await strona.evaluate((id) => {
      const cel = id ?? (document.getElementById('moce-lista-1-tytul').hidden ? 'moce-lista-2-tytul' : 'moce-lista-1-tytul');
      const t = document.getElementById('karta-duza-tresc').getBoundingClientRect();
      const r = document.getElementById(cel).getBoundingClientRect();
      return { g: Math.round(r.top - t.top), id: cel };
    }, CEL[op]);
    if (g < -2 || g > 40) bledy.push(`karta z pozycji „${op}”: ${id} nie u góry (${g} px od góry treści)`);
    const tytul = (await strona.locator('#karta-duza-tytul').textContent()).trim();
    if (tytul !== slownik['karta_duza.tytul.siec']) bledy.push(`karta „siec”: tytuł „${tytul}”`);
  };
  // Zamknięcie Esc – fokus wraca na tę samą pozycję podsumowania.
  const zamknijIWroc = async (op) => {
    await strona.keyboard.press('Escape');
    if (await otwarta()) bledy.push(`Esc nie zamyka karty (pozycja „${op}”)`);
    const f = await strona.evaluate(() => {
      const e = document.activeElement;
      return { op: e?.closest('#gdzie-podsumowanie li')?.dataset.operator ?? null, id: e?.id || (e?.dataset?.karta ? `[data-karta=${e.dataset.karta}]` : e?.tagName) };
    });
    if (f.op !== op) bledy.push(`po zamknięciu karty fokus na „${f.op ?? f.id}” (ma wrócić na pozycję „${op}”)`);
  };

  await otworzPytanie(strona, 'siec');
  const pole = strona.locator('#szukaj-mw-pole');
  await pole.waitFor({ state: 'attached', timeout: 15_000 });
  await strona.locator('#szukaj-mw').waitFor({ state: 'visible', timeout: 15_000 });
  await strona.waitForFunction(() => document.querySelectorAll('#osd-pge-lista li').length > 0 && document.querySelectorAll('#osd-energa-lista li').length > 0, null, { timeout: 15_000 });
  // Dane pobrane raz – przed pierwszym otwarciem karty: każdy z 7 plików dokładnie raz (razem 7).
  const przedKarta = policzPlikiGdzie(zapytaniaDanych);
  if (przedKarta.length || zapytaniaDanych.length !== 7) bledy.push(`dane „Gdzie” przed otwarciem karty: ${zapytaniaDanych.length} zapytań (ma być 7, każdy plik raz)${przedKarta.length ? ` – ${przedKarta.join(', ')}` : ''}`);

  // Panel: list nie ma (są w karcie); linijka „Wolna moc dla odbiorców” z „stan na” trzech operatorów z plików danych.
  const panel = await strona.evaluate(() => ({
    list: document.querySelectorAll('#panel .panel-moce__lista, #panel .osd-pge__lista').length,
    linijek: document.querySelectorAll('#panel-siec [data-karta="siec"]').length,
    skrot: document.getElementById('siec-skrot').textContent,
    linijkaWys: document.querySelector('#panel-siec [data-karta="siec"]').getBoundingClientRect().height,
  }));
  if (panel.list) bledy.push(`panel „Gdzie”: ${panel.list} list stacji w panelu (mają być tylko w karcie)`);
  if (panel.linijek !== 1) bledy.push(`panel „Gdzie”: linijek „Wolna moc dla odbiorców”: ${panel.linijek}`);
  const daty = [MOCE.stan_na, OSD_PGE.zrodlo.stan_na, OSD_ENERGA.zrodlo.stan_na].map((d) => formatDobyTestu(d, slownik === en));
  if (!daty.every((d) => panel.skrot.includes(d))) bledy.push(`linijka „stan na”: „${panel.skrot}” (mają być daty ${daty.join(', ')} z plików danych)`);
  // S1: stopka (moce PSE, PGE, Energa) ma te same daty „stan na” co linijka w panelu – obie z tych samych pól plików danych.
  const zLinijki = panel.skrot.replace(/\s+/g, ' ').match(/PSE (.+?) · PGE (.+?) · Energa (.+?)\s*$/);
  const stopkaSiec = await strona.evaluate(() => [...document.querySelectorAll('body > footer span[data-zrodlo="siec"]')].map((s) => s.textContent.replace(/\s+/g, ' ')));
  if (!zLinijki) bledy.push(`linijka „stan na” bez dat PSE / PGE / Energa: „${panel.skrot}”`);
  else
    [['PSE', 0, zLinijki[1]], ['PGE', 2, zLinijki[2]], ['Energa', 3, zLinijki[3]]].forEach(([kto, i, data]) => {
      if (!stopkaSiec[i]?.includes(data)) bledy.push(`stopka ${kto}: brak daty „${data}” z linijki „stan na” w panelu (stopka: „${(stopkaSiec[i] ?? '–').slice(0, 160)}…”)`);
    });
  if (telefon && panel.linijkaWys < 44) bledy.push(`linijka „Wolna moc” (telefon): ${Math.round(panel.linijkaWys)} px (min. 44)`);
  if (await filtr()) bledy.push('linijka filtra widoczna przy zamkniętej karcie');

  // Bez filtra: karta z linijki – bez linijki filtra, 25 stacji, 47 grup PGE, 48 grup Energi.
  await strona.locator('#panel-siec [data-karta="siec"]').click();
  await karta.waitFor({ state: 'visible', timeout: 5_000 });
  if ((await filtr()) !== null) bledy.push(`karta bez filtra: widać linijkę filtra „${await filtr()}”`);
  const wszystkie = (await widoczne()).length;
  if (wszystkie !== 25) bledy.push(`wyszukiwarka: na starcie ${wszystkie} stacji zamiast 25`);
  if ((await grupy('osd-pge')).split(',').length !== 47) bledy.push('PGE: na starcie nie 47 grup');
  if ((await grupy('osd-energa')).split(',').length !== 48) bledy.push('Energa: na starcie nie 48 grup');
  // Okienka „?” w karcie: stacja PSE, liczba grup PGE, grupa Energi – pierwsze Esc zamyka okienko, karta zostaje.
  for (const [opis, wybor] of [['stacja PSE', '#moce-lista-1 .karta__moc-pytajnik'], ['liczba grup PGE', '#osd-pge-stan .karta__moc-pytajnik'], ['grupa Energi', '#osd-energa-lista .karta__moc-pytajnik']]) {
    const pyt = strona.locator(wybor).first();
    await pyt.scrollIntoViewIfNeeded();
    await pyt.click();
    const okienko = strona.locator('.okienko.okienko--przypiete');
    try {
      await okienko.waitFor({ state: 'visible', timeout: 3_000 });
      if (!(await okienko.textContent()).trim()) bledy.push(`„?” (${opis}) w karcie: puste okienko`);
    } catch {
      bledy.push(`„?” (${opis}) w karcie nie otwiera okienka`);
    }
    await strona.keyboard.press('Escape');
    if (await okienko.isVisible()) bledy.push(`„?” (${opis}): Esc nie zamyka okienka`);
    if (!(await otwarta())) bledy.push(`„?” (${opis}): pierwsze Esc zamknęło kartę (ma zamknąć tylko okienko)`);
    if (telefon) {
      const p = await pyt.evaluate((e) => { const r = getComputedStyle(e, '::before'); return { w: parseFloat(r.width) || 0, h: parseFloat(r.height) || 0 }; });
      if (p.w < 44 || p.h < 44) bledy.push(`„?” (${opis}, telefon): pole dotyku ${p.w} × ${p.h} px (min. 44 × 44)`);
    }
  }
  // 150 i 400% z rozwiniętymi grupami – nic nie przewija się w bok.
  await strona.evaluate(() => document.querySelectorAll('#karta-duza-siec details').forEach((d) => (d.open = true)));
  for (const cel of [150, 400]) {
    while (Number(await karta.getAttribute('data-skala')) < cel) await strona.locator('#karta-duza-wiecej').click();
    const w = await strona.evaluate(() => { const t = document.getElementById('karta-duza-tresc'); return { tresc: t.scrollWidth - t.clientWidth, strona: document.documentElement.scrollWidth - innerWidth }; });
    if (w.tresc > 1 || w.strona > 0) bledy.push(`karta „siec” ${cel}% (grupy rozwinięte): przewijanie w bok (treść ${w.tresc} px, strona ${w.strona} px)`);
  }
  await strona.locator('#karta-duza-procent').click();
  await strona.evaluate(() => document.querySelectorAll('#karta-duza-siec details').forEach((d) => (d.open = false)));
  await strona.keyboard.press('Escape');
  if (await otwarta()) bledy.push('Esc nie zamyka karty „siec”');
  if ((await strona.evaluate(() => document.activeElement?.dataset?.karta)) !== 'siec') bledy.push('po zamknięciu karty fokus nie wraca na linijkę „Wolna moc dla odbiorców”');

  // 600 MW: PSE – MKA, EPK, DZO; podsumowanie „3”, rok 2031; karta z pozycji PSE – linijka filtra.
  await pole.fill('600');
  const k600 = (await widoczne()).join(',');
  if (k600 !== 'MKA,EPK,DZO') bledy.push(`wyszukiwarka: 600 MW → ${k600} (oczekiwano MKA,EPK,DZO)`);
  if (!(await pozycja('pse')).includes('3')) bledy.push('wyszukiwarka: podsumowanie PSE przy 600 MW bez „3”');
  if (!(await strona.locator('#gdzie-naglowek').textContent()).includes('2031')) bledy.push('podsumowanie: w nagłówku brak roku 2031');
  await otworzZPozycji('pse');
  const f600 = await filtr();
  if (!f600?.includes('600') || !f600.includes(slownik['gdzie.filtr_mw']('').trim())) bledy.push(`linijka filtra przy 600 MW: „${f600}”`);
  await zamknijIWroc('pse');

  // 1500 MW: żadnej stacji (nic nie sumujemy, max 1000 MW); w panelu zdanie „brak” i odesłanie do OSD.
  await pole.fill('1500');
  if ((await widoczne()).length) bledy.push('wyszukiwarka: 1500 MW → są stacje (nic nie sumujemy, max 1000 MW)');
  if (!(await strona.locator('#szukaj-mw-brak').isVisible())) bledy.push('wyszukiwarka: 1500 MW → nie widać zdania „brak wyniku”');
  if (!(await strona.locator('#szukaj-mw-do-osd').isVisible())) bledy.push('wyszukiwarka: 1500 MW → nie widać odesłania do OSD');
  // „zobacz listę operatorów” → karta przy liście OSD, fokus na pierwszym linku; po zamknięciu – z powrotem na odesłaniu.
  await strona.locator('#szukaj-mw-do-osd').click();
  await karta.waitFor({ state: 'visible', timeout: 5_000 });
  const osd = await strona.evaluate(() => {
    const t = document.getElementById('karta-duza-tresc').getBoundingClientRect();
    const r = document.getElementById('moce-osd').getBoundingClientRect();
    return { gora: Math.round(r.top - t.top), fokus: document.activeElement === document.querySelector('#moce-osd a') };
  });
  if (osd.gora < -2 || osd.gora > 40 || !osd.fokus) bledy.push(`„zobacz listę operatorów”: lista OSD ${osd.gora} px od góry, fokus na pierwszym linku: ${osd.fokus}`);
  await strona.keyboard.press('Escape');
  if ((await strona.evaluate(() => document.activeElement?.id)) !== 'szukaj-mw-do-osd') bledy.push('po zamknięciu karty fokus nie wraca na „zobacz listę operatorów”');

  await pole.fill('abc');
  if ((await widoczne()).length !== 25) bledy.push('wyszukiwarka: „abc” → lista niepełna');
  if (!(await strona.locator('#szukaj-mw-status').textContent()).trim()) bledy.push('wyszukiwarka: „abc” → brak komunikatu');
  await strona.locator('#szukaj-mw-wszystkie').click();
  if ((await pole.inputValue()) !== '' || (await widoczne()).length !== 25) bledy.push('wyszukiwarka: „Pokaż wszystkie” nie czyści filtra');

  // F2.1: grupy PGE – ten sam filtr MW (według 2031); zdanie „brak” w karcie.
  await pole.fill('150');
  if ((await grupy('osd-pge')) !== '31,33,35') bledy.push(`PGE: 150 MW → ${await grupy('osd-pge')} (oczekiwano 31,33,35)`);
  await pole.fill('300');
  if ((await grupy('osd-pge')) !== '') bledy.push('PGE: 300 MW → są grupy');
  if ((await przyciskow('pge')) !== 0) bledy.push('podsumowanie: PGE bez wyniku ma przycisk do karty');
  await otworzZPozycji('pse'); // PSE ma wynik przy 300 MW – karta, potem zdanie „brak” PGE w karcie
  await strona.locator('#osd-pge-brak').scrollIntoViewIfNeeded();
  if (!(await strona.locator('#osd-pge-brak').isVisible())) bledy.push('PGE: 300 MW → w karcie nie widać zdania „brak wyniku”');
  await zamknijIWroc('pse');
  await pole.fill('');
  const nazwa = strona.locator('#gdzie-nazwa'); // wspólne pole nazwy narzędzi „Gdzie”
  await nazwa.fill('belchatow');
  if ((await grupy('osd-pge')) !== '18,19') bledy.push(`PGE: „belchatow” → ${await grupy('osd-pge')} (oczekiwano 18,19)`);
  if (!(await pozycja('pge')).includes('Bełchatów, Piotrków') || (await przyciskow('energa')) !== 0) bledy.push(`podsumowanie: „belchatow” → ${await pozycja('pge')} | ${await pozycja('energa')}`);
  await otworzZPozycji('pge');
  const fNazwa = await filtr();
  if (fNazwa !== slownik['gdzie.filtr'](slownik['gdzie.filtr_nazwa']('belchatow'))) bledy.push(`linijka filtra przy „belchatow”: „${fNazwa}”`);
  if (telefon) {
    const s = await strona.locator('#osd-pge-lista li:not([hidden]) summary').first().evaluate((e) => e.getBoundingClientRect().height);
    if (s < 44) bledy.push(`PGE (telefon): „stacje w grupie” ma ${s} px wysokości (min. 44)`);
  }
  await zamknijIWroc('pge');
  if (telefon) {
    const h = await nazwa.evaluate((e) => e.getBoundingClientRect().height);
    if (h < 44) bledy.push(`narzędzia (telefon): pole nazwy ma ${h} px wysokości (min. 44)`);
  }
  await strona.locator('#gdzie-nazwa-wyczysc').click();
  if ((await grupy('osd-pge')).split(',').length !== 47) bledy.push('PGE: „Wyczyść” nie pokazuje wszystkich grup');

  // F2.2: grupy Energi – ten sam filtr MW (według 2031); szukanie stacji we wspólnym polu nazwy.
  await pole.fill('230');
  if ((await grupy('osd-energa')) !== '1,10') bledy.push(`Energa: 230 MW → ${await grupy('osd-energa')} (oczekiwano 1,10)`);
  await pole.fill('300');
  if ((await grupy('osd-energa')) !== '') bledy.push('Energa: 300 MW → są grupy');
  await otworzZPozycji('pse');
  await strona.locator('#osd-energa-brak').scrollIntoViewIfNeeded();
  if (!(await strona.locator('#osd-energa-brak').isVisible())) bledy.push('Energa: 300 MW → w karcie nie widać zdania „brak wyniku”');
  await zamknijIWroc('pse');
  await pole.fill('');
  await nazwa.fill('ostrow');
  if ((await grupy('osd-energa')) !== '6,13,50') bledy.push(`Energa: „ostrow” → ${await grupy('osd-energa')} (oczekiwano 6,13,50)`);
  // Sprawdzamy to, co jest takie samo po polsku i po angielsku: nazwy grup, kody stacji, przycisk albo jego brak.
  if (!(await pozycja('energa')).includes('Słupsk Poznańska, Gdańsk Błonia, Ostrów')) bledy.push(`podsumowanie: „ostrow” → Energa: ${await pozycja('energa')}`);
  await otworzZPozycji('energa');
  if (telefon) {
    const s = await strona.locator('#osd-energa-lista li:not([hidden]) summary').first().evaluate((e) => e.getBoundingClientRect().height);
    if (s < 44) bledy.push(`Energa (telefon): „stacje w grupie” ma ${s} px wysokości (min. 44)`);
  }
  await zamknijIWroc('energa');
  await nazwa.fill('kutno');
  if (!(await pozycja('pse')).includes('Kutn') || (await pozycja('pse')).includes('WTN') || (await przyciskow('pse')) !== 1) bledy.push(`podsumowanie: „kutno” → PSE: ${await pozycja('pse')} (uzupełnienie SOURCE: Kutno)`);
  await nazwa.fill('gdansk'); // DSC „w rejonie Trójmiasta” – rozwinięcie nazwy (uzupełnienie SOURCE)
  if (!(await pozycja('pse')).includes('Tr') || (await przyciskow('pse')) !== 1) bledy.push(`podsumowanie: „gdansk” → PSE: ${await pozycja('pse')}`);
  await nazwa.fill('xyzxyz');
  if ((await strona.locator('#gdzie-podsumowanie button').count()) !== 0) bledy.push('podsumowanie: „xyzxyz” → są przyciski do karty');
  if (!(await strona.locator('.gdzie__nie-sumujemy').isVisible())) bledy.push('podsumowanie: nie widać zdania o niesumowaniu mocy');
  if (telefon) {
    await nazwa.fill('plock');
    const h = await strona.locator('#gdzie-podsumowanie button').first().evaluate((e) => e.getBoundingClientRect().height);
    if (h < 44) bledy.push(`podsumowanie (telefon): pozycja ma ${h} px wysokości (min. 44)`);
  }
  await strona.locator('#gdzie-nazwa-wyczysc').click();
  if ((await grupy('osd-energa')).split(',').length !== 48) bledy.push('Energa: „Wyczyść” nie pokazuje wszystkich grup');
  if (telefon) {
    const m = await pole.evaluate((e) => ({ h: e.getBoundingClientRect().height, f: parseFloat(getComputedStyle(e).fontSize) }));
    if (m.h < 44) bledy.push(`wyszukiwarka (telefon): pole ma ${m.h} px wysokości (min. 44)`);
    if (m.f < 16) bledy.push(`wyszukiwarka (telefon): czcionka pola ${m.f} px (min. 16 – inaczej iPhone przybliża)`);
    const szer = await strona.evaluate(() => document.documentElement.scrollWidth);
    if (szer > widok.viewport.width) bledy.push(`wyszukiwarka (telefon): przewijanie w bok (${szer} px)`);
  }
  // Dane pobrane raz – po wszystkich otwarciach karty „siec” nadal 7 zapytań (karta niczego nie dociąga).
  await strona.waitForTimeout(300);
  const poKartach = policzPlikiGdzie(zapytaniaDanych);
  if (poKartach.length || zapytaniaDanych.length !== 7) bledy.push(`dane „Gdzie” po otwarciach karty: ${zapytaniaDanych.length} zapytań (ma być nadal 7)${poKartach.length ? ` – ${poKartach.join(', ')}` : ''}`);
  return bledy;
}

async function sprawdzStrone(przegladarka, widok, sciezka) {
  const bledy = [];
  const odciete = new Set();
  const kontekst = await przegladarka.newContext({ viewport: widok.viewport });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (BEZ_PSE.has(adres.pathname)) {
      return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    }
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  // Zapytania o 7 plików wolnej mocy – od pierwszej chwili (sprawdzWyszukiwarke: „dane pobierane raz”).
  const zapytaniaDanych = [];
  strona.on('request', (z) => {
    const sciezkaPliku = new URL(z.url()).pathname;
    if (PLIKI_GDZIE.includes(sciezkaPliku)) zapytaniaDanych.push(sciezkaPliku);
  });
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.stack || blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource')) return;
    if ([...odciete].some((host) => tekst.includes(host))) return;
    const gdzie = wiad.location()?.url ? ` (${wiad.location().url}:${wiad.location().lineNumber})` : '';
    bledy.push(`console.error: ${tekst}${gdzie}`);
  });

  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    if (MAPY.has(sciezka)) {
      for (const wybor of NA_MAPIE) {
        try {
          await strona.locator(wybor).first().waitFor({ state: 'visible', timeout: 15_000 });
        } catch {
          bledy.push(`nie widać: ${wybor}`);
        }
      }
    }
    // Chwila na to, co skrypty robią po wczytaniu (pobieranie danych, odpowiedzi 404).
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    await strona.waitForTimeout(500);
    const prawa = prawaAutorskie(widok, sciezka);
    if (prawa === '.stopka__prawa--zrodla') {
      await strona.evaluate(() => {
        const zrodla = document.getElementById('zrodla');
        if (zrodla) zrodla.open = true;
      });
    }
    if (!(await strona.locator(prawa).first().isVisible())) bledy.push(`nie widać praw autorskich: ${prawa}`);
    if (MAPY.has(sciezka)) {
      if (prawa === '.stopka__prawa--zrodla') await strona.evaluate(() => (document.getElementById('zrodla').open = false));
      bledy.push(...(await sprawdzWyszukiwarke(strona, widok, zapytaniaDanych)));
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return bledy;
}

// Strona tytułowa, „OPIS ▾” / „ABOUT ▾” (wariant C, decyzja Ani 28.11.2026): po otwarciu ramki żaden widoczny tekst
// spoza ramki nie nachodzi na nią (duży napis jest wtedy przezroczysty), ramka nie zachodzi na „OTWÓRZ MAPĘ” (telefony
// 360–390 px, telefon poziomo, komputer; węższe ekrany – znany wyjątek w BEZPIECZENSTWO.md), aria-expanded zgodne
// ze stanem, zamykanie klawiszem Esc (fokus wraca na przycisk) i kliknięciem poza ramką; kliknięcie w ramkę jej nie zamyka.
const OPIS_WIDOKI = [
  { width: 360, height: 780 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
async function sprawdzOpis(przegladarka, sciezka, viewport) {
  const bledy = [];
  let zapas = null;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce' });
  await kontekst.route('**/*', (trasa) =>
    new URL(trasa.request().url()).origin === BAZA ? trasa.continue() : trasa.abort('blockedbyclient'),
  );
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    await strona.evaluate(() => document.fonts.ready);
    const stan = () =>
      strona.evaluate(() => ({
        aria: document.getElementById('opis-przycisk').getAttribute('aria-expanded'),
        ukryta: document.getElementById('opis-panel').hidden,
        fokus: document.activeElement?.id || '',
      }));
    let s = await stan();
    if (s.aria !== 'false' || !s.ukryta) bledy.push(`na starcie: aria-expanded=${s.aria}, ramka ukryta=${s.ukryta}`);
    await strona.locator('#opis-przycisk').click();
    s = await stan();
    if (s.aria !== 'true' || s.ukryta) bledy.push(`po kliknięciu: aria-expanded=${s.aria}, ramka ukryta=${s.ukryta}`);
    const pomiar = await strona.evaluate(() => {
      const panel = document.getElementById('opis-panel');
      const r = panel.getBoundingClientRect();
      const widoczny = (el) => {
        for (let e = el; e; e = e.parentElement) {
          const st = getComputedStyle(e);
          if (st.opacity === '0' || st.visibility === 'hidden' || st.display === 'none') return false;
        }
        return true;
      };
      const nachodzi = [];
      const chodzik = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let w = chodzik.nextNode(); w; w = chodzik.nextNode()) {
        if (!w.textContent.trim() || panel.contains(w) || !widoczny(w.parentElement)) continue;
        const zakres = document.createRange();
        zakres.selectNodeContents(w);
        for (const p of zakres.getClientRects()) {
          if (p.right > r.left && p.left < r.right && p.bottom > r.top && p.top < r.bottom) {
            nachodzi.push(w.textContent.trim().slice(0, 30));
            break;
          }
        }
      }
      const przycisk = document.querySelector('.tytul .przycisk--glowny').getBoundingClientRect();
      return { nachodzi, odstep: przycisk.top - r.bottom, tytul: getComputedStyle(document.querySelector('.tytul__nazwa')).opacity };
    });
    if (pomiar.nachodzi.length) bledy.push(`widoczny tekst nachodzi na ramkę: ${pomiar.nachodzi.join(' | ')}`);
    zapas = pomiar.odstep;
    if (pomiar.odstep < 0) bledy.push(`ramka zachodzi na „OTWÓRZ MAPĘ” o ${(-pomiar.odstep).toFixed(1)} px`);
    if (pomiar.tytul !== '0') bledy.push(`duży napis przy otwartym opisie ma opacity ${pomiar.tytul} (powinno być 0)`);
    // Kliknięcie w tekst ramki – zostaje otwarta.
    await strona.locator('#opis-panel p').click();
    if ((await stan()).ukryta) bledy.push('kliknięcie w ramkę ją zamyka');
    // Esc – zamyka, fokus na przycisku.
    await strona.keyboard.press('Escape');
    s = await stan();
    if (s.aria !== 'false' || !s.ukryta || s.fokus !== 'opis-przycisk') bledy.push(`Esc: aria-expanded=${s.aria}, ramka ukryta=${s.ukryta}, fokus=${s.fokus}`);
    const tytulPo = await strona.evaluate(() => getComputedStyle(document.querySelector('.tytul__nazwa')).opacity);
    if (tytulPo === '0') bledy.push('po zamknięciu opisu duży napis dalej niewidoczny');
    // Kliknięcie poza ramką (przy prawej krawędzi, w połowie wysokości – samo tło) – zamyka.
    await strona.locator('#opis-przycisk').click();
    await strona.mouse.click(viewport.width - 4, Math.round(viewport.height / 2));
    s = await stan();
    if (s.aria !== 'false' || !s.ukryta) bledy.push(`kliknięcie poza ramką: aria-expanded=${s.aria}, ramka ukryta=${s.ukryta}`);
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy, zapas };
}

// Kalkulator kosztu energii po RCE (E2, PR 2; decyzje Ani 3.12.2026): zawsze otwarta ramka pod „Ile MW potrzebujesz?”
// w zakładce „Gdzie” (bez zwijania). Plik cen podstawiamy PRZYKŁADEM TESTOWYM (30 dób XI 2026, cena godziny h = 100 + h
// zł/MWh), żeby wynik nie zmieniał się po dopisaniu dób przez robota: 5 MW, 8–16, pon–pt, 30 dni → 21 dni roboczych
// × 8 h = 168 h; koszt 5 × 21 × Σ(108…115) = 5 × 21 × 892 = 93 660 zł → „ok. 93,7 tys. zł”. Sprawdza: pola widoczne
// od razu (bez zwijania); plik NIE jest pobierany przy wejściu na stronę i otwarciu zakładki, tylko przy pierwszym użyciu
// (fokus w polu MW) – raz; przed poprawną liczbą MW nie widać wyniku, zastrzeżeń ani źródła; potem wynik i źródło;
// bez przewijania w bok; na telefonie pola dotyku min. 44 px i czcionka pól 16 px; brak pliku (404) – komunikat, bez błędu JS. Liczy się wynik na GitHubie (Linux) – lekcja PR #71.
const KALK_WIDOKI = [
  { width: 360, height: 780 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
function historiaTestowaKalkulatora() {
  const doby = {};
  for (let d = 1; d <= 30; d++) {
    const doba = `2026-11-${String(d).padStart(2, '0')}`;
    const godz = Array.from({ length: 24 }, (_, h) => h);
    doby[doba] = { od_utc: `${doba}T00:00:00Z`, godz, srednia: godz.map((h) => 100 + h), ujemne: godz.map(() => 0) };
  }
  return {
    meta: {
      okres: { od: '2026-11-01', do: '2026-11-30' },
      pobrania_miesiecy: { '2026-11': '2026-12-03T07:20:23.047Z' },
      przetworzenie: { tekst: 'Informacja została przetworzona w całości lub w części.' },
    },
    doby,
    brakujace: [],
  };
}
async function sprawdzKalkulator(przegladarka, sciezka, viewport, { brakPliku = false } = {}) {
  const bledy = [];
  const odciete = new Set();
  let zapytan = 0;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce' });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (adres.pathname === '/data/rce-historia.json') {
      zapytan++;
      return brakPliku
        ? trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test)' })
        : trasa.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(historiaTestowaKalkulatora()) });
    }
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource') || [...odciete].some((host) => tekst.includes(host))) return;
    bledy.push(`console.error: ${tekst}`);
  });
  const telefon = viewport.width <= 640;
  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    if (zapytan) bledy.push(`plik cen pobrany przy wejściu na stronę (${zapytan}×)`);
    await otworzPytanie(strona, 'cena'); // D6.1: kalkulator w „Ile kosztuje?”
    // Zawsze otwarta: nagłówek i pole MW widoczne bez klikania, bez <details>/<summary> i aria-expanded.
    await strona.locator('#kalkulator-mw').waitFor({ state: 'visible', timeout: 15_000 });
    if (!(await strona.locator('#kalkulator-tytul').isVisible())) bledy.push('nie widać nagłówka kalkulatora');
    if (await strona.locator('#kalkulator details, #kalkulator summary, #kalkulator [aria-expanded]').count())
      bledy.push('kalkulator ma element zwijany (details/summary/aria-expanded)');
    await strona.waitForTimeout(500);
    if (zapytan) bledy.push(`plik cen pobrany po otwarciu panelu, przed użyciem (${zapytan}×)`);
    const status = strona.locator('#kalkulator-status');
    if (await strona.locator('#kalkulator-wynik').isVisible()) bledy.push('przed wpisaniem MW widać wynik');
    if (await strona.locator('.kalkulator__objasnienie').isVisible()) bledy.push('przed wpisaniem MW widać zastrzeżenia');
    if (await strona.locator('#kalkulator-zrodlo').isVisible()) bledy.push('przed wpisaniem MW widać źródło');
    if ((await status.textContent()).trim()) bledy.push(`przed wpisaniem MW komunikat: „${await status.textContent()}”`);
    if (!(await strona.locator('#kalkulator-mw-opis').isVisible())) bledy.push('nie widać podpisu pod polem MW');
    // Pierwsze użycie – fokus w polu MW → jedno pobranie.
    await strona.locator('#kalkulator-mw').focus();
    await strona.waitForFunction(() => performance.getEntriesByType('resource').some((r) => r.name.includes('rce-historia')), null, { timeout: 10_000 }).catch(() => {});
    if (zapytan !== 1) bledy.push(`po fokusie w polu MW plik cen pobrany ${zapytan}× (powinien raz)`);
    if (brakPliku) {
      await strona.locator('#kalkulator-mw').fill('5');
      await strona.waitForFunction(() => document.getElementById('kalkulator-status').classList.contains('szukaj-mw__status--blad'), null, { timeout: 10_000 });
      if (!(await status.textContent()).trim()) bledy.push('brak pliku: brak komunikatu');
      if (await strona.locator('#kalkulator-wynik').isVisible()) bledy.push('brak pliku: widać wynik');
      return { bledy };
    }
    await strona.locator('#kalkulator-mw').fill('5');
    await strona.locator('#kalkulator-od').selectOption('8');
    await strona.locator('#kalkulator-do').selectOption('16');
    await strona.locator('input[name="kalk-dni"][value="robocze"]').check();
    await strona.locator('input[name="kalk-okres"][value="30"]').check();
    await strona.locator('#kalkulator-wynik').waitFor({ state: 'visible', timeout: 10_000 });
    if (zapytan !== 1) bledy.push(`plik cen pobrany ${zapytan}× (powinien raz)`);
    const koszt = (await strona.locator('#kalkulator-koszt').textContent()).replaceAll(' ', ' ');
    const oczekiwany = sciezka.startsWith('/en/') ? 'approx. PLN 93.7 thousand' : 'ok. 93,7 tys. zł';
    if (koszt !== oczekiwany) bledy.push(`koszt: „${koszt}” zamiast „${oczekiwany}”`);
    const zakres = (await strona.locator('#kalkulator-zakres').textContent()).replaceAll(' ', ' ');
    if (!zakres.includes('840 MWh') || !zakres.includes('168 h')) bledy.push(`zakres: „${zakres}” (oczekiwane 840 MWh, 168 h)`);
    if ((await strona.locator('#kalkulator-najtansze li').count()) !== 3) bledy.push('najtańsze godziny: nie 3 pozycje');
    if ((await strona.locator('#kalkulator-najtansze .kalkulator__wybrana').count()) !== 0) bledy.push('najtańsze (0–3 h) oznaczone jako wybrane');
    if (!(await strona.locator('#kalkulator-zrodlo').isVisible())) bledy.push('nie widać źródła przy wyniku');
    if (!(await strona.locator('.kalkulator__objasnienie').isVisible())) bledy.push('nie widać zastrzeżeń przy wyniku');
    if (!(await strona.locator('#kalkulator-zrodlo').textContent()).includes('Informacja została przetworzona w całości lub w części.'))
      bledy.push('źródło bez zdania PSE o przetworzeniu');
    if ((await status.textContent()).trim()) bledy.push(`komunikat przy poprawnym wpisie: „${await status.textContent()}”`);
    // Bez przewijania w bok: cała strona i sama rubryka.
    const szer = await strona.evaluate(() => {
      const k = document.getElementById('kalkulator');
      return { strona: document.documentElement.scrollWidth, rubryka: k.scrollWidth - k.clientWidth };
    });
    if (szer.strona > viewport.width) bledy.push(`przewijanie w bok (${szer.strona} px)`);
    if (szer.rubryka > 0) bledy.push(`rubryka szersza niż ramka o ${szer.rubryka} px`);
    if (telefon) {
      const male = await strona.evaluate(() => {
        const wynik = [];
        const sprawdz = (el, opis) => {
          const r = el.getBoundingClientRect();
          if (r.height < 44) wynik.push(`${opis}: ${r.height.toFixed(1)} px`);
        };
        sprawdz(document.getElementById('kalkulator-mw'), 'pole MW');
        for (const s of document.querySelectorAll('.kalkulator__godzina')) sprawdz(s, `lista ${s.id}`);
        for (const l of document.querySelectorAll('.kalkulator__wybor')) sprawdz(l, `przełącznik „${l.textContent.trim().slice(0, 20)}”`);
        for (const p of [document.getElementById('kalkulator-mw'), ...document.querySelectorAll('.kalkulator__godzina')]) {
          const f = parseFloat(getComputedStyle(p).fontSize);
          if (f < 16) wynik.push(`czcionka ${p.id}: ${f} px (min. 16)`);
        }
        return wynik;
      });
      for (const m of male) bledy.push(`telefon – za małe: ${m}`);
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

let serwer;
try {
  serwer = await uruchomSerwer();
} catch (blad) {
  console.error(`✗ Serwer podglądu: ${blad.message}`);
  process.exit(1);
}
// Kalendarz energetyki – zakładka „Co się zmieni” (Etap K3, wariant 3 – decyzja Ani 3.12.2026). Sprawdza:
// kalendarz.json NIE jest pobierany przy wejściu na mapę, tylko po otwarciu zakładki (raz); ramka „Terminy, które się
// przesunęły” na górze (zaraz pod wstępem) i widoczna; 11 wpisów; bez przewijania w bok; na telefonie (do 640 px)
// pola dotyku odnośników, znaczków „sprawdzone na oryginale” i linków źródeł min. 44 px; znaczek otwiera objaśnienie
// (okienko C) także dotknięciem; każdy link: nowa karta + rel="noopener noreferrer"; w tekście bez „będzie/będą/will”.
// D6.2b: w panelu tylko najbliższy termin (ta sama reguła co kalendarz – src/kalendarz-licz.js) i „i jeszcze N
// terminów ▸”; cały kalendarz w dużej karcie „zmiany” – tam też 150% i 400% bez przewijania w bok.
const KAL_WIDOKI = KALK_WIDOKI;
const KALENDARZ = JSON.parse(readFileSync(join(KATALOG, 'public/data/kalendarz.json'), 'utf-8'));
async function sprawdzKalendarz(przegladarka, sciezka, viewport) {
  const bledy = [];
  const odciete = new Set();
  let zapytan = 0;
  const telefon = viewport.width <= 640;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce', hasTouch: telefon, isMobile: telefon });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (adres.pathname === '/data/kalendarz.json') zapytan++;
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource') || [...odciete].some((host) => tekst.includes(host))) return;
    bledy.push(`console.error: ${tekst}`);
  });
  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    await strona.locator('canvas.maplibregl-canvas').waitFor({ state: 'visible', timeout: 15_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    if (zapytan) bledy.push(`kalendarz.json pobrany przy wejściu na mapę (${zapytan}×)`);
    await otworzPytanie(strona, 'skad');
    await strona.waitForTimeout(300);
    if (zapytan) bledy.push(`kalendarz.json pobrany po otwarciu innego pytania, przed „Co się zmieni?” (${zapytan}×)`);
    // Na małym telefonie (360, 375) panel od dołu zasłania ostatnie pytanie – najpierw ✕/▾ (jeden panel naraz).
    if (telefon) await strona.locator('#panel-zamknij').click();
    await otworzPytanie(strona, 'zmiany');
    const wiecej = strona.locator('#zmiany-najblizszy .kal-najblizszy__wiecej');
    await wiecej.waitFor({ state: 'visible', timeout: 15_000 });
    // Drugie otwarcie (zamknij i otwórz) – plik nadal tylko raz. Zamknięcie przyciskiem ✕/▾: na małym telefonie
    // panel od dołu zasłania ostatnie pytanie menu.
    await strona.locator('#panel-zamknij').click();
    await otworzPytanie(strona, 'zmiany');
    await strona.waitForTimeout(300);
    if (zapytan !== 1) bledy.push(`kalendarz.json pobrany ${zapytan}× po otwarciu „Co się zmieni?” (ma być 1×)`);

    // Panel: najbliższy termin – ta sama reguła co kalendarz (src/kalendarz-licz.js), dzień według czasu polskiego.
    const slownik = sciezka.startsWith('/en/') ? en : pl;
    const jezyk = sciezka.startsWith('/en/') ? 'en' : 'pl';
    const { najblizszy: oczekiwany, pozostale } = najblizszyTermin(KALENDARZ.wpisy.filter((w) => w.poziom_weryfikacji >= 1), dzisWarszawa());
    const panelStan = await strona.evaluate(() => {
      const p = document.getElementById('zmiany-najblizszy');
      const tresc = document.getElementById('panel-tresc');
      const tekst = (s) => p.querySelector(s)?.textContent.trim() ?? null;
      return {
        etykieta: tekst('.kal-najblizszy__etykieta'),
        data: tekst('.kal-najblizszy__data'),
        zdanie: tekst('.kal-najblizszy__zdanie'),
        status: tekst('.kal-status'),
        wiecej: tekst('.kal-najblizszy__wiecej'),
        wpisyWPanelu: document.querySelectorAll('#panel .kal-wpis').length,
        wBok: tresc.scrollWidth > tresc.clientWidth + 1,
      };
    });
    if (panelStan.etykieta !== slownik['karta.kal_najblizszy']) bledy.push(`panel: etykieta „${panelStan.etykieta}”`);
    if (oczekiwany) {
      const zdanie = pierwszeZdanie(slownik[oczekiwany.wpis.tekst]);
      if (panelStan.zdanie !== zdanie) bledy.push(`panel: zdanie „${panelStan.zdanie}” (ma być „${zdanie}” – ${oczekiwany.wpis.id})`);
      if (panelStan.status !== slownik[`karta.kal_status.${oczekiwany.wpis.status}`]) bledy.push(`panel: status „${panelStan.status}”`);
      if (!panelStan.data) bledy.push('panel: brak daty najbliższego terminu');
      // M2c: zapis terminu – ten sam co z src/kalendarz-format.js (wspólny z serwerem MCP).
      else if (panelStan.data !== formatTerminu(oczekiwany.termin, jezyk)) bledy.push(`panel: data „${panelStan.data}” (ma być „${formatTerminu(oczekiwany.termin, jezyk)}” – src/kalendarz-format.js)`);
    } else if (panelStan.zdanie !== slownik['karta.kal_brak_najblizszego']) bledy.push(`panel: wszystkie terminy minęły, a zdanie „${panelStan.zdanie}”`);
    if (!new RegExp(`\\b${pozostale}\\b`).test(panelStan.wiecej ?? '')) bledy.push(`panel: „${panelStan.wiecej}” (ma być ${pozostale} terminów)`);
    if (panelStan.wpisyWPanelu) bledy.push(`panel: ${panelStan.wpisyWPanelu} pełnych wpisów w panelu (mają być tylko w karcie)`);
    if (panelStan.wBok) bledy.push('panel: przewijanie w bok');

    // „i jeszcze N terminów ▸” – duża karta „zmiany” z całym kalendarzem.
    await wiecej.click();
    await strona.locator('#karta-duza').waitFor({ state: 'visible', timeout: 5_000 });
    const stan = await strona.evaluate(() => {
      const k = document.getElementById('karta-kalendarz');
      const tresc = document.getElementById('karta-duza-tresc'); // D6.2b: kalendarz w dużej karcie
      const ramka = k.querySelector('.kal-ramka');
      const rT = tresc.getBoundingClientRect();
      const rR = ramka?.getBoundingClientRect();
      const linki = [...k.querySelectorAll('a')];
      return {
        wpisy: k.querySelectorAll('.kal-wpis').length,
        kolejnosc: [...k.children].map((e) => e.className),
        ramkaWidoczna: !!rR && rR.height > 0 && rR.top >= rT.top - 1 && rR.top < rT.bottom,
        przesuniecia: k.querySelectorAll('.kal-ramka__lista li').length,
        wBok: document.documentElement.scrollWidth > innerWidth || tresc.scrollWidth > tresc.clientWidth + 1,
        zleLinki: linki.filter((a) => a.target !== '_blank' || !/\bnoopener\b/.test(a.rel) || !/\bnoreferrer\b/.test(a.rel)).map((a) => a.href),
        linkow: linki.length,
        tekst: k.textContent,
        daty: [...k.querySelectorAll('.kal-termin__data')].map((e) => e.textContent),
        // PPEJ 2026 (M.P. 2026 poz. 977) sprawdziła Ania (poziom 3) – znaczek przy KAŻDYM jego wystąpieniu, także w przesunięciach.
        // (link do PPEJ 2020 też zawiera „M.P. 2026 poz. 977” – „uchylona przez …” – dlatego bez „2020 poz. 946”).
        ppejBezZnaczka: linki.filter((a) => a.textContent.includes('2026 poz. 977') && !a.textContent.includes('2020 poz. 946')).filter((a) => !a.closest('li, p').querySelector('.kal-sprawdzone')).length,
        ppej: linki.filter((a) => a.textContent.includes('2026 poz. 977') && !a.textContent.includes('2020 poz. 946')).length,
        etykiety: [...new Set([...k.querySelectorAll('.kal-zrodlo .zrodlo__etykieta')].map((e) => e.textContent))],
      };
    });
    if (stan.wpisy !== 11) bledy.push(`wpisów: ${stan.wpisy} (ma być 11)`);
    // M2c: każda data w karcie = formatTerminu z src/kalendarz-format.js i każdy termin ma swoją datę; wielkości
    // = iloscTerminu; stare terminy w przesunięciach (bez zapisu słowami karta.kal_h.*) = formatTerminu.
    {
      const wpisy = KALENDARZ.wpisy.filter((w) => w.poziom_weryfikacji >= 1);
      const zapisy = new Set(wpisy.flatMap((w) => w.terminy.map((x) => formatTerminu(x, jezyk))));
      const obce = stan.daty.filter((d) => !zapisy.has(d));
      if (obce.length) bledy.push(`karta: daty spoza src/kalendarz-format.js: ${[...new Set(obce)].join(' | ')}`);
      const brak = [...zapisy].filter((d) => !stan.daty.includes(d));
      if (brak.length) bledy.push(`karta: brak dat ${brak.join(' | ')}`);
      for (const w of wpisy)
        for (const x of w.terminy) {
          if (x.wielkosc && !stan.tekst.includes(iloscTerminu(x.wielkosc, jezyk))) bledy.push(`karta: brak wielkości „${iloscTerminu(x.wielkosc, jezyk)}” (${w.id})`);
          x.historia.forEach((h, i) => {
            if (!(`karta.kal_h.${w.id}.${x.id}.${i}` in slownik) && !stan.tekst.includes(formatTerminu(h, jezyk))) bledy.push(`karta: brak starego terminu „${formatTerminu(h, jezyk)}” (${w.id})`);
          });
        }
    }
    if (stan.kolejnosc[0] !== 'kal-wstep' || stan.kolejnosc[1] !== 'kal-ramka') bledy.push(`kolejność na górze: ${stan.kolejnosc.join(', ')}`);
    if (!stan.ramkaWidoczna) bledy.push('ramki „Terminy, które się przesunęły” nie widać na górze karty');
    if (stan.przesuniecia !== 4) bledy.push(`przesunięć w ramce: ${stan.przesuniecia} (ma być 4)`);
    if (stan.wBok) bledy.push('przewijanie w bok');
    if (stan.ppej !== 5 || stan.ppejBezZnaczka) bledy.push(`PPEJ 2026: ${stan.ppej} wystąpień (ma być 5: 2 linijki źródła + 3 kroki przesunięć), bez znaczka: ${stan.ppejBezZnaczka}`);
    const etykieta = sciezka.startsWith('/en/') ? 'Document:' : 'Źródło';
    if (stan.etykiety.join() !== etykieta) bledy.push(`etykieta źródła: ${stan.etykiety.join(', ')} (ma być „${etykieta}”)`);
    if (!stan.linkow) bledy.push('brak linków do źródeł');
    for (const a of stan.zleLinki) bledy.push(`link bez nowej karty / noopener noreferrer: ${a}`);
    const zakazane = stan.tekst.match(/\bbędzie\b|\bbędą\b|\bwill\b/gi);
    if (zakazane) bledy.push(`w tekście: ${[...new Set(zakazane)].join(', ')}`);
    if (telefon) {
      const male = await strona.evaluate(() => {
        const k = document.getElementById('karta-kalendarz');
        const wynik = [];
        for (const e of k.querySelectorAll('.kal-odnosnik')) {
          const r = e.getBoundingClientRect();
          if (r.height < 44) wynik.push(`odnośnik ${r.height.toFixed(0)} px`);
        }
        for (const e of k.querySelectorAll('.kal-sprawdzone')) {
          const s = getComputedStyle(e, '::before');
          const r = e.getBoundingClientRect();
          if (parseFloat(s.height) < 44 || Math.max(parseFloat(s.width), r.width) < 44) wynik.push(`znaczek ${s.width}×${s.height}`);
        }
        for (const a of k.querySelectorAll('a')) {
          for (const r of a.getClientRects()) if (r.height < 44) wynik.push(`link ${r.height.toFixed(0)} px: ${a.textContent.slice(0, 30)}`);
        }
        return wynik;
      });
      for (const m of [...new Set(male)].slice(0, 5)) bledy.push(`pole dotyku < 44 px: ${m}`);
    }
    // 150% i 400% tekstu w karcie – nic nie przewija się w bok (D6.2b; przy 400% na telefonie kiedyś wystawał znaczek).
    for (const cel of [150, 400]) {
      while (Number(await strona.locator("#karta-duza").getAttribute("data-skala")) < cel) await strona.locator("#karta-duza-wiecej").click();
      const wBok = await strona.evaluate(() => {
        const t = document.getElementById("karta-duza-tresc");
        return t.scrollWidth - t.clientWidth;
      });
      if (wBok > 1) bledy.push(`karta ${cel}%: przewijanie w bok o ${wBok} px`);
    }
    await strona.locator("#karta-duza-procent").click(); // z powrotem 100%

    // Znaczek „sprawdzone na oryginale” – objaśnienie w okienku C (dotknięcie na telefonie, kliknięcie na komputerze).
    const znaczek = strona.locator('#karta-kalendarz .kal-sprawdzone').first();
    await znaczek.scrollIntoViewIfNeeded();
    if (telefon) await znaczek.tap();
    else await znaczek.click();
    const okienko = strona.locator('.okienko.okienko--przypiete');
    try {
      await okienko.waitFor({ state: 'visible', timeout: 5_000 });
      const opis = sciezka.startsWith('/en/') ? 'Checked against the original' : 'Sprawdzone na oryginale';
      if (!(await okienko.textContent()).includes(opis)) bledy.push('okienko po znaczku bez objaśnienia');
    } catch {
      bledy.push(`znaczek „sprawdzone na oryginale” nie otwiera objaśnienia (${telefon ? 'dotknięcie' : 'kliknięcie'})`);
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

// ── D1: puste stany (decyzje Ani 10.12.2026: komunikat na dole – M2, pola szare – P2, Karta bez „⚠” przy starych danych – Z2) ──
// Brak danych mapy: odcinamy pliki linii i GEM (404). Sprawdzamy komunikat (role="status", tekst ze słownika, ✕ zamyka,
// na telefonie pole dotyku ✕ ≥ 44 × 44 px, nie nachodzi na Kartę Polski), 7 zablokowanych i odznaczonych pól z dopiskiem
// widocznym przy zwiniętej legendzie (tryb spokojny) i brak przewijania w bok. Sprawdzenie odwrotne: pliki są –
// nie ma komunikatu ani zablokowanych pól. Stare dane Karty: próbka PSE z 20.11.2026 (zawsze „ponad 6 h”) – bez „⚠”.
const BRAK_PLIKI = new Set(['/data/linie-nn.geojson', '/data/zrodla-gem.geojson', '/data/farmy-pv.geojson']);
const BRAK_POLA = ['linie', 'ladowe', 'pv', 'wegiel', 'gaz', 'woda', 'pompowa'];
const BRAK_WIDOKI = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const STARE_WIDOKI = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const PROBKA_KARTY = JSON.parse(readFileSync(join(KATALOG, 'scripts/karta/testy/pse-2026-11-20-1200.json'), 'utf-8'));
const STARA_KARTA = zbudujKarte(PROBKA_KARTY['his-gen-pal-sire'], PROBKA_KARTY['his-wlk-cal'], '2026-11-20T12:30:00.000Z');
const malaLitera = (tekst, lokal) => tekst.charAt(0).toLocaleLowerCase(lokal) + tekst.slice(1);

async function sprawdzPusteStany(przegladarka, sciezka, viewport, { tryb }) {
  const bledy = [];
  const odciete = new Set();
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const lokal = sciezka.startsWith('/en/') ? 'en-GB' : 'pl-PL';
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce' });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (tryb === 'brak' && BRAK_PLIKI.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test D1)' });
    if (tryb === 'stare' && adres.pathname === '/data/karta.json')
      return trasa.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(STARA_KARTA) });
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource') || [...odciete].some((host) => tekst.includes(host))) return;
    bledy.push(`console.error: ${tekst}`);
  });
  const telefon = viewport.width <= 640;
  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    const komunikat = strona.locator('#mapa-brak');
    const pola = () =>
      strona.evaluate(() =>
        [...document.querySelectorAll('#panel input[data-warstwa]')].map((p) => ({ w: p.dataset.warstwa, wyl: p.disabled, zazn: p.checked })),
      );
    const wBok = () => strona.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

    if (tryb === 'brak') {
      await komunikat.waitFor({ state: 'visible', timeout: 15_000 });
      if ((await komunikat.getAttribute('role')) !== 'status') bledy.push('komunikat bez role="status"');
      const nazwy = ['leg.linie', 'leg.ladowe', 'leg.pv', 'mapa.brak_elektrownie'].map((k) => malaLitera(slownik[k], lokal));
      const oczekiwany = slownik['mapa.brak'](nazwy.join(', '));
      const tekst = (await strona.locator('#mapa-brak-tekst').textContent()).trim();
      if (tekst !== oczekiwany) bledy.push(`tekst komunikatu: „${tekst}” (oczekiwany „${oczekiwany}”)`);
      const r = await strona.evaluate(() => {
        const prost = (s) => document.querySelector(s)?.getBoundingClientRect();
        const z = document.getElementById('mapa-brak-zamknij');
        const przed = getComputedStyle(z, '::before');
        return {
          k: prost('#mapa-brak'),
          menu: prost('#menu-pytan'),
          z: z.getBoundingClientRect(),
          przed: { w: parseFloat(przed.width) || 0, h: parseFloat(przed.height) || 0, tresc: przed.content },
          ekran: { w: document.documentElement.clientWidth, h: document.documentElement.clientHeight },
        };
      });
      if (r.k.left < 0 || r.k.right > r.ekran.w || r.k.bottom > r.ekran.h) bledy.push('komunikat wychodzi poza ekran');
      // Komputer: komunikat nie wchodzi na menu pytań ani na otwarty panel (D6.1; telefon: panel wysuwa się od dołu).
      const nakladka = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      if (!telefon) {
        if (nakladka(r.k, r.menu) > 0) bledy.push(`komunikat nachodzi na menu pytań (${Math.round(nakladka(r.k, r.menu))} px²)`);
        await otworzPytanie(strona, 'skad');
        const panel = await strona.evaluate(() => document.getElementById('panel').getBoundingClientRect().toJSON());
        if (nakladka(r.k, panel) > 0) bledy.push(`komunikat nachodzi na otwarty panel (${Math.round(nakladka(r.k, panel))} px²)`);
        await otworzPytanie(strona, 'skad'); // zamknij
      }
      if (telefon) {
        const w = Math.max(r.z.width, r.przed.tresc !== 'none' ? r.przed.w : 0);
        const h = Math.max(r.z.height, r.przed.tresc !== 'none' ? r.przed.h : 0);
        if (w < 44 || h < 44) bledy.push(`pole dotyku ✕ ${w}×${h} px (min. 44×44)`);
      }
      if (await wBok()) bledy.push('przewijanie w bok');
      const p = await pola();
      for (const w of BRAK_POLA) {
        const pole = p.find((x) => x.w === w);
        if (!pole?.wyl || pole.zazn) bledy.push(`pole „${w}”: ${pole ? `zablokowane ${pole.wyl}, zaznaczone ${pole.zazn}` : 'nie ma'}`);
      }
      const inne = p.filter((x) => !BRAK_POLA.includes(x.w) && x.wyl).map((x) => x.w);
      if (inne.length) bledy.push(`zablokowane pola z danymi: ${inne.join(', ')}`);
      // ✕ zamyka komunikat.
      await strona.locator('#mapa-brak-zamknij').click();
      if (await komunikat.isVisible()) bledy.push('✕ nie zamyka komunikatu');
      // Dopisek „brak danych” przy polach warstw (D6.1: dawniej w legendzie) – widoczny po otwarciu pytania:
      // 6 pól w „Skąd jest prąd?” (lądowe, fotowoltaiczne, węgiel, gaz, woda, pompowa), linie w „Gdzie się podłączyć?”.
      const widoczneDopiski = () =>
        strona.locator('#panel .warstwa__brak').evaluateAll((el) => el.filter((e) => e.offsetParent !== null && e.textContent.trim()).length);
      let widoczne = 0;
      for (const pytanie of ['skad', 'siec']) {
        await otworzPytanie(strona, pytanie);
        widoczne += await widoczneDopiski();
        if (await wBok()) bledy.push(`przewijanie w bok (otwarte „${pytanie}”)`);
      }
      if (widoczne !== BRAK_POLA.length) bledy.push(`widoczne dopiski „brak danych” przy polach: ${widoczne} (oczekiwane ${BRAK_POLA.length})`);
      const tekstDopisku = (await strona.locator('#panel .warstwa__brak').first().textContent()).trim();
      if (tekstDopisku !== slownik['wspolne.brak_danych']) bledy.push(`dopisek: „${tekstDopisku}”`);
    } else if (tryb === 'jest') {
      await strona.waitForTimeout(1_000);
      if (await komunikat.isVisible()) bledy.push(`komunikat przy wczytanych danych: „${await komunikat.textContent()}”`);
      const zablokowane = (await pola()).filter((x) => x.wyl).map((x) => x.w);
      if (zablokowane.length) bledy.push(`zablokowane pola przy wczytanych danych: ${zablokowane.join(', ')}`);
      if (await strona.locator('.warstwa__brak').count()) bledy.push('dopisek „brak danych” przy wczytanych danych');
    } else {
      // Stare dane Karty: plakietka – sam szary tekst (klasa --stare, bez widocznego ⚠); kafelki – bez „⚠”
      // (zwinięta linijka Karty zniknęła w D6.1).
      await strona.waitForFunction(() => !document.getElementById('karta-plakietka').hidden, null, { timeout: 15_000 });
      const k = await strona.evaluate(() => ({
        lagodna: document.getElementById('karta-plakietka').classList.contains('karta__plakietka--stare'),
        znak: !document.getElementById('karta-plakietka-znak').hidden,
        plakietka: document.getElementById('karta-plakietka').textContent,
        kafel: document.getElementById('kafel-stan').textContent,
      }));
      if (!k.lagodna) bledy.push('plakietka bez klasy karta__plakietka--stare');
      if (k.znak) bledy.push('plakietka: widać znak ⚠');
      const dopisek = slownik['karta.skrot_godzin_temu'](PROG_STARYCH_H);
      for (const [gdzie, tekst] of [['kafelki', k.kafel]]) {
        if (tekst.includes('⚠')) bledy.push(`${gdzie}: „⚠” przy starych danych`);
        if (!tekst.includes(dopisek)) bledy.push(`${gdzie}: brak „${dopisek}” („${tekst}”)`);
      }
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

// ── D3: okienko elektrowni z GEM (Bełchatów) – kliknięcie w znaczek na kadrze startowym (1440×900, bez ruchu) ──
// D6.1a (decyzja Ani 10.12.2026): punkt NIE jest zmierzony na stałe – test bierze współrzędne Bełchatowa z danych GEM
// (public/data/zrodla-gem.geojson) i pyta stronę, gdzie ten punkt leży na ekranie (map.project). Do tego strona
// z ?test=1 w adresie wystawia jedną funkcję tylko do odczytu (window.__sourceTest.punktNaEkranie, src/main.js).
// Kadr może się więc zmieniać (D6.1, inna czcionka na GitHubie) bez poprawiania testu. Najpierw kliknięcie w punkt;
// przy chybieniu (np. inny obiekt na wierzchu) szukanie najechaniem od środka na zewnątrz, w promieniu 80 px (decyzja
// Ani 10.12.2026). Trafienie liczy się tylko, gdy tytuł okienka to „Belchatow power station”. Punkt trafia do logu.
const PROMIEN_SZUKANIA = 80;
const KROK_SZUKANIA = 6;
const BELCHATOW = 'Belchatow power station';
async function sprawdzOkienkoGem(przegladarka, sciezka) {
  const bledy = [];
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const viewport = { width: 1440, height: 900 };
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce' });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) return trasa.abort('blockedbyclient');
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  const tytul = () => strona.evaluate(() => [...document.querySelectorAll('.okienko')].find((o) => !o.hidden && o.querySelector('.okienko-gem'))?.querySelector('strong')?.textContent ?? null);
  try {
    await strona.goto(`${BAZA}${sciezka}?test=1`, { waitUntil: 'networkidle' });
    await strona.waitForFunction(() => document.querySelector('canvas.maplibregl-canvas') && window.__sourceTest, null, { timeout: 15_000 });
    await strona.waitForTimeout(2500);
    const start = await strona.evaluate(async (nazwa) => {
      const gem = await (await fetch('/data/zrodla-gem.geojson')).json();
      const f = gem.features.find((x) => x.properties.nazwa === nazwa);
      if (!f) return null;
      const p = window.__sourceTest.punktNaEkranie(...f.geometry.coordinates);
      return { x: Math.round(p.x), y: Math.round(p.y) };
    }, BELCHATOW);
    if (!start) return { bledy: [...bledy, `w danych GEM nie ma „${BELCHATOW}”`], punkt: null };
    let punkt = null;
    await strona.mouse.click(start.x, start.y);
    await strona.waitForTimeout(300);
    if ((await tytul()) === BELCHATOW) punkt = start;
    if (!punkt) {
      // Kliknięcie mogło przypiąć inne okienko – Esc je zamyka, żeby najechanie pokazywało to, co pod kursorem.
      await strona.keyboard.press('Escape');
      // Kolejne „pierścienie” kwadratu wokół punktu: najpierw blisko, potem dalej.
      for (let pierscien = 1; !punkt && pierscien * KROK_SZUKANIA <= PROMIEN_SZUKANIA; pierscien++) {
        const d = pierscien * KROK_SZUKANIA;
        for (let dy = -d; !punkt && dy <= d; dy += KROK_SZUKANIA) {
          for (let dx = -d; !punkt && dx <= d; dx += KROK_SZUKANIA) {
            if (Math.abs(dx) !== d && Math.abs(dy) !== d) continue;
            await strona.mouse.move(start.x + dx, start.y + dy);
            await strona.waitForTimeout(30);
            if ((await tytul()) === BELCHATOW) punkt = { x: start.x + dx, y: start.y + dy };
          }
        }
      }
    }
    if (!punkt) {
      bledy.push(`nie trafiono w elektrownię Bełchatów w promieniu ${PROMIEN_SZUKANIA} px od punktu z danych GEM (${start.x}, ${start.y}) – coś zasłania znaczek albo okienko się nie otwiera`);
      return { bledy, punkt: null };
    }
    if (punkt !== start) {
      await strona.mouse.click(punkt.x, punkt.y);
      await strona.waitForTimeout(300);
    }
    const o = await strona.evaluate(() => {
      const okno = document.querySelector('.okienko.okienko--przypiete');
      if (!okno) return null;
      const r = okno.getBoundingClientRect();
      const a = okno.querySelector('a.okienko-gem__wiki');
      return {
        tekst: okno.textContent,
        sekcje: [...okno.querySelectorAll('.okienko-gem__sekcja')].map((e) => e.textContent),
        szer: r.width, l: r.left, t: r.top, p: r.right, d: r.bottom,
        link: a && { href: a.href, target: a.target, rel: a.rel },
      };
    });
    if (!o) return { bledy: [...bledy, 'po kliknięciu Bełchatowa okienko nie jest przypięte'] };
    const wymagane = [
      slownik['gem.nazwa_wg'],
      slownik['gem.wlasciciel']('PGE Górnictwo i Energetyka Konwencjonalna SA [100%]'),
      slownik['gem.wlasciciel_podpis'],
      slownik['gem.uruchomienie_bloki']('1983–2011', `12 ${sciezka.startsWith('/en/') ? 'units' : 'bloków'}`),
      slownik['lokalizacja.dokladna'],
    ];
    for (const w of wymagane) if (!o.tekst.includes(w)) bledy.push(`w okienku brak „${w}”`);
    if (o.sekcje.join('|') !== [slownik['gem.sekcja.co'], slownik['gem.sekcja.czyje']].join('|')) bledy.push(`sekcje okienka: ${o.sekcje.join(', ')}`);
    if (!o.link) bledy.push('brak linku GEM.wiki');
    else {
      if (o.link.href !== 'https://www.gem.wiki/Belchatow_power_station') bledy.push(`link GEM.wiki: ${o.link.href}`);
      if (o.link.target !== '_blank' || o.link.rel !== 'noopener noreferrer') bledy.push(`link GEM.wiki: target=${o.link.target} rel=${o.link.rel}`);
    }
    if (Math.round(o.szer) !== 320) bledy.push(`szerokość okienka ${Math.round(o.szer)} px (ma być 320)`);
    if (o.l < 0 || o.t < 0 || o.p > viewport.width || o.d > viewport.height) bledy.push('okienko wychodzi poza ekran');
    return { bledy, punkt };
  } finally {
    await kontekst.close();
  }
}

// ── F1: farmy fotowoltaiczne (decyzje Ani 2.01.2027) – pole i „?” w „Skąd”, okienko jednej farmy i grupy ──
// Punkt z danych (jak przy Bełchatowie); gdy na nim leży inny znaczek – próby tuż obok, do 12 px.
const PV_WIDOKI = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const PV_GRUPA = 'Kotuń Pilski solar project I';
const PV_JEDNA = 'Zamość solar farm'; // daleko od innych znaczków (najbliższy: 34,6 km)
async function sprawdzPv(przegladarka, sciezka, viewport) {
  const bledy = [];
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const telefon = viewport.width <= 640;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce', hasTouch: telefon });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) return trasa.abort('blockedbyclient');
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  const dotknij = (x, y) => (telefon ? strona.touchscreen.tap(x, y) : strona.mouse.click(x, y));
  const okienko = () =>
    strona.evaluate(() => {
      const okno = document.querySelector('.okienko.okienko--przypiete');
      if (!okno) return null;
      const r = okno.getBoundingClientRect();
      return {
        tekst: okno.textContent,
        pozycje: okno.querySelectorAll('.okienko-gem__lista li').length,
        linki: [...okno.querySelectorAll('a.okienko-gem__wiki')].map((a) => ({ href: a.href, rel: a.rel, h: a.getBoundingClientRect().height })),
        miesciSie: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      };
    });
  async function otworz(nazwa) {
    const p = await strona.evaluate(async (n) => {
      const geo = await (await fetch('/data/farmy-pv.geojson')).json();
      return window.__sourceTest.punktNaEkranie(...geo.features.find((f) => f.properties.nazwa === n).geometry.coordinates);
    }, nazwa);
    for (const [dx, dy] of [[0, 0], ...[4, 8, 12].flatMap((d) => [[0, d], [0, -d], [d, 0], [-d, 0]])]) {
      await strona.keyboard.press('Escape');
      await dotknij(p.x + dx, p.y + dy);
      await strona.waitForTimeout(700); // dłużej niż podwójne dotknięcie – ono przybliża mapę
      const o = await okienko();
      if (o?.tekst.includes(nazwa)) return o;
    }
    bledy.push(`nie otwarto okienka „${nazwa}” w (${Math.round(p.x)}, ${Math.round(p.y)})`);
    return null;
  }
  const sprawdz = (o, nazwa, teksty, pozycje, linki) => {
    for (const w of [...teksty, slownik['elektrownia.moc_zainstalowana']]) if (!o.tekst.includes(w)) bledy.push(`${nazwa}: brak „${w}”`);
    if (o.tekst.includes(slownik['gem.sekcja.czyje'])) bledy.push(`${nazwa}: jest sekcja właściciela`);
    if (o.pozycje !== pozycje || o.linki.length !== linki) bledy.push(`${nazwa}: pozycji ${o.pozycje}, linków ${o.linki.length} (oczekiwane ${pozycje} i ${linki})`);
    if (o.linki.some((a) => !a.href.startsWith('https://www.gem.wiki/') || a.rel !== 'noopener noreferrer')) bledy.push(`${nazwa}: zły link GEM.wiki`);
    if (telefon && pozycje && o.linki.some((a) => a.h < 44)) bledy.push(`${nazwa}: link niższy niż 44 px`);
    if (!o.miesciSie) bledy.push(`${nazwa}: okienko wychodzi poza ekran`);
  };
  try {
    await strona.goto(`${BAZA}${sciezka}?test=1`, { waitUntil: 'networkidle' });
    await strona.waitForFunction(() => window.__sourceTest?.widocznoscWarstwy('farmy-pv') === 'visible', null, { timeout: 15_000 });
    await strona.waitForTimeout(2500);
    const jedna = await otworz(PV_JEDNA);
    if (jedna) sprawdz(jedna, PV_JEDNA, [slownik['pv.moc.MWp/dc']('135'), slownik['lokalizacja.dokladna']], 0, 1);
    const grupa = await otworz(PV_GRUPA);
    if (grupa) sprawdz(grupa, PV_GRUPA, [slownik['pv.te_same_wspolrzedne'], slownik['pv.moc.unknown']('10'), slownik['lokalizacja.przyblizona']], 5, 5);
    await strona.keyboard.press('Escape');

    await otworzPytanie(strona, 'skad');
    const licznik = (await strona.locator('.legenda__licznik[data-licznik="pv"]').textContent()).trim();
    const oczekiwany = sciezka.startsWith('/en/') ? slownik['licznik.pv']('98 farms', '2.7\u00a0GW', '8.9\u00a0GW') : slownik['licznik.pv']('98 farm', '2,7\u00a0GW', '8,9\u00a0GW');
    if (licznik !== oczekiwany) bledy.push(`licznik: „${licznik}”`);
    const pole = strona.locator('input[data-warstwa="pv"]');
    const pytajnik = strona.locator('#pv-pytajnik');
    if (!(await pole.isChecked())) bledy.push('pole PV nie jest zaznaczone na starcie');
    await pytajnik.scrollIntoViewIfNeeded();
    await (telefon ? pytajnik.tap() : pytajnik.click());
    const o = await okienko();
    if (!o?.tekst.includes(slownik['pv.niepewnosc'](98, 16, 2, 80))) bledy.push('„?” nie otwiera wyjaśnienia sumy mocy');
    if (!(await pole.isChecked())) bledy.push('„?” przełączył warstwę');
    await strona.locator('.okienko__zamknij').click();
    await pole.click();
    if ((await strona.evaluate(() => window.__sourceTest.widocznoscWarstwy('farmy-pv'))) !== 'none') bledy.push('pole nie wyłącza warstwy');
    if (await strona.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) bledy.push('przewijanie w bok');
  } catch (blad) {
    bledy.push(`błąd testu: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

// ── D6.1a: menu „4 pytania” i jeden panel (decyzje Ani 10.12.2026) ──
// Id z dawnej mapy, które zostają (skrypty dalej je wypełniają). Świadomie usunięte w D6.1a: karta, karta-gdzie/ile/
// skad/zmiany, karta-skrot, legenda-moce-zrodla, legenda-wiecej, skrot-*, zakladka-*.
const IDY_Z_DAWNEJ_MAPY = [
  'mapa', 'okienko-pse', 'pse-skrot', 'odtw-naglowek', 'odtw-data', 'odtw-zegar', 'wiatr-etykieta', 'wiatr-teraz',
  'slonce-etykieta', 'slonce-teraz', 'slonce-noc', 'slonce-prosumenci', 'wiatr-wykres', 'wiatr-stan',
  'wiatr-ograniczenie', 'rce-teraz', 'rce-wniosek', 'rce-wykres', 'odtw-start', 'odtw-teraz', 'odtw-stan',
  'pse-zrodlo', 'pse-zrodlo-tekst', 'odtw-ogloszenie', 'noc-opis', 'legenda-moce-pusty', 'morskie-duplikaty',
  'panel-moce', 'moce-wniosek', 'moce-nie-sumujemy', 'moce-osd-wstep', 'moce-osd', 'moce-podsumowanie', 'szukaj-mw',
  'szukaj-mw-pole', 'szukaj-mw-wszystkie', 'szukaj-mw-opis', 'gdzie-nazwa', 'gdzie-nazwa-wyczysc',
  'gdzie-nazwa-opis', 'szukaj-mw-status', 'gdzie-wynik', 'gdzie-naglowek', 'gdzie-podsumowanie', 'szukaj-mw-brak',
  'szukaj-mw-brak-zdanie', 'szukaj-mw-do-osd', 'kalkulator', 'kalkulator-tytul', 'kalkulator-formularz',
  'kalkulator-mw', 'kalkulator-mw-opis', 'kalkulator-od', 'kalkulator-do', 'kalkulator-status', 'kalkulator-wynik',
  'kalkulator-koszt-etykieta', 'kalkulator-koszt', 'kalkulator-zakres', 'kalkulator-brakujace', 'kalkulator-srednia',
  'kalkulator-najtansze', 'kalkulator-najdrozsze', 'kalkulator-ujemne', 'kalkulator-zrodlo', 'moce-lista-1-tytul',
  'moce-lista-1', 'moce-lista-2-tytul', 'moce-lista-2', 'szukaj-mw-co-dalej', 'szukaj-mw-sciezka',
  'moce-zrodla-zdanie', 'moce-stan', 'moce-zrodlo', 'osd-pge', 'osd-pge-tytul', 'osd-pge-opis', 'osd-pge-status',
  'osd-pge-brak', 'osd-pge-stan', 'osd-pge-lista-tytul', 'osd-pge-lista', 'osd-pge-szacunek', 'osd-pge-gwiazdka',
  'osd-pge-zrodlo', 'osd-energa', 'osd-energa-tytul', 'osd-energa-opis', 'osd-energa-status', 'osd-energa-brak',
  'osd-energa-stan', 'osd-energa-lista-tytul', 'osd-energa-lista', 'osd-energa-szacunek', 'osd-energa-inwestycje',
  'osd-energa-czerwone', 'osd-energa-zrodlo', 'karta-plakietka', 'karta-plakietka-znak', 'karta-plakietka-tekst',
  'karta-procent', 'karta-zdanie', 'karta-podpis', 'karta-wniosek', 'karta-pasek', 'karta-legenda-paska',
  'karta-moce', 'karta-moce-podpis', 'karta-zapotrzebowanie', 'karta-wiatr-slonce', 'karta-moce-lista',
  'karta-moce-niepewnosc', 'karta-moce-zrodlo', 'karta-cena-etykieta', 'karta-cena', 'karta-cena-kwh',
  'karta-cena-opis', 'karta-co2', 'karta-co2-opis', 'karta-wymiana', 'karta-wymiana-opis', 'karta-zrodlo',
  'karta-sprawdzian', 'karta-co2-dokladnie', 'karta-kalendarz', 'kafelki-polski', 'kafel-bohater', 'kafel-drugi',
  'kafel-rce', 'kafel-moce', 'kafel-moce-opis', 'kafel-stan', 'kafel-wniosek', 'mapa-brak', 'mapa-brak-tekst',
  'mapa-brak-zamknij',
  // D6.2c: karta „Wolna moc dla odbiorców”, linijka filtra pod jej nagłówkiem i „stan na” w linijce w panelu.
  'karta-duza-siec', 'karta-siec-filtr', 'siec-skrot',
  // D6.2b: sekcje dużej karty „wiatr” i „zmiany” oraz najbliższy termin w panelu „Co się zmieni?”.
  'karta-duza-wiatr', 'karta-duza-zmiany', 'zmiany-najblizszy',
];
const MENU_WIDOKI = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
// Syntetyczna doba (96 kwadransów, stałe liczby) – tylko po to, żeby przycisk „Odtwórz dobę” był widoczny.
const DOBA_TESTOWA = {
  czas_pobrania: '2026-11-26T23:30:00Z',
  zrodlo: 'test',
  doba: '2026-11-26',
  kwadranse: Array.from({ length: 96 }, (_, i) => {
    const g = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const koniec = new Date(Date.UTC(2026, 10, 25, 23, 15) + i * 15 * 60_000).toISOString().replace('.000', '');
    return { okres: `${g(i * 15)} - ${g(i * 15 + 15).replace('24:00', '00:00')}`, koniec_utc: koniec, mw: 1000, pv: 0, cena: 400 };
  }),
};

// Etap A1 (decyzje Ani 18.12.2026): planowane elektrownie jądrowe – przycisk w „Co się zmieni?”.
// Plik public/data/atom-planowane.json NIE jest pobierany przy starcie ani po samym otwarciu panelu – dopiero po pierwszym
// kliknięciu, i tylko raz. Przycisk włącza i wyłącza warstwy (poświata, punkty, podpisy); napis „Pokaż… (N)” / „Ukryj…”
// ze słownika, N z pliku danych; bez aria-pressed. Przycisk: tło w kolorze punktów (fuksja #E879F9), ciemny tekst,
// kontrast ≥ 4,5:1 (liczony z kolorów na stronie). Punkty zostają po zamknięciu panelu i po przejściu do innego
// pytania – wtedy w rogu plakietka „Planowane: atom ✕” (przy otwartym „Co się zmieni?” – bez plakietki); ✕ wyłącza
// warstwę. Telefon: pole dotyku przycisku i plakietki min. 44 px.
const ATOM = JSON.parse(readFileSync(join(KATALOG, 'public/data/atom-planowane.json'), 'utf-8'));
const ATOM_PRZEBIEGI = [
  ['/mapa/', { width: 1280, height: 800 }],
  ['/mapa/', { width: 390, height: 844 }],
  ['/en/map/', { width: 1280, height: 800 }],
  ['/en/map/', { width: 390, height: 844 }],
];
const ATOM_WARSTWY = ['atom-poswiata', 'atom', 'atom-podpis'];
async function sprawdzAtom(przegladarka, sciezka, viewport) {
  const bledy = [];
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const telefon = viewport.width <= 640;
  let pobran = 0;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce', hasTouch: telefon, isMobile: telefon });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) return trasa.abort('blockedbyclient');
    if (adres.pathname === '/data/atom-planowane.json') pobran++;
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  const widac = (id) => strona.evaluate((id) => window.__sourceTest.widocznoscWarstwy(id), id);
  const warstwy = async () => (await Promise.all(ATOM_WARSTWY.map(widac))).join(' / ');
  const wszystkie = (stan) => ATOM_WARSTWY.map(() => stan).join(' / ');
  const przycisk = strona.locator('#atom-przycisk');
  const plakietka = strona.locator('.atom-plakietka');
  const stanPrzycisku = () => strona.evaluate(() => {
    const b = document.getElementById('atom-przycisk');
    const s = getComputedStyle(b);
    return { ariaPressed: b.hasAttribute('aria-pressed'), tekst: b.textContent.trim(), wys: b.getBoundingClientRect().height, tlo: s.backgroundColor, kolor: s.color };
  });
  const czekajNa = (id, stan) =>
    strona.waitForFunction(([id, stan]) => window.__sourceTest.widocznoscWarstwy(id) === stan, [id, stan], { timeout: 15_000 }).catch(() => {});
  // Kontrast WCAG z kolorów „rgb(r, g, b)” na stronie.
  const kontrast = (a, b) => {
    const L = (rgb) => {
      const [r, g, bl] = rgb.match(/\d+/g).slice(0, 3).map((x) => Number(x) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [j, c] = [L(a), L(b)].sort((x, y) => y - x);
    return (j + 0.05) / (c + 0.05);
  };
  try {
    await strona.goto(`${BAZA}${sciezka}?test=1`, { waitUntil: 'load', timeout: 30_000 });
    await strona.waitForFunction(() => document.querySelector('canvas.maplibregl-canvas') && window.__sourceTest, null, { timeout: 15_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    if (pobran) bledy.push(`atom-planowane.json pobrany przy starcie strony (${pobran}×)`);
    if ((await widac('atom')) !== null) bledy.push('warstwa „atom” istnieje przed kliknięciem przycisku');
    if (await plakietka.isVisible().catch(() => false)) bledy.push('plakietka widoczna na starcie');
    await otworzPytanie(strona, 'zmiany');
    await przycisk.waitFor({ state: 'visible', timeout: 15_000 });
    await strona.waitForTimeout(300);
    if (pobran) bledy.push(`atom-planowane.json pobrany po samym otwarciu „Co się zmieni?” (${pobran}×)`);
    // Przycisk pod blokiem najbliższego terminu, przed „i jeszcze N terminów”.
    const kolejnosc = await strona.evaluate(() => {
      const p = document.getElementById('zmiany-najblizszy');
      const b = p.querySelector('.atom-przelacznik');
      const w = p.querySelector('.kal-najblizszy__wiersz');
      return Boolean(b && w && b.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    if (!kolejnosc) bledy.push('przycisk nie stoi przed „i jeszcze N terminów”');
    const opis = (await strona.locator('#atom-opis').textContent()).trim();
    if (opis !== slownik['atom.opis']) bledy.push(`linijka pod przyciskiem: „${opis}”`);
    let st = await stanPrzycisku();
    if (st.ariaPressed || st.tekst !== slownik['atom.pokaz'](ATOM.features.length)) bledy.push(`przycisk przed włączeniem: ${JSON.stringify(st)}`);
    if (st.tlo !== 'rgb(232, 121, 249)') bledy.push(`tło przycisku ${st.tlo} (ma być fuksja #E879F9)`);
    if (kontrast(st.tlo, st.kolor) < 4.5) bledy.push(`kontrast tekstu przycisku ${kontrast(st.tlo, st.kolor).toFixed(2)}:1 (min. 4,5:1)`);
    if (telefon && st.wys < 44) bledy.push(`przycisk na telefonie ma ${st.wys} px wysokości (min. 44)`);

    await przycisk.click();
    await czekajNa('atom', 'visible');
    st = await stanPrzycisku();
    if ((await warstwy()) !== wszystkie('visible')) bledy.push(`po włączeniu warstwy (poświata / punkty / podpisy): ${await warstwy()}`);
    if (st.ariaPressed || st.tekst !== slownik['atom.ukryj']) bledy.push(`przycisk po włączeniu: ${JSON.stringify(st)}`);
    if (pobran !== 1) bledy.push(`atom-planowane.json pobrany ${pobran}× po pierwszym kliknięciu (ma być 1×)`);
    if (await plakietka.isVisible()) bledy.push('plakietka widoczna przy otwartym „Co się zmieni?”');

    await przycisk.click();
    await czekajNa('atom', 'none');
    st = await stanPrzycisku();
    if ((await warstwy()) !== wszystkie('none')) bledy.push(`drugie kliknięcie nie wyłącza warstw: ${await warstwy()}`);
    if (st.ariaPressed || st.tekst !== slownik['atom.pokaz'](ATOM.features.length)) bledy.push(`przycisk po wyłączeniu: ${JSON.stringify(st)}`);
    await przycisk.click();
    await czekajNa('atom', 'visible');
    if ((await warstwy()) !== wszystkie('visible')) bledy.push(`trzecie kliknięcie nie włącza warstw: ${await warstwy()}`);
    if (pobran !== 1) bledy.push(`atom-planowane.json pobrany ${pobran}× po ponownym włączeniu (ma być 1×)`);

    // Przejście do innego pytania (zastępuje dawny test wariantu B): punkty zostają, jest plakietka; powrót – bez plakietki.
    if (telefon) await strona.locator('#panel-zamknij').click();
    await otworzPytanie(strona, 'skad');
    await strona.waitForTimeout(300);
    if ((await widac('atom')) !== 'visible') bledy.push('po przejściu do „Skąd jest prąd?” punkty zniknęły');
    if (!(await plakietka.isVisible())) bledy.push('po przejściu do „Skąd jest prąd?” brak plakietki');
    if (telefon) await strona.locator('#panel-zamknij').click();
    await otworzPytanie(strona, 'zmiany');
    await strona.waitForTimeout(300);
    if (await plakietka.isVisible()) bledy.push('po powrocie do „Co się zmieni?” plakietka nadal widoczna');
    if ((await stanPrzycisku()).tekst !== slownik['atom.ukryj']) bledy.push('po powrocie do „Co się zmieni?” przycisk nie mówi „Ukryj…”');

    // Zamknięcie panelu: punkty zostają, plakietka w rogu; ✕ wyłącza warstwę.
    await strona.locator('#panel-zamknij').click();
    await strona.waitForTimeout(300);
    if ((await warstwy()) !== wszystkie('visible')) bledy.push(`po zamknięciu panelu warstwy: ${await warstwy()}`);
    if (!(await plakietka.isVisible())) bledy.push('brak plakietki po zamknięciu panelu');
    else {
      const p = await plakietka.evaluate((e) => ({ tekst: e.textContent, wys: e.getBoundingClientRect().height }));
      if (!p.tekst.startsWith(`${slownik['atom.plakietka']} ✕`)) bledy.push(`plakietka: „${p.tekst}”`);
      if (telefon && p.wys < 44) bledy.push(`plakietka na telefonie ma ${p.wys} px wysokości (min. 44)`);
      await plakietka.click();
      await czekajNa('atom', 'none');
      if ((await warstwy()) !== wszystkie('none')) bledy.push(`✕ na plakietce nie wyłącza warstw: ${await warstwy()}`);
      if (await plakietka.isVisible()) bledy.push('plakietka nie znika po ✕');
    }
  } catch (blad) {
    bledy.push(`przerwane: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

async function sprawdzMenu(przegladarka, sciezka, viewport) {
  const bledy = [];
  const odciete = new Set();
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const telefon = viewport.width <= 640;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce', hasTouch: telefon, isMobile: telefon });
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (adres.pathname === '/data/doba.json') return trasa.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DOBA_TESTOWA) });
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource') || [...odciete].some((host) => tekst.includes(host))) return;
    bledy.push(`console.error: ${tekst}`);
  });
  const stan = () =>
    strona.evaluate(() => ({
      rozwiniete: [...document.querySelectorAll('.menu-pytan [data-pytanie]')].filter((b) => b.getAttribute('aria-expanded') === 'true').map((b) => b.dataset.pytanie),
      widoczne: [...document.querySelectorAll('#panel-tresc > .panel__sekcja')].filter((s) => !s.hidden).map((s) => s.dataset.pytanie),
      panel: !document.getElementById('panel').hidden,
      fokus: document.activeElement?.dataset?.pytanie ?? document.activeElement?.id ?? '',
      wBok: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }));
  try {
    await strona.goto(BAZA + sciezka, { waitUntil: 'load', timeout: 30_000 });
    await strona.locator('.menu-pytan [data-pytanie="skad"]').waitFor({ state: 'visible', timeout: 15_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});

    // Id z dawnej strony – każde dokładnie raz.
    const idy = await strona.evaluate((lista) => lista.filter((id) => document.querySelectorAll(`[id="${id}"]`).length !== 1), IDY_Z_DAWNEJ_MAPY);
    if (idy.length) bledy.push(`id nie ma albo jest kilka razy: ${idy.join(', ')}`);

    // Menu: 4 pytania w kolejności, tekst ze słownika, wielkie litery (CSS), start bez panelu.
    const menu = await strona.evaluate(() =>
      [...document.querySelectorAll('.menu-pytan [data-pytanie]')].map((b) => ({
        p: b.dataset.pytanie,
        tekst: b.textContent.trim(),
        wielkie: getComputedStyle(b).textTransform === 'uppercase',
        controls: b.getAttribute('aria-controls'),
      })),
    );
    if (menu.map((m) => m.p).join() !== PYTANIA.join()) bledy.push(`pytania w menu: ${menu.map((m) => m.p).join(', ')}`);
    for (const m of menu) {
      if (!m.tekst.startsWith(slownik[`menu.${m.p}`])) bledy.push(`pytanie „${m.p}”: „${m.tekst}”`);
      if (!m.wielkie) bledy.push(`pytanie „${m.p}” nie jest wielkimi literami`);
      if (m.controls !== 'panel') bledy.push(`pytanie „${m.p}”: aria-controls=${m.controls}`);
    }
    let s = await stan();
    if (s.panel || s.rozwiniete.length) bledy.push('na starcie otwarty panel');
    if (s.wBok) bledy.push('przewijanie w bok (start)');

    // Każde pytanie: dokładnie jeden panel, aria-expanded, tytuł panelu, bez przewijania w bok.
    for (const p of PYTANIA) {
      await otworzPytanie(strona, p);
      s = await stan();
      if (s.rozwiniete.join() !== p || s.widoczne.join() !== p || !s.panel) bledy.push(`„${p}”: rozwinięte ${s.rozwiniete.join() || '–'}, widoczne ${s.widoczne.join() || '–'}`);
      const tytul = (await strona.locator('#panel-tytul').textContent()).trim();
      if (tytul !== slownik[`menu.${p}`]) bledy.push(`„${p}”: tytuł panelu „${tytul}”`);
      if (s.wBok) bledy.push(`przewijanie w bok („${p}”)`);
      const r = await strona.evaluate(() => {
        const t = document.getElementById('panel-tresc');
        const pan = document.getElementById('panel').getBoundingClientRect();
        return { wBok: t.scrollWidth - t.clientWidth, wys: pan.height, dol: pan.bottom, prawa: pan.right, ekran: innerHeight, szer: innerWidth };
      });
      if (r.wBok > 1) bledy.push(`„${p}”: treść panelu przewija się w bok (${r.wBok} px)`);
      if (r.dol > r.ekran + 1 || r.prawa > r.szer + 1) bledy.push(`„${p}”: panel wychodzi poza ekran`);
      if (telefon && r.wys > r.ekran * 0.7 + 1) bledy.push(`„${p}”: panel ${Math.round(r.wys)} px > 70% ekranu`);
    }

    // Drugie kliknięcie otwartego pytania zamyka panel.
    await otworzPytanie(strona, 'zmiany');
    s = await stan();
    if (s.panel || s.rozwiniete.length) bledy.push('drugie kliknięcie pytania nie zamyka panelu');

    // Esc zamyka panel, fokus wraca na pytanie.
    await strona.locator('.menu-pytan [data-pytanie="cena"]').focus();
    await strona.keyboard.press('Enter');
    await strona.locator('#panel-zamknij').focus();
    await strona.keyboard.press('Escape');
    s = await stan();
    if (s.panel) bledy.push('Esc nie zamyka panelu');
    if (s.fokus !== 'cena') bledy.push(`po Esc fokus na „${s.fokus}” (ma być pytanie „cena”)`);
    // ✕ (telefon: ▾) zamyka panel.
    await otworzPytanie(strona, 'siec');
    await strona.locator('#panel-zamknij').click();
    if ((await stan()).panel) bledy.push('przycisk zamykania nie zamyka panelu');

    // Kafelki otwierają swoje pytanie (na telefonie kafelki stoją pod menu; komputer – pod mapą).
    const kafelki = { 'kafel-bohater': 'skad', 'kafel-rce': 'cena', 'kafel-moce': 'siec' };
    for (const [id, p] of Object.entries(kafelki)) {
      const kafel = strona.locator(`#${id}`);
      if (!(await kafel.isVisible())) continue; // bez danych PSE kafelka może nie być
      await kafel.click();
      s = await stan();
      if (s.rozwiniete.join() !== p) bledy.push(`kafelek ${id} otwiera „${s.rozwiniete.join() || '–'}” (ma być „${p}”)`);
      await strona.locator('#panel-zamknij').click();
    }

    // Telefon: pola dotyku pytań, ✕/▾ i pól warstw – min. 44 px.
    if (telefon) {
      await otworzPytanie(strona, 'skad');
      const male = await strona.evaluate(() => {
        const wynik = [];
        const sprawdz = (e, nazwa) => {
          const r = e.getBoundingClientRect();
          if (r.width && (r.height < 44 || r.width < 44)) wynik.push(`${nazwa} ${Math.round(r.width)}×${Math.round(r.height)}`);
        };
        document.querySelectorAll('.menu-pytan [data-pytanie]').forEach((b) => sprawdz(b, `pytanie ${b.dataset.pytanie}`));
        sprawdz(document.getElementById('panel-zamknij'), 'zamknij');
        document.querySelectorAll('#panel-skad .karta__warstwy label').forEach((l) => {
          const r = l.getBoundingClientRect();
          if (r.height && r.height < 44) wynik.push(`pole warstwy ${Math.round(r.height)} px`);
        });
        return wynik;
      });
      for (const m of male) bledy.push(`pole dotyku < 44 px: ${m}`);
      await strona.locator('#panel-zamknij').click();
    }

    // D6.2b: odtwarzanie doby w dużej karcie „wiatr” (otwiera ją linijka „Wiatr i słońce teraz” w SKĄD).
    // Zamknięcie karty (✕, Esc, kliknięcie obok – na telefonie pełny ekran, bez „obok”) kończy je i wraca do „teraz”.
    await otworzPytanie(strona, 'skad');
    const linijka = strona.locator('#panel-skad [data-karta="wiatr"]');
    const start = strona.locator('#odtw-start');
    const uruchom = async () => {
      await linijka.scrollIntoViewIfNeeded();
      await linijka.click();
      await strona.locator('#karta-duza').waitFor({ state: 'visible', timeout: 5_000 });
      await start.waitFor({ state: 'visible', timeout: 15_000 });
      await start.scrollIntoViewIfNeeded();
      await start.click();
      await strona.waitForTimeout(300);
      if (await strona.locator('#odtw-naglowek').isHidden()) bledy.push('odtwarzanie doby nie ruszyło');
    };
    const linijkaStan = await strona.evaluate(() => {
      const b = document.querySelector('#panel-skad [data-karta="wiatr"]');
      return { przyciskow: document.querySelectorAll('#panel-skad [data-karta="wiatr"]').length, details: document.querySelectorAll('#panel-skad details#okienko-pse').length, wys: b?.getBoundingClientRect().height ?? 0, skrot: b?.querySelector('#pse-skrot')?.getClientRects().length ?? 0 };
    });
    if (linijkaStan.przyciskow !== 1 || linijkaStan.details) bledy.push(`SKĄD: linijek „Wiatr i słońce” ${linijkaStan.przyciskow}, dawnych okienek ${linijkaStan.details}`);
    if (!linijkaStan.skrot) bledy.push('SKĄD: w linijce nie widać liczb (skrót ukryty)');
    if (telefon && linijkaStan.wys < 44) bledy.push(`SKĄD: linijka ${Math.round(linijkaStan.wys)} px (min. 44 px)`);

    await uruchom();
    // Wykres doby: najwyżej ok. 760 px widocznej szerokości, także przy 400% tekstu (nie rośnie z tekstem).
    const szerokoscWykresu = () => strona.evaluate(() => {
      const svg = document.querySelector('#wiatr-wykres svg');
      const t = document.getElementById('karta-duza-tresc');
      return { szer: svg ? svg.getBoundingClientRect().width : 0, wBok: t.scrollWidth - t.clientWidth };
    });
    const w100 = await szerokoscWykresu();
    while (Number(await strona.locator('#karta-duza').getAttribute('data-skala')) < 400) await strona.locator('#karta-duza-wiecej').click();
    const w400 = await szerokoscWykresu();
    await strona.locator('#karta-duza-procent').click();
    if (!w100.szer || w100.szer > 761 || Math.abs(w400.szer - w100.szer) > 2) bledy.push(`wykres doby: ${Math.round(w100.szer)} px przy 100%, ${Math.round(w400.szer)} px przy 400% (najwyżej 760, bez zmiany)`);
    if (w100.wBok > 1 || w400.wBok > 1) bledy.push(`karta „wiatr”: przewijanie w bok (${w100.wBok} / ${w400.wBok} px)`);

    for (const sposob of telefon ? ['przycisk', 'esc'] : ['przycisk', 'esc', 'obok']) {
      if (sposob !== 'przycisk') await uruchom();
      if (sposob === 'przycisk') await strona.locator('#karta-duza-zamknij').click();
      else if (sposob === 'esc') await strona.keyboard.press('Escape');
      else await strona.mouse.click(Math.round(viewport.width * 0.95), Math.round(viewport.height * 0.5));
      const poZamknieciu = await strona.evaluate(() => ({
        karta: !document.getElementById('karta-duza').hidden,
        naglowek: !document.getElementById('odtw-naglowek').hidden,
        teraz: !document.getElementById('odtw-teraz').hidden,
        przycisk: document.getElementById('odtw-start').textContent.trim(),
      }));
      if (poZamknieciu.karta) bledy.push(`odtwarzanie: „${sposob}” nie zamyka karty`);
      if (poZamknieciu.naglowek || poZamknieciu.teraz) bledy.push(`odtwarzanie: zamknięcie karty („${sposob}”) nie kończy odtwarzania doby`);
      if (poZamknieciu.przycisk !== slownik['odtw.start']) bledy.push(`odtwarzanie: przycisk po „${sposob}”: „${poZamknieciu.przycisk}”`);
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

// ── D6.2a: duża karta (decyzje Ani 10.12.2026) – „Skąd to wiemy” w SKĄD i CENA; D6.2b – także „Wiatr i słońce teraz”
// (linijka w SKĄD) i kalendarz („i jeszcze N terminów ▸” w CO SIĘ ZMIENI) ──
const KARTA_WIDOKI = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const HISTORIA_RCE = JSON.parse(readFileSync(join(KATALOG, 'public/data/rce-historia.json'), 'utf-8'));

async function sprawdzKarteDuza(przegladarka, sciezka, viewport, { bezZapisu = false } = {}) {
  const bledy = [];
  const odciete = new Set();
  const slownik = sciezka.startsWith('/en/') ? en : pl;
  const jezyk = sciezka.startsWith('/en/') ? 'en' : 'pl';
  const telefon = viewport.width <= 640;
  let zapytanCen = 0;
  const kontekst = await przegladarka.newContext({ viewport, reducedMotion: 'reduce', hasTouch: telefon, isMobile: telefon });
  // Zapis w przeglądarce zablokowany (tryb prywatny, ustawienia) – karta działa, zostaje 100%.
  if (bezZapisu) {
    await kontekst.addInitScript(() => {
      for (const m of ['getItem', 'setItem', 'removeItem']) Storage.prototype[m] = () => { throw new Error('zablokowane (test)'); };
    });
  }
  await kontekst.route('**/*', (trasa) => {
    const adres = new URL(trasa.request().url());
    if (adres.origin !== BAZA) {
      odciete.add(adres.host);
      return trasa.abort('blockedbyclient');
    }
    if (adres.pathname === '/data/rce-historia.json') zapytanCen++;
    if (BEZ_PSE.has(adres.pathname)) return trasa.fulfill({ status: 404, contentType: 'text/plain', body: 'brak (test bez PSE)' });
    return trasa.continue();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (blad) => bledy.push(`błąd JS: ${blad.message}`));
  strona.on('console', (wiad) => {
    if (wiad.type() !== 'error') return;
    const tekst = wiad.text();
    if (tekst.startsWith('Failed to load resource') || [...odciete].some((host) => tekst.includes(host))) return;
    bledy.push(`console.error: ${tekst}`);
  });
  const stan = () =>
    strona.evaluate(() => {
      const k = document.getElementById('karta-duza');
      return {
        otwarta: !k.hidden,
        fokus: document.activeElement?.id || document.activeElement?.dataset?.karta || document.activeElement?.className || '',
        wKarcie: k.contains(document.activeElement),
        panel: document.querySelector('.menu-pytan [aria-expanded="true"]')?.dataset.pytanie ?? null,
        skala: k.dataset.skala,
      };
    });
  // Karta → pytanie, w którego panelu jest jej przycisk (D6.2b: „wiatr” – linijka w SKĄD, „zmiany” – „i jeszcze N terminów ▸”).
  const PYTANIE_KARTY = { skad: 'skad', cena: 'cena', wiatr: 'skad', zmiany: 'zmiany', siec: 'siec' };
  const otworz = async (nazwa) => {
    const pytanie = strona.locator(`.menu-pytan [data-pytanie="${PYTANIE_KARTY[nazwa]}"]`);
    if ((await pytanie.getAttribute('aria-expanded')) !== 'true') await pytanie.click();
    const link = strona.locator(`#panel-${PYTANIE_KARTY[nazwa]} [data-karta="${nazwa}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await strona.locator('#karta-duza').waitFor({ state: 'visible', timeout: 5_000 });
  };
  try {
    await strona.goto(`${BAZA}${sciezka}?test=1`, { waitUntil: 'load', timeout: 30_000 });
    await strona.waitForFunction(() => window.__sourceTest, null, { timeout: 15_000 });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});

    for (const nazwa of ['skad', 'cena', 'wiatr', 'zmiany', 'siec']) {
      if (nazwa === 'cena' && zapytanCen) bledy.push(`plik cen pobrany przed otwarciem karty „cena” (${zapytanCen}×)`);
      await otworz(nazwa);
      const k = await strona.evaluate(() => {
        const karta = document.getElementById('karta-duza');
        const tresc = document.getElementById('karta-duza-tresc');
        const r = karta.getBoundingClientRect();
        const zrodla = document.querySelector('.karta-duza__zrodla');
        return {
          rola: karta.getAttribute('role'),
          modal: karta.getAttribute('aria-modal'),
          tytul: document.getElementById(karta.getAttribute('aria-labelledby'))?.textContent.trim(),
          szer: r.width / innerWidth,
          wys: r.height / innerHeight,
          srodek: [Math.round(r.left + r.width / 2 - innerWidth / 2), Math.round(r.top + r.height / 2 - innerHeight / 2)],
          inert: document.querySelector('body > main').inert && document.querySelector('body > footer').inert,
          zrodlaOstatnie: tresc.lastElementChild === zrodla,
          zrodel: zrodla.querySelectorAll('#karta-duza-zrodla > p').length,
          idWZrodlach: zrodla.querySelectorAll('#karta-duza-zrodla [id]').length,
          widoczne: [...karta.querySelectorAll('.karta-duza__sekcja')].filter((x) => !x.hidden).map((x) => x.dataset.karta),
        };
      });
      if (k.rola !== 'dialog' || k.modal !== 'true') bledy.push(`${nazwa}: role=${k.rola}, aria-modal=${k.modal}`);
      if (k.tytul !== slownik[`karta_duza.tytul.${nazwa}`]) bledy.push(`${nazwa}: tytuł „${k.tytul}”`);
      if (k.widoczne.join() !== nazwa) bledy.push(`${nazwa}: widoczne sekcje ${k.widoczne.join() || '–'}`);
      if (!k.inert) bledy.push(`${nazwa}: reszta strony bez inert`);
      if (!k.zrodlaOstatnie || !k.zrodel) bledy.push(`${nazwa}: „Źródła” nie na dole albo puste (${k.zrodel})`);
      if (k.idWZrodlach) bledy.push(`${nazwa}: kopie źródeł mają id (${k.idWZrodlach})`);
      if (telefon) {
        if (k.szer < 0.999 || k.wys < 0.999) bledy.push(`${nazwa}: telefon – karta nie na pełny ekran (${k.szer.toFixed(2)}×${k.wys.toFixed(2)})`);
        const z = await strona.evaluate(() => {
          const b = document.getElementById('karta-duza-zamknij');
          const r = b.getBoundingClientRect();
          return { tekst: b.querySelector('.karta-duza__zamknij-tekst').getClientRects().length > 0, gora: r.top, male: [...document.querySelectorAll('.karta-duza__przycisk')].filter((x) => x.getBoundingClientRect().height < 44 || x.getBoundingClientRect().width < 44).length };
        });
        if (!z.tekst || z.gora > 60) bledy.push(`${nazwa}: telefon – „Zamknij” nie u góry (słowo: ${z.tekst}, góra ${Math.round(z.gora)} px)`);
        if (z.male) bledy.push(`${nazwa}: przyciski karty < 44 px: ${z.male}`);
      } else {
        if (Math.abs(k.szer - 0.8) > 0.03 || Math.abs(k.wys - 0.8) > 0.03) bledy.push(`${nazwa}: karta ${k.szer.toFixed(2)}×${k.wys.toFixed(2)} ekranu (ma być ok. 0,8)`);
        if (Math.abs(k.srodek[0]) > 2 || Math.abs(k.srodek[1]) > 2) bledy.push(`${nazwa}: karta nie na środku (${k.srodek})`);
      }
      let s = await stan();
      if (s.fokus !== 'karta-duza-zamknij') bledy.push(`${nazwa}: po otwarciu fokus na „${s.fokus}”`);
      if (nazwa === 'cena') {
        await strona.waitForFunction(() => document.getElementById('karta-duza-metoda-rce').dataset.wczytane && !/…/.test(document.getElementById('karta-duza-metoda-rce').textContent), null, { timeout: 10_000 }).catch(() => {});
        const metoda = (await strona.locator('#karta-duza-metoda-rce').textContent()).trim();
        if (metoda !== HISTORIA_RCE.meta.metoda[jezyk]) bledy.push(`cena: metoda „${metoda.slice(0, 60)}…” (ma być meta.metoda.${jezyk})`);
        if (zapytanCen !== 1) bledy.push(`cena: plik cen pobrany ${zapytanCen}× (ma być 1×)`);
      }

      // Zamykanie trzema sposobami; fokus wraca na „Skąd to wiemy ▸”, panel ten sam.
      const sposoby = telefon ? ['przycisk', 'esc'] : ['przycisk', 'esc', 'obok'];
      for (const [i, sposob] of sposoby.entries()) {
        if (i) await otworz(nazwa);
        if (sposob === 'przycisk') await strona.locator('#karta-duza-zamknij').click();
        else if (sposob === 'esc') await strona.keyboard.press('Escape');
        else await strona.mouse.click(Math.round(viewport.width * 0.95), Math.round(viewport.height * 0.5));
        s = await stan();
        if (s.otwarta) bledy.push(`${nazwa}: „${sposob}” nie zamyka karty`);
        if (s.fokus !== nazwa) bledy.push(`${nazwa}: po „${sposob}” fokus na „${s.fokus}” (ma być przycisk, który otworzył kartę)`);
        if (s.panel !== PYTANIE_KARTY[nazwa]) bledy.push(`${nazwa}: po „${sposob}” otwarty panel „${s.panel}”`);
        if (await strona.evaluate(() => document.querySelector('body > main').inert)) bledy.push(`${nazwa}: po „${sposob}” strona zostaje inert`);
      }
    }

    // Fokus nie ucieka: 40 × Tab i 10 × Shift+Tab – zawsze w karcie.
    await otworz('skad');
    for (let i = 0; i < 50; i++) {
      await strona.keyboard.press(i < 40 ? 'Tab' : 'Shift+Tab');
      if (!(await stan()).wKarcie) {
        bledy.push(`fokus uciekł z karty po ${i + 1}. naciśnięciu (${(await stan()).fokus})`);
        break;
      }
    }

    // Mapa pod spodem się nie rusza: kółko, przeciąganie i ctrl + kółko nad kartą.
    const punkt = () => strona.evaluate(() => window.__sourceTest.punktNaEkranie(19.33056, 51.26639));
    const przed = await punkt();
    const srodek = { x: Math.round(viewport.width / 2), y: Math.round(viewport.height / 2) };
    await strona.mouse.move(srodek.x, srodek.y);
    await strona.mouse.wheel(0, 400);
    await strona.mouse.down();
    await strona.mouse.move(srodek.x + 150, srodek.y + 80, { steps: 5 });
    await strona.mouse.up();
    await strona.waitForTimeout(300);
    const po = await punkt();
    if (Math.hypot(po.x - przed.x, po.y - przed.y) > 0.5) bledy.push(`mapa ruszyła się pod kartą (${Math.round(przed.x)},${Math.round(przed.y)} → ${Math.round(po.x)},${Math.round(po.y)})`);

    // Wielkość tekstu (zmiana decyzji Ani 10.12.2026): − / + co 10% w zakresie 50–400%, procent między nimi
    // (kliknięcie → 100%), przyciski wyłączone na końcach; przy 50 i 400% nic nie przewija się w bok, nagłówek
    // z przyciskami stoi (nie rośnie razem z tekstem).
    const przyciski = () =>
      strona.evaluate(() => {
        const $ = (id) => document.getElementById(id);
        return { mniej: $('karta-duza-mniej').disabled, wiecej: $('karta-duza-wiecej').disabled, procent: $('karta-duza-procent').textContent.trim(), reset: $('karta-duza-procent').getAttribute('aria-label'), mniejTekst: $('karta-duza-mniej').textContent.trim(), wiecejTekst: $('karta-duza-wiecej').textContent.trim() };
      });
    const klik = async (id, ile = 1) => {
      for (let i = 0; i < ile; i++) await strona.locator(`#${id}`).click();
    };
    const naglowek = () =>
      strona.evaluate(() => {
        const k = document.getElementById('karta-duza').getBoundingClientRect();
        const n = document.querySelector('.karta-duza__naglowek').getBoundingClientRect();
        const poza = ['karta-duza-mniej', 'karta-duza-procent', 'karta-duza-wiecej', 'karta-duza-zamknij'].filter((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return !r.width || r.left < k.left || r.right > k.right || r.top < n.top || r.bottom > n.bottom;
        });
        return { wys: Math.round(n.height), poza };
      });
    const wBokKart = async (opis) => {
      for (const nazwa of ['skad', 'cena', 'wiatr', 'zmiany', 'siec']) {
        await strona.locator('#karta-duza-zamknij').click();
        await otworz(nazwa);
        const w = await strona.evaluate(() => {
          const t = document.getElementById('karta-duza-tresc');
          const k = document.getElementById('karta-duza').getBoundingClientRect();
          const wystaje = [...t.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && e.getClientRects().length && r.right > k.right + 1; }).length;
          return { wBok: t.scrollWidth - t.clientWidth, strona: document.documentElement.scrollWidth - innerWidth, wystaje };
        });
        if (w.wBok > 1 || w.strona > 0 || w.wystaje) bledy.push(`${nazwa} ${opis}: przewijanie w bok (treść ${w.wBok} px, strona ${w.strona} px, wystaje ${w.wystaje})`);
      }
    };
    let pr = await przyciski();
    if ((await stan()).skala !== '100' || pr.procent !== '100%' || pr.mniej || pr.wiecej) bledy.push(`start: ${(await stan()).skala}, „${pr.procent}”, − wyłączone ${pr.mniej}, + wyłączone ${pr.wiecej}`);
    if (pr.mniejTekst !== '−' || pr.wiecejTekst !== '+') bledy.push(`przyciski: „${pr.mniejTekst}” / „${pr.wiecejTekst}” (mają być − i +)`);
    if (pr.reset !== slownik['karta_duza.reset']) bledy.push(`podpis procentu dla czytnika: „${pr.reset}”`);
    const naglowek100 = await naglowek();
    await klik('karta-duza-wiecej', 3);
    pr = await przyciski();
    if ((await stan()).skala !== '130' || pr.procent !== '130%') bledy.push(`3 × +: ${(await stan()).skala}, „${pr.procent}” (ma być 130%)`);
    await klik('karta-duza-procent');
    if ((await stan()).skala !== '100') bledy.push(`kliknięcie w procent: ${(await stan()).skala} (ma być 100)`);
    await klik('karta-duza-mniej', 5);
    pr = await przyciski();
    if ((await stan()).skala !== '50' || !pr.mniej || pr.wiecej) bledy.push(`5 × −: ${(await stan()).skala}, − wyłączone ${pr.mniej} (ma być 50%, − wyłączone)`);
    if ((await stan()).fokus !== 'karta-duza-procent') bledy.push(`fokus po wyłączeniu −: „${(await stan()).fokus}” (ma być procent)`);
    await wBokKart('50%');
    await klik('karta-duza-wiecej', 35);
    pr = await przyciski();
    if ((await stan()).skala !== '400' || !pr.wiecej || pr.mniej) bledy.push(`do końca +: ${(await stan()).skala}, + wyłączone ${pr.wiecej} (ma być 400%, + wyłączone)`);
    await wBokKart('400%');
    // Ta sama karta co przy pomiarze 100% (tytuły kart mają różną długość – na telefonie zawijają się inaczej).
    await strona.locator('#karta-duza-zamknij').click();
    await otworz('skad');
    const naglowek400 = await naglowek();
    if (naglowek400.poza.length) bledy.push(`400%: poza nagłówkiem karty: ${naglowek400.poza.join(', ')}`);
    if (naglowek400.wys !== naglowek100.wys) bledy.push(`nagłówek karty rośnie z tekstem (${naglowek100.wys} → ${naglowek400.wys} px)`);

    // Ctrl + kółko (gładzik) nad kartą – płynnie, w zakresie; potem + do następnej dziesiątki; zapamiętane.
    let oczekiwana = '400';
    if (!telefon) {
      await strona.mouse.move(srodek.x, srodek.y);
      await strona.keyboard.down('Control');
      await strona.mouse.wheel(0, 30);
      await strona.keyboard.up('Control');
      const plynnie = Number((await stan()).skala);
      if (!(plynnie > 50 && plynnie < 400) || plynnie % 10 === 0) bledy.push(`ctrl + kółko nad kartą: ${plynnie}% (ma być płynnie między 50 a 400, nie co 10)`);
      await klik('karta-duza-wiecej');
      oczekiwana = String(Math.floor(plynnie / 10) * 10 + 10);
      if ((await stan()).skala !== oczekiwana) bledy.push(`+ po szczypaniu ${plynnie}%: ${(await stan()).skala} (ma być ${oczekiwana})`);
    }
    if (bezZapisu) oczekiwana = '100';
    await strona.waitForTimeout(600); // szczypanie zapisuje się po zatrzymaniu
    await strona.reload({ waitUntil: 'load' });
    await strona.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    await otworz('skad');
    if ((await stan()).skala !== oczekiwana) bledy.push(`po przeładowaniu ${(await stan()).skala}% (ma być ${oczekiwana}%${bezZapisu ? ' – zapis zablokowany' : ''})`);
    await klik('karta-duza-procent');

    // Okienko C w karcie (komputer): pierwsze Esc zamyka okienko, drugie kartę.
    if (!telefon) {
      const termin = strona.locator('#karta-duza-skad .termin').first();
      await termin.scrollIntoViewIfNeeded();
      await termin.click();
      const okienko = strona.locator('.okienko');
      if (!(await okienko.isVisible())) bledy.push('okienko „?” w karcie się nie otwiera');
      await strona.keyboard.press('Escape');
      if (await okienko.isVisible()) bledy.push('Esc nie zamyka okienka „?” w karcie');
      if (!(await stan()).otwarta) bledy.push('pierwsze Esc (okienko) zamknęło też kartę');
      await strona.keyboard.press('Escape');
      if ((await stan()).otwarta) bledy.push('drugie Esc nie zamyka karty');
    }
  } catch (blad) {
    bledy.push(`nie wczytała się: ${blad.message.split('\n')[0]}`);
  } finally {
    await kontekst.close();
  }
  return { bledy };
}

let przegladarka;
let czerwone = 0;
try {
  przegladarka = await chromium.launch({
    channel: 'chrome',
    headless: true,
    // WebGL dla MapLibre na serwerze bez karty graficznej (programowy SwiftShader).
    args: ['--enable-unsafe-swiftshader'],
  });
  console.log(`Chrome ${przegladarka.version()} bez okna, ${BAZA}, bez internetu i bez danych PSE.`);
  for (const widok of WIDOKI) {
    for (const sciezka of STRONY) {
      const bledy = await sprawdzStrone(przegladarka, widok, sciezka);
      const znak = bledy.length ? '✗' : '✓';
      console.log(`${znak} ${widok.nazwa.padEnd(8)} ${sciezka}${MAPY.has(sciezka) && !bledy.length ? '  (mapa, 4 pytania menu, wyszukiwarka i karta „Wolna moc”)' : ''}`);
      for (const b of bledy) console.log(`    ${b.replace(/\n/g, '\n    ')}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    for (const viewport of KALK_WIDOKI) {
      const { bledy } = await sprawdzKalkulator(przegladarka, sciezka, viewport);
      console.log(`${bledy.length ? '✗' : '✓'} kalkul.  ${sciezka} ${viewport.width}×${viewport.height}  (5 MW, 8–16, pon–pt, 30 dni)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
    const { bledy } = await sprawdzKalkulator(przegladarka, sciezka, { width: 390, height: 844 }, { brakPliku: true });
    console.log(`${bledy.length ? '✗' : '✓'} kalkul.  ${sciezka} 390×844  (brak pliku cen → komunikat)`);
    for (const b of bledy) console.log(`    ${b}`);
    if (bledy.length) czerwone++;
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    for (const viewport of KAL_WIDOKI) {
      const { bledy } = await sprawdzKalendarz(przegladarka, sciezka, viewport);
      console.log(`${bledy.length ? '✗' : '✓'} kalend.  ${sciezka} ${viewport.width}×${viewport.height}  (najbliższy termin, 11 wpisów w karcie, ramka przesunięć, dane po otwarciu, 150/400%)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    const przebiegi = [
      ...BRAK_WIDOKI.map((v) => [v, 'brak', 'brak linii i GEM → komunikat, ✕, 7 pól z dopiskiem']),
      ...STARE_WIDOKI.map((v) => [v, 'jest', 'dane są → bez komunikatu i zablokowanych pól']),
      ...STARE_WIDOKI.map((v) => [v, 'stare', 'stare dane Karty → bez „⚠”']),
    ];
    for (const [viewport, tryb, opis] of przebiegi) {
      const { bledy } = await sprawdzPusteStany(przegladarka, sciezka, viewport, { tryb });
      console.log(`${bledy.length ? '✗' : '✓'} puste    ${sciezka} ${viewport.width}×${viewport.height}  (${opis})`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    for (const viewport of MENU_WIDOKI) {
      const { bledy } = await sprawdzMenu(przegladarka, sciezka, viewport);
      console.log(`${bledy.length ? '✗' : '✓'} menu     ${sciezka} ${viewport.width}×${viewport.height}  (4 pytania, 1 panel, Esc i fokus, id, kafelki, odtwarzanie w karcie i jego koniec)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    for (const viewport of KARTA_WIDOKI) {
      const { bledy } = await sprawdzKarteDuza(przegladarka, sciezka, viewport);
      console.log(`${bledy.length ? '✗' : '✓'} karta    ${sciezka} ${viewport.width}×${viewport.height}  (Skąd, Cena, Wiatr i słońce, Kalendarz, Wolna moc: dialog, 3 sposoby zamykania, fokus, − / + 50–400%, reset, szczypanie, mapa stoi)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
    const { bledy } = await sprawdzKarteDuza(przegladarka, sciezka, { width: 1440, height: 900 }, { bezZapisu: true });
    console.log(`${bledy.length ? '✗' : '✓'} karta    ${sciezka} 1440×900  (zapis w przeglądarce zablokowany → 100%)`);
    for (const b of bledy) console.log(`    ${b}`);
    if (bledy.length) czerwone++;
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    const { bledy, punkt } = await sprawdzOkienkoGem(przegladarka, sciezka);
    const gdzie = punkt ? `Bełchatów w (${punkt.x}, ${punkt.y})` : 'Bełchatów nieznaleziony';
    console.log(`${bledy.length ? '✗' : '✓'} okienko  ${sciezka} 1440×900  (${gdzie}; właściciel, lata, GEM.wiki, 320 px)`);
    for (const b of bledy) console.log(`    ${b}`);
    if (bledy.length) czerwone++;
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    for (const viewport of PV_WIDOKI) {
      const { bledy } = await sprawdzPv(przegladarka, sciezka, viewport);
      console.log(`${bledy.length ? '✗' : '✓'} farmy PV ${sciezka} ${viewport.width}×${viewport.height}  (jedna farma, grupa 5 farm, licznik, „?”, pole warstwy)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const [sciezka, viewport] of ATOM_PRZEBIEGI) {
    const { bledy } = await sprawdzAtom(przegladarka, sciezka, viewport);
    console.log(`${bledy.length ? '✗' : '✓'} atom     ${sciezka} ${viewport.width}×${viewport.height}  (plik dopiero po kliknięciu, raz; przycisk fuksja i kontrast; włącza i wyłącza; inne pytanie i zamknięcie panelu – punkty zostają, plakietka ✕)`);
    for (const b of bledy) console.log(`    ${b}`);
    if (bledy.length) czerwone++;
  }
  for (const sciezka of ['/', '/en/']) {
    for (const viewport of OPIS_WIDOKI) {
      const { bledy, zapas } = await sprawdzOpis(przegladarka, sciezka, viewport);
      const opisZapasu = zapas === null ? '' : `  (zapas ramka → „OTWÓRZ MAPĘ”: ${zapas.toFixed(1)} px)`;
      console.log(`${bledy.length ? '✗' : '✓'} opis     ${sciezka} ${viewport.width}×${viewport.height}${opisZapasu}`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
} finally {
  await przegladarka?.close();
  serwer.kill();
}

const SPRAWDZEN =
  STRONY.length * WIDOKI.length + 2 * OPIS_WIDOKI.length + 2 * (KALK_WIDOKI.length + 1) + 2 * KAL_WIDOKI.length + 2 * (BRAK_WIDOKI.length + 2 * STARE_WIDOKI.length) + 2 * MENU_WIDOKI.length + 2 * (KARTA_WIDOKI.length + 1) + 2 + ATOM_PRZEBIEGI.length;
if (czerwone) {
  console.error(`\nPrzeglądarka: ${czerwone} z ${SPRAWDZEN} sprawdzeń z błędem.`);
  process.exit(1);
}
console.log(`\nPrzeglądarka: ${SPRAWDZEN} sprawdzeń bez błędu.`);
