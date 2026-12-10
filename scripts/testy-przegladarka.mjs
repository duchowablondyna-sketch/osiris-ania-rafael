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
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const KATALOG = resolve(import.meta.dirname, '..');
const PORT = 4173;
const BAZA = `http://127.0.0.1:${PORT}`;
const STRONY = ['/', '/mapa/', '/en/', '/en/map/', '/o-nas/', '/en/about/'];
const MAPY = new Set(['/mapa/', '/en/map/']);
// Mapa: płótno MapLibre i nagłówki okien (na telefonie to przyciski przy lewej krawędzi).
const NA_MAPIE = ['canvas.maplibregl-canvas', '#okienko-pse > summary', '.legenda > summary', '#karta > summary'];
// Prawa autorskie (25.11.2026) muszą być widoczne: „O nas” – na dole; inne strony – w wierszu stopki (komputer)
// albo na górze rozwiniętej sekcji „Źródła i licencje” (telefon).
const O_NAS = new Set(['/o-nas/', '/en/about/']);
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

// E1 „Planuję inwestycję” (26.11.2026): zakładka „Gdzie”, pole „Ile MW potrzebujesz?” filtruje listę stacji.
// Dane mocy i planu są w repo (public/data), więc działa także „bez PSE”. Sprawdza po kodach stacji – niezależnie od języka.
async function sprawdzWyszukiwarke(strona, widok) {
  const bledy = [];
  const widoczne = () =>
    strona.evaluate(() => [...document.querySelectorAll('#moce-lista-1 li, #moce-lista-2 li')].filter((l) => !l.hidden).map((l) => l.dataset.kod));
  await strona.locator('#karta > summary').click();
  await strona.locator('#zakladka-gdzie').click();
  const pole = strona.locator('#szukaj-mw-pole');
  await pole.waitFor({ state: 'attached', timeout: 15_000 });
  await strona.locator('#szukaj-mw').waitFor({ state: 'visible', timeout: 15_000 });
  const wszystkie = (await widoczne()).length;
  if (wszystkie !== 25) bledy.push(`wyszukiwarka: na starcie ${wszystkie} stacji zamiast 25`);
  await pole.fill('600');
  const k600 = (await widoczne()).join(',');
  if (k600 !== 'MKA,EPK,DZO') bledy.push(`wyszukiwarka: 600 MW → ${k600} (oczekiwano MKA,EPK,DZO)`);
  // Narzędzia „Gdzie” (27.11.2026): licznik „N z 25 stacji” – w podsumowaniu na operatorów (pozycja PSE).
  const pozycja = (op) => strona.locator(`#gdzie-podsumowanie li[data-operator="${op}"]`).textContent();
  if (!(await pozycja('pse')).includes('3')) bledy.push('wyszukiwarka: podsumowanie PSE przy 600 MW bez „3”');
  if (!(await strona.locator('#gdzie-naglowek').textContent()).includes('2031')) bledy.push('podsumowanie: w nagłówku brak roku 2031');
  await pole.fill('1500');
  if ((await widoczne()).length) bledy.push('wyszukiwarka: 1500 MW → są stacje (nic nie sumujemy, max 1000 MW)');
  if (!(await strona.locator('#szukaj-mw-brak').isVisible())) bledy.push('wyszukiwarka: 1500 MW → nie widać zdania „brak wyniku”');
  if (!(await strona.locator('#szukaj-mw-do-osd').isVisible())) bledy.push('wyszukiwarka: 1500 MW → nie widać odesłania do OSD');
  await pole.fill('abc');
  if ((await widoczne()).length !== 25) bledy.push('wyszukiwarka: „abc” → lista niepełna');
  if (!(await strona.locator('#szukaj-mw-status').textContent()).trim()) bledy.push('wyszukiwarka: „abc” → brak komunikatu');
  await strona.locator('#szukaj-mw-wszystkie').click();
  if ((await pole.inputValue()) !== '' || (await widoczne()).length !== 25) bledy.push('wyszukiwarka: „Pokaż wszystkie” nie czyści filtra');
  // F2.1: grupy PGE (public/data/osd-pge.json) – ten sam filtr MW (według 2031) i osobne szukanie stacji po nazwie.
  const grupy = () => strona.evaluate(() => [...document.querySelectorAll('#osd-pge-lista li')].filter((l) => !l.hidden).map((l) => l.dataset.nr).join(','));
  await strona.locator('#osd-pge').waitFor({ state: 'attached', timeout: 15_000 });
  await strona.waitForFunction(() => document.querySelectorAll('#osd-pge-lista li').length > 0, null, { timeout: 15_000 });
  if ((await grupy()).split(',').length !== 47) bledy.push('PGE: na starcie nie 47 grup');
  await pole.fill('150');
  if ((await grupy()) !== '31,33,35') bledy.push(`PGE: 150 MW → ${await grupy()} (oczekiwano 31,33,35)`);
  await pole.fill('300');
  if ((await grupy()) !== '' || !(await strona.locator('#osd-pge-brak').isVisible())) bledy.push('PGE: 300 MW → są grupy albo nie widać zdania „brak wyniku”');
  await pole.fill('');
  const szukajPge = strona.locator('#gdzie-nazwa'); // wspólne pole nazwy narzędzi „Gdzie”
  await szukajPge.fill('belchatow');
  if ((await grupy()) !== '18,19') bledy.push(`PGE: „belchatow” → ${await grupy()} (oczekiwano 18,19)`);
  if (widok.nazwa === 'telefon') {
    const h = await szukajPge.evaluate((e) => e.getBoundingClientRect().height);
    if (h < 44) bledy.push(`narzędzia (telefon): pole nazwy ma ${h} px wysokości (min. 44)`);
    const s = await strona.locator('#osd-pge-lista li:not([hidden]) summary').first().evaluate((e) => e.getBoundingClientRect().height);
    if (s < 44) bledy.push(`PGE (telefon): „stacje w grupie” ma ${s} px wysokości (min. 44)`);
  }
  await strona.locator('#gdzie-nazwa-wyczysc').click();
  if ((await grupy()).split(',').length !== 47) bledy.push('PGE: „Wyczyść” nie pokazuje wszystkich grup');
  // F2.2: grupy Energi (public/data/osd-energa.json) – ten sam filtr MW (według 2031); szukanie stacji w polu PGE.
  const grupyEnergi = () => strona.evaluate(() => [...document.querySelectorAll('#osd-energa-lista li')].filter((l) => !l.hidden).map((l) => l.dataset.nr).join(','));
  await strona.waitForFunction(() => document.querySelectorAll('#osd-energa-lista li').length > 0, null, { timeout: 15_000 });
  if ((await grupyEnergi()).split(',').length !== 48) bledy.push('Energa: na starcie nie 48 grup');
  await pole.fill('230');
  if ((await grupyEnergi()) !== '1,10') bledy.push(`Energa: 230 MW → ${await grupyEnergi()} (oczekiwano 1,10)`);
  await pole.fill('300');
  if ((await grupyEnergi()) !== '' || !(await strona.locator('#osd-energa-brak').isVisible())) bledy.push('Energa: 300 MW → są grupy albo nie widać zdania „brak wyniku”');
  await pole.fill('');
  await szukajPge.fill('ostrow');
  if ((await grupyEnergi()) !== '6,13,50') bledy.push(`Energa: „ostrow” w polu PGE → ${await grupyEnergi()} (oczekiwano 6,13,50)`);
  // Sprawdzamy to, co jest takie samo po polsku i po angielsku: nazwy grup, kody stacji, odnośnik albo jego brak.
  const odnosnikow = (op) => strona.locator(`#gdzie-podsumowanie li[data-operator="${op}"] a`).count();
  if (!(await pozycja('energa')).includes('Słupsk Poznańska, Gdańsk Błonia, Ostrów')) bledy.push(`podsumowanie: „ostrow” → Energa: ${await pozycja('energa')}`);
  // Podsumowanie na operatorów (decyzje Ani 27.11.2026): operator bez wyniku – „– brak”; nic u nikogo – trzy razy „brak”.
  await szukajPge.fill('belchatow');
  if (!(await pozycja('pge')).includes('Bełchatów, Piotrków') || (await odnosnikow('energa')) !== 0) bledy.push(`podsumowanie: „belchatow” → ${await pozycja('pge')} | ${await pozycja('energa')}`);
  await szukajPge.fill('kutno');
  if (!(await pozycja('pse')).includes('Kutn') || (await pozycja('pse')).includes('WTN') || (await odnosnikow('pse')) !== 1) bledy.push(`podsumowanie: „kutno” → PSE: ${await pozycja('pse')} (uzupełnienie SOURCE: Kutno)`);
  await szukajPge.fill('gdansk'); // DSC „w rejonie Trójmiasta” – rozwinięcie nazwy (uzupełnienie SOURCE)
  if (!(await pozycja('pse')).includes('Tr') || (await odnosnikow('pse')) !== 1) bledy.push(`podsumowanie: „gdansk” → PSE: ${await pozycja('pse')}`);
  await szukajPge.fill('xyzxyz');
  if ((await strona.locator('#gdzie-podsumowanie a').count()) !== 0) bledy.push('podsumowanie: „xyzxyz” → są odnośniki');
  if (!(await strona.locator('.gdzie__nie-sumujemy').isVisible())) bledy.push('podsumowanie: nie widać zdania o niesumowaniu mocy');
  if (widok.nazwa === 'telefon') {
    await szukajPge.fill('plock');
    const h = await strona.locator('#gdzie-podsumowanie a').first().evaluate((e) => e.getBoundingClientRect().height);
    if (h < 44) bledy.push(`podsumowanie (telefon): pozycja ma ${h} px wysokości (min. 44)`);
  }
  // „↓” przewija do sekcji operatora.
  await szukajPge.fill('mielno');
  await strona.locator('#gdzie-podsumowanie a[href="#osd-energa"]').click();
  await strona.waitForTimeout(600);
  const widacEnerge = await strona.locator('#osd-energa-tytul').evaluate((e) => {
    const r = e.getBoundingClientRect();
    return r.top >= 0 && r.top < window.innerHeight;
  });
  if (!widacEnerge) bledy.push('podsumowanie: „↓” Energi nie przewija do sekcji Energi');
  await szukajPge.fill('ostrow'); // dalej (telefon) mierzymy widoczny wiersz Energi
  if (widok.nazwa === 'telefon') {
    const s = await strona.locator('#osd-energa-lista li:not([hidden]) summary').first().evaluate((e) => e.getBoundingClientRect().height);
    if (s < 44) bledy.push(`Energa (telefon): „stacje w grupie” ma ${s} px wysokości (min. 44)`);
    // „?” przy grupie: niewidoczne pole dotyku min. 44 × 44 px (zasada z CLAUDE.md).
    const p = await strona.locator('#osd-energa-lista li:not([hidden]) .karta__moc-pytajnik').first().evaluate((e) => {
      const r = getComputedStyle(e, '::before');
      return { w: parseFloat(r.width) || 0, h: parseFloat(r.height) || 0 };
    });
    if (p.w < 44 || p.h < 44) bledy.push(`Energa (telefon): pole dotyku „?” ${p.w} × ${p.h} px (min. 44 × 44)`);
  }
  await strona.locator('#gdzie-nazwa-wyczysc').click();
  if ((await grupyEnergi()).split(',').length !== 48) bledy.push('Energa: „Wyczyść” nie pokazuje wszystkich grup');
  if (widok.nazwa === 'telefon') {
    const m = await pole.evaluate((e) => ({ h: e.getBoundingClientRect().height, f: parseFloat(getComputedStyle(e).fontSize) }));
    if (m.h < 44) bledy.push(`wyszukiwarka (telefon): pole ma ${m.h} px wysokości (min. 44)`);
    if (m.f < 16) bledy.push(`wyszukiwarka (telefon): czcionka pola ${m.f} px (min. 16 – inaczej iPhone przybliża)`);
    const szer = await strona.evaluate(() => document.documentElement.scrollWidth);
    if (szer > widok.viewport.width) bledy.push(`wyszukiwarka (telefon): przewijanie w bok (${szer} px)`);
  }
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
      bledy.push(...(await sprawdzWyszukiwarke(strona, widok)));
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
    await strona.locator('#karta > summary').click();
    await strona.locator('#zakladka-gdzie').click();
    // Zawsze otwarta: nagłówek i pole MW widoczne bez klikania, bez <details>/<summary> i aria-expanded.
    await strona.locator('#kalkulator-mw').waitFor({ state: 'visible', timeout: 15_000 });
    if (!(await strona.locator('#kalkulator-tytul').isVisible())) bledy.push('nie widać nagłówka kalkulatora');
    if (await strona.locator('#kalkulator details, #kalkulator summary, #kalkulator [aria-expanded]').count())
      bledy.push('kalkulator ma element zwijany (details/summary/aria-expanded)');
    await strona.waitForTimeout(500);
    if (zapytan) bledy.push(`plik cen pobrany po otwarciu zakładki, przed użyciem (${zapytan}×)`);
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
const KAL_WIDOKI = KALK_WIDOKI;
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
    await strona.locator('#karta > summary').click();
    await strona.waitForTimeout(300);
    if (zapytan) bledy.push(`kalendarz.json pobrany po rozwinięciu Karty, przed otwarciem zakładki (${zapytan}×)`);
    await strona.locator('#zakladka-zmiany').click();
    await strona.locator('#karta-kalendarz .kal-wpis').first().waitFor({ state: 'attached', timeout: 15_000 });
    if (zapytan !== 1) bledy.push(`kalendarz.json pobrany ${zapytan}× po otwarciu zakładki (ma być 1×)`);
    const stan = await strona.evaluate(() => {
      const k = document.getElementById('karta-kalendarz');
      const tresc = document.getElementById('karta-zmiany');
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
        // PPEJ 2026 (M.P. 2026 poz. 977) sprawdziła Ania (poziom 3) – znaczek przy KAŻDYM jego wystąpieniu, także w przesunięciach.
        // (link do PPEJ 2020 też zawiera „M.P. 2026 poz. 977” – „uchylona przez …” – dlatego bez „2020 poz. 946”).
        ppejBezZnaczka: linki.filter((a) => a.textContent.includes('2026 poz. 977') && !a.textContent.includes('2020 poz. 946')).filter((a) => !a.closest('li, p').querySelector('.kal-sprawdzone')).length,
        ppej: linki.filter((a) => a.textContent.includes('2026 poz. 977') && !a.textContent.includes('2020 poz. 946')).length,
        etykiety: [...new Set([...k.querySelectorAll('.kal-zrodlo .zrodlo__etykieta')].map((e) => e.textContent))],
      };
    });
    if (stan.wpisy !== 11) bledy.push(`wpisów: ${stan.wpisy} (ma być 11)`);
    if (stan.kolejnosc[0] !== 'kal-wstep' || stan.kolejnosc[1] !== 'kal-ramka') bledy.push(`kolejność na górze: ${stan.kolejnosc.join(', ')}`);
    if (!stan.ramkaWidoczna) bledy.push('ramki „Terminy, które się przesunęły” nie widać na górze zakładki');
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
// na telefonie pole dotyku ✕ ≥ 44 × 44 px, nie nachodzi na Kartę Polski), 6 zablokowanych i odznaczonych pól z dopiskiem
// widocznym przy zwiniętej legendzie (tryb spokojny) i brak przewijania w bok. Sprawdzenie odwrotne: pliki są –
// nie ma komunikatu ani zablokowanych pól. Stare dane Karty: próbka PSE z 20.11.2026 (zawsze „ponad 6 h”) – bez „⚠”.
const BRAK_PLIKI = new Set(['/data/linie-nn.geojson', '/data/zrodla-gem.geojson']);
const BRAK_POLA = ['linie', 'ladowe', 'wegiel', 'gaz', 'woda', 'pompowa'];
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
        [...document.querySelectorAll('.legenda input[data-warstwa]')].map((p) => ({ w: p.dataset.warstwa, wyl: p.disabled, zazn: p.checked })),
      );
    const wBok = () => strona.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

    if (tryb === 'brak') {
      await komunikat.waitFor({ state: 'visible', timeout: 15_000 });
      if ((await komunikat.getAttribute('role')) !== 'status') bledy.push('komunikat bez role="status"');
      const nazwy = ['leg.linie', 'leg.ladowe', 'mapa.brak_elektrownie'].map((k) => malaLitera(slownik[k], lokal));
      const oczekiwany = slownik['mapa.brak'](nazwy.join(', '));
      const tekst = (await strona.locator('#mapa-brak-tekst').textContent()).trim();
      if (tekst !== oczekiwany) bledy.push(`tekst komunikatu: „${tekst}” (oczekiwany „${oczekiwany}”)`);
      const r = await strona.evaluate(() => {
        const prost = (s) => document.querySelector(s)?.getBoundingClientRect();
        const z = document.getElementById('mapa-brak-zamknij');
        const przed = getComputedStyle(z, '::before');
        return {
          k: prost('#mapa-brak'),
          karta: prost('#karta'),
          z: z.getBoundingClientRect(),
          przed: { w: parseFloat(przed.width) || 0, h: parseFloat(przed.height) || 0, tresc: przed.content },
          ekran: { w: document.documentElement.clientWidth, h: document.documentElement.clientHeight },
        };
      });
      if (r.k.left < 0 || r.k.right > r.ekran.w || r.k.bottom > r.ekran.h) bledy.push('komunikat wychodzi poza ekran');
      // Komputer: komunikat nie wchodzi na zwiniętą Kartę Polski (telefon: Karta jest przyciskiem u góry).
      if (!telefon) {
        const nakladka = Math.max(0, Math.min(r.k.right, r.karta.right) - Math.max(r.k.left, r.karta.left)) * Math.max(0, Math.min(r.k.bottom, r.karta.bottom) - Math.max(r.k.top, r.karta.top));
        if (nakladka > 0) bledy.push(`komunikat nachodzi na Kartę Polski (${Math.round(nakladka)} px²)`);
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
      // Dopisek „brak danych” przy zwiniętej legendzie (tryb spokojny, bez „więcej”); telefon – po otwarciu legendy.
      if (telefon) await strona.locator('.legenda > summary').click();
      if (await strona.locator('.legenda').evaluate((e) => e.classList.contains('legenda--pelna'))) bledy.push('legenda rozwinięta do „więcej” na starcie');
      const dopiski = strona.locator('.legenda .warstwa__brak');
      const widoczne = await dopiski.evaluateAll((el) => el.filter((e) => e.offsetParent !== null && e.textContent.trim()).length);
      if (widoczne !== BRAK_POLA.length) bledy.push(`widoczne dopiski „brak danych” w legendzie: ${widoczne} (oczekiwane ${BRAK_POLA.length})`);
      const tekstDopisku = (await dopiski.first().textContent()).trim();
      if (tekstDopisku !== slownik['wspolne.brak_danych']) bledy.push(`dopisek: „${tekstDopisku}”`);
      if (await wBok()) bledy.push('przewijanie w bok (otwarta legenda)');
    } else if (tryb === 'jest') {
      await strona.waitForTimeout(1_000);
      if (await komunikat.isVisible()) bledy.push(`komunikat przy wczytanych danych: „${await komunikat.textContent()}”`);
      const zablokowane = (await pola()).filter((x) => x.wyl).map((x) => x.w);
      if (zablokowane.length) bledy.push(`zablokowane pola przy wczytanych danych: ${zablokowane.join(', ')}`);
      if (await strona.locator('.warstwa__brak').count()) bledy.push('dopisek „brak danych” przy wczytanych danych');
    } else {
      // Stare dane Karty: plakietka – sam szary tekst (klasa --stare, bez widocznego ⚠); zwinięta linijka i kafelki – bez „⚠”.
      await strona.waitForFunction(() => !document.getElementById('karta-plakietka').hidden, null, { timeout: 15_000 });
      const k = await strona.evaluate(() => ({
        lagodna: document.getElementById('karta-plakietka').classList.contains('karta__plakietka--stare'),
        znak: !document.getElementById('karta-plakietka-znak').hidden,
        plakietka: document.getElementById('karta-plakietka').textContent,
        skrot: document.getElementById('skrot-stan').textContent,
        kafel: document.getElementById('kafel-stan').textContent,
      }));
      if (!k.lagodna) bledy.push('plakietka bez klasy karta__plakietka--stare');
      if (k.znak) bledy.push('plakietka: widać znak ⚠');
      const dopisek = slownik['karta.skrot_godzin_temu'](PROG_STARYCH_H);
      for (const [gdzie, tekst] of [['zwinięta linijka', k.skrot], ['kafelki', k.kafel]]) {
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
// Punkt Bełchatowa na ekranie zmierzony 10.12.2026 na Macu (kadr PL i EN różni się szerokością okienka PSE; na GitHubie –
// Chrome na Ubuntu – kadr wychodzi trochę inny). Najpierw kliknięcie w punkt; przy chybieniu szukanie najechaniem
// od środka na zewnątrz, w promieniu 80 px (decyzja Ani 10.12.2026). Trafienie liczy się tylko, gdy tytuł okienka
// to „Belchatow power station” – inne obiekty po drodze są pomijane. Znaleziony punkt trafia do logu.
// Gdy i to chybi – czytelny komunikat (kadr startowy się zmienił → zmierzyć punkt na nowo).
const PROMIEN_SZUKANIA = 80;
const KROK_SZUKANIA = 6;
const OKIENKO_GEM_PUNKT = { '/mapa/': { x: 804, y: 525 }, '/en/map/': { x: 802, y: 509 } };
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
    await strona.goto(`${BAZA}${sciezka}`, { waitUntil: 'networkidle' });
    await strona.waitForFunction(() => document.querySelector('canvas.maplibregl-canvas'), null, { timeout: 15_000 });
    await strona.waitForTimeout(2500);
    const start = OKIENKO_GEM_PUNKT[sciezka];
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
      bledy.push(`nie trafiono w elektrownię Bełchatów w promieniu ${PROMIEN_SZUKANIA} px od (${start.x}, ${start.y}) – kadr startowy się zmienił? zmierz punkt na nowo (OKIENKO_GEM_PUNKT)`);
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
      console.log(`${znak} ${widok.nazwa.padEnd(8)} ${sciezka}${MAPY.has(sciezka) && !bledy.length ? '  (mapa, 3 przyciski okien i wyszukiwarka MW)' : ''}`);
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
      console.log(`${bledy.length ? '✗' : '✓'} kalend.  ${sciezka} ${viewport.width}×${viewport.height}  (11 wpisów, ramka przesunięć, dane po otwarciu)`);
      for (const b of bledy) console.log(`    ${b}`);
      if (bledy.length) czerwone++;
    }
  }
  for (const sciezka of ['/mapa/', '/en/map/']) {
    const przebiegi = [
      ...BRAK_WIDOKI.map((v) => [v, 'brak', 'brak linii i GEM → komunikat, ✕, 6 pól z dopiskiem']),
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
    const { bledy, punkt } = await sprawdzOkienkoGem(przegladarka, sciezka);
    const gdzie = punkt ? `Bełchatów w (${punkt.x}, ${punkt.y})` : 'Bełchatów nieznaleziony';
    console.log(`${bledy.length ? '✗' : '✓'} okienko  ${sciezka} 1440×900  (${gdzie}; właściciel, lata, GEM.wiki, 320 px)`);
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
  STRONY.length * WIDOKI.length + 2 * OPIS_WIDOKI.length + 2 * (KALK_WIDOKI.length + 1) + 2 * KAL_WIDOKI.length + 2 * (BRAK_WIDOKI.length + 2 * STARE_WIDOKI.length) + 2;
if (czerwone) {
  console.error(`\nPrzeglądarka: ${czerwone} z ${SPRAWDZEN} sprawdzeń z błędem.`);
  process.exit(1);
}
console.log(`\nPrzeglądarka: ${SPRAWDZEN} sprawdzeń bez błędu.`);
