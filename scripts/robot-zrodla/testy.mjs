// Robot źródeł – testy (bez sieci). Uruchom: node --test scripts/robot-zrodla/testy.mjs (także w npm run sprawdz
// i w workflow przed każdym przebiegiem robota).
// Próbki w proby/: eli-zmiany.json – prawdziwe akty z /eli/changes/acts (odczyt 2.12.2026, wybrane pola),
// me-lista.html – fragment strony aktualności ME (odczyt 2.12.2026, 4 wpisy, bez obrazków);
// od 18.12.2026 (PEJ, OSGE, PAA – odczyt 18.12.2026): pej-posty.json – 6 wpisów z API PEJ (lang=pl; date, modified, link,
// title), osge-feed.xml – nagłówek kanału RSS OSGE i 4 wpisy (treść wpisów usunięta), paa-lista.html – fragment listy
// aktualności PAA (8 wpisów, bez obrazków i wstępów).
// Tytuły „musi przejść / nie może przejść” – prawdziwe tytuły z tych odczytów; wyjątki są opisane przy nich.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ocen, HASLA_ELI, POMIJAJ, CALE_ZRODLA } from './filtr.mjs';
import { utworzPobieranie, BladZrodla, USER_AGENT, HOSTY } from './pobierz.mjs';
import { czytajListeGov, czytajPostyPej, czytajRssOsge, czasWarszawa, odKiedy, odkoduj } from './zrodla.mjs';
import { przebieg, nowyStan, podsumowanie, bezpiecznie } from './robot.mjs';
import { zapiszDziennik, doZgloszenia, NAGLOWEK, tytulIssue, trzebaZapisac, stanBezGodzin } from './zapisz.mjs';

const TU = fileURLToPath(new URL('.', import.meta.url));
const REPO = join(TU, '..', '..');
const proba = (plik) => readFileSync(join(TU, 'proby', plik), 'utf-8');
const ELI = JSON.parse(proba('eli-zmiany.json'));
const ME_HTML = proba('me-lista.html');
const PEJ_POSTY = JSON.parse(proba('pej-posty.json'));
const OSGE_XML = proba('osge-feed.xml');
const PAA_HTML = proba('paa-lista.html');
const TERAZ_J = new Date('2026-12-18T04:23:00Z'); // dzień odczytu próbek PEJ, OSGE, PAA
const TERAZ = new Date('2026-12-02T04:23:00Z');
const akt = (id) => ELI.items.find((a) => a.ELI === id);
const ocenAkt = (a) => ocen({ zrodlo: 'eli', tytul: a.title, hasla: [...(a.keywords ?? []), ...(a.keywordsNames ?? [])], wydawcy: a.releasedBy ?? [] });

// ── Filtr ─────────────────────────────────────────────────────────────────────────────────────────────

test('filtr ELI: musi przejść (prawdziwe akty, odczyt 2.12.2026)', () => {
  const kogeneracja = ocenAkt(akt('DU/2026/1577')); // stawka opłaty kogeneracyjnej 2027
  assert.equal(kogeneracja.wynik, 'tak');
  assert.match(kogeneracja.filtr, /hasło ELI: energetyka/);
  assert.match(kogeneracja.filtr, /wydawca: MIN\. ENERGII/);
  assert.match(kogeneracja.filtr, /tytuł: .*kogenerac/);
  assert.equal(ocenAkt(akt('DU/2026/1557')).wynik, 'tak'); // tekst jednolity ustawy o promowaniu energii z OZE
  assert.equal(ocenAkt(akt('DU/2026/1584')).wynik, 'tak'); // wsparcie sektorów energochłonnych
  assert.equal(ocenAkt(akt('DU/2025/498')).wynik, 'tak'); // stary akt energetyczny (status „zmiana”)
});

test('filtr ELI: ceny paliw – pominięte (do dziennika z wynikiem „pominięte: ceny paliw”)', () => {
  assert.deepEqual(ocenAkt(akt('MP/2026/1194')), { wynik: 'pominiete', filtr: 'pominięte: ceny paliw' });
});

test('filtr ELI: nie może przejść', () => {
  for (const id of ['DU/2026/1556', 'MP/2026/1185', 'MP/2026/1191']) assert.equal(ocenAkt(akt(id)).wynik, 'nie', id);
});

test('filtr po tytule (zapas, gdy akt nie ma haseł – tak było z 2 z 45 świeżych aktów 2.12.2026)', () => {
  const tytul = (t) => ocen({ zrodlo: 'sejm-api', tytul: t }).wynik;
  // musi przejść – prawdziwe tytuły aktów ELI, tu bez haseł
  assert.equal(tytul('Rozporządzenie Ministra Energii z dnia 27 listopada 2026 r. w sprawie wysokości stawki opłaty kogeneracyjnej na rok 2027'), 'tak');
  assert.equal(tytul('Ustawa z dnia 5 listopada 2026 r. o wsparciu przedsiębiorców sektorów energochłonnych z tytułu ponoszenia kosztów energii elektrycznej'), 'tak');
  // musi przejść – przykłady testowe rdzeni (nie z API)
  for (const t of ['projekt ustawy o zmianie ustawy – Prawo energetyczne', 'o rynku mocy', 'o morskich farmach wiatrowych',
    'o przyłączaniu instalacji OZE', 'o elektromobilności i paliwach alternatywnych', 'o wodorze', 'o sieciach elektroenergetycznych',
    'o systemach ciepłowniczych', 'o gazociągach przesyłowych', 'o magazynach energii elektrycznej']) {
    assert.equal(tytul(t), 'tak', t);
  }
  // nie może przejść – prawdziwe tytuły (Sejm i ELI, 2.12.2026) i pułapki rdzeni
  for (const t of ['Ustawa z dnia 22 października 2026 r. o asystencji osobistej osób z niepełnosprawnościami',
    'Rozporządzenie Ministra Sprawiedliwości z dnia 17 listopada 2026 r. zmieniające rozporządzenie w sprawie przeprowadzania egzaminu adwokackiego',
    'Uchwała Sejmu Rzeczypospolitej Polskiej z dnia 19 listopada 2026 r. w sprawie upamiętnienia Mieczysława Jałowieckiego w 150. rocznicę urodzin',
    'o gazecie urzędowej', 'Kodeks karny', 'o ozdobach choinkowych', 'o farmaceutach', 'o morskich portach']) {
    assert.equal(tytul(t), 'nie', t);
  }
});

test('filtr ME: wszystko energetyczne, ceny paliw pominięte', () => {
  assert.equal(ocen({ zrodlo: 'me-aktualnosci', tytul: 'Maksymalna cena detaliczna paliw obowiązująca 3 grudnia 2026 r.' }).filtr, 'pominięte: ceny paliw');
  assert.deepEqual(ocen({ zrodlo: 'me-aktualnosci', tytul: 'Polska wzmacnia bezpieczeństwo energetyczne regionu. Zakończył się 7. szczyt P-TEC' }),
    { wynik: 'tak', filtr: 'źródło: Ministerstwo Energii' });
});

test('filtr: 27 haseł ELI, a wzorce „pomijaj” = odczyt.pomijaj w zrodla/katalog.json', () => {
  assert.equal(HASLA_ELI.length, 27);
  assert.equal(new Set(HASLA_ELI).size, 27);
  const karty = JSON.parse(readFileSync(join(REPO, 'zrodla', 'katalog.json'), 'utf-8')).zrodla;
  for (const [id, wzorce] of Object.entries(POMIJAJ)) {
    const karta = karty.find((k) => k.id === id);
    assert.ok(karta, `brak karty ${id}`);
    assert.deepEqual(wzorce.map((w) => w.wzor), karta.odczyt.pomijaj, `${id}: pomijaj w filtrze ≠ w katalogu`);
    assert.equal(karta.odczyt.skrypt, 'scripts/robot-zrodla/robot.mjs', `${id}: odczyt.skrypt`);
  }
});

// ── Ministerstwo Energii: odczyt strony ──────────────────────────────────────────────────────────────

test('ME: odczyt spisu z próbki – data, tytuł, pełny link', () => {
  const lista = czytajListeGov(ME_HTML);
  assert.equal(lista.length, 4);
  assert.deepEqual(lista[0], {
    data: '2026-12-02',
    tytul: 'Maksymalna cena detaliczna paliw obowiązująca 3 grudnia 2026 r.',
    link: 'https://www.gov.pl/web/energia/maksymalna-cena-detaliczna-paliw-obowiazujaca-3-grudnia-2026-r',
  });
  assert.equal(lista[2].tytul, 'Zespół do spraw wydobycia węgla kamiennego i brunatnego powołany przez Ministra Energii');
});

test('ME: zmieniony wygląd albo pusta strona → „nie mogę odczytać”, bez zgadywania', () => {
  assert.throws(() => czytajListeGov(ME_HTML.replaceAll('class="date"', 'class="data-wpisu"')), BladZrodla);
  assert.throws(() => czytajListeGov(ME_HTML.replaceAll('class="title"', 'class="naglowek"')), BladZrodla);
  assert.throws(() => czytajListeGov(ME_HTML.replace('02.12.2026', '2 grudnia 2026')), BladZrodla);
  assert.throws(() => czytajListeGov(ME_HTML.replace('art-prev', 'lista-wpisow')), /wygląd strony/);
  assert.throws(() => czytajListeGov('<div class="art-prev"><ul></ul></div>'), /pusty/);
});

test('ME: encje HTML w tytule odkodowane do zwykłego tekstu', () => {
  assert.equal(odkoduj(' Minister &quot;Energii&quot; &amp; URE &#8211; spotkanie&nbsp;'), 'Minister "Energii" & URE – spotkanie');
});

// ── Pobieranie: hosty, przekierowania, limity, User-Agent ──────────────────────────────────────────────

const odpowiedz = (cialo, { status = 200, naglowki = {} } = {}) =>
  new Response(typeof cialo === 'string' ? cialo : JSON.stringify(cialo), { status, headers: naglowki });

test('pobieranie: tylko api.sejm.gov.pl, www.gov.pl, pej.pl i osge.com, https, także po przekierowaniu (bez łączenia z obcym)', async () => {
  assert.deepEqual([...HOSTY].sort(), ['api.sejm.gov.pl', 'osge.com', 'pej.pl', 'www.gov.pl']);
  // dokładnie te nazwy – bez „www.”, innych poddomen i podobnych nazw
  const nic = utworzPobieranie({ przerwaMs: 0, fetch: async () => assert.fail('połączenie z hostem spoza listy') });
  for (const zly of ['https://www.pej.pl/', 'https://www.osge.com/feed/', 'https://pej.pl.zly.example/', 'https://zlypej.pl/', 'https://api.pej.pl/']) {
    await assert.rejects(nic(zly, 'json'), /host spoza listy/, zly);
  }
  await assert.rejects(nic('http://osge.com/feed/', 'xml'), /nie https/);
  const odwiedzone = [];
  const fetch = async (url) => {
    odwiedzone.push(url.hostname);
    return odpowiedz('', { status: 302, naglowki: { location: 'https://obcy.example/x' } });
  };
  const pobierz = utworzPobieranie({ fetch, przerwaMs: 0 });
  await assert.rejects(pobierz('https://api.sejm.gov.pl/eli/changes/acts', 'json'), /host spoza listy: obcy\.example/);
  assert.deepEqual(odwiedzone, ['api.sejm.gov.pl']);
  await assert.rejects(pobierz('https://example.com/', 'json'), /host spoza listy/);
  await assert.rejects(pobierz('http://www.gov.pl/web/energia/aktualnosci', 'html'), /nie https/);
});

test('pobieranie: User-Agent SOURCE z adresem strony, redirect ręczny, kod HTTP i zły JSON → błąd', async () => {
  assert.equal(USER_AGENT, 'SOURCE-robot/0.1 (+https://energysourcemap.com)');
  let opcje;
  const pobierz = utworzPobieranie({ przerwaMs: 0, fetch: async (url, o) => { opcje = o; return odpowiedz({ ok: 1 }); } });
  assert.deepEqual(await pobierz('https://api.sejm.gov.pl/sejm/term10/processes', 'json'), { ok: 1 });
  assert.equal(opcje.headers['User-Agent'], USER_AGENT);
  assert.equal(opcje.redirect, 'manual');
  const zly = utworzPobieranie({ przerwaMs: 0, fetch: async () => odpowiedz('<html>', { status: 200 }) });
  await assert.rejects(zly('https://api.sejm.gov.pl/eli/changes/acts', 'json'), /niepoprawny JSON/);
  const blad = utworzPobieranie({ przerwaMs: 0, fetch: async () => odpowiedz('x', { status: 503 }) });
  await assert.rejects(blad('https://www.gov.pl/web/energia/aktualnosci', 'html'), /HTTP 503/);
  const siec = utworzPobieranie({ przerwaMs: 0, fetch: async () => { throw new TypeError('fetch failed'); } });
  await assert.rejects(siec('https://www.gov.pl/web/energia/aktualnosci', 'html'), /błąd połączenia/);
});

test('pobieranie: odpowiedź ponad limit (HTML 2 MB) → błąd', async () => {
  const duzy = 'x'.repeat(2 * 1024 * 1024 + 1);
  const pobierz = utworzPobieranie({ przerwaMs: 0, fetch: async () => odpowiedz(duzy) });
  await assert.rejects(pobierz('https://www.gov.pl/web/energia/aktualnosci', 'html'), /większa niż 2 MB/);
});

test('pobieranie: RSS (xml) – nagłówek Accept dla RSS, tekst bez parsowania, limit 1 MB', async () => {
  let opcje;
  const pobierz = utworzPobieranie({ przerwaMs: 0, fetch: async (url, o) => { opcje = o; return odpowiedz(OSGE_XML); } });
  assert.equal(await pobierz('https://osge.com/feed/', 'xml'), OSGE_XML);
  assert.equal(opcje.headers.Accept, 'application/rss+xml, application/xml');
  const duzy = utworzPobieranie({ przerwaMs: 0, fetch: async () => odpowiedz('x'.repeat(1024 * 1024 + 1)) });
  await assert.rejects(duzy('https://osge.com/feed/', 'xml'), /większa niż 1 MB/);
});

// ── PEJ (API WordPressa), OSGE (RSS), PAA (lista gov.pl): odczyt z próbek ──────────────────────────────

test('PEJ: odczyt z próbki API – data, tytuł, link do polskich aktualności', () => {
  const lista = czytajPostyPej(PEJ_POSTY);
  assert.equal(lista.length, 6);
  assert.deepEqual(lista[2], {
    data: '2026-12-03',
    tytul: 'Droga Jackowo–Kurowo zamknięta do 8 grudnia',
    link: 'https://pej.pl/dla-mediow/aktualnosc/droga-jackowo-kurowo-zamknieta-do-8-grudnia/',
  });
  for (const w of lista) assert.deepEqual(Object.keys(w), ['data', 'tytul', 'link']);
});

test('PEJ: encje i znaczniki w tytule → zwykły tekst', () => {
  const posty = structuredClone(PEJ_POSTY);
  posty[0].title.rendered = 'PEJ &#8211; <em>umowa</em> &amp; list';
  assert.equal(czytajPostyPej(posty)[0].tytul, 'PEJ – umowa & list');
});

test('PEJ: wpis angielski, brak pola, nie lista, pusta lista → „nie mogę odczytać”, bez zgadywania', () => {
  const zmien = (f) => { const p = structuredClone(PEJ_POSTY); f(p); return p; };
  assert.throws(() => czytajPostyPej(zmien((p) => { p[1].link = 'https://pej.pl/en/press-center/news/x/'; })), /spoza polskich aktualności/);
  assert.throws(() => czytajPostyPej(zmien((p) => { delete p[0].date; })), /wpis 1: brak daty/);
  assert.throws(() => czytajPostyPej(zmien((p) => { p[3].title.rendered = '  '; })), /wpis 4/);
  assert.throws(() => czytajPostyPej({ code: 'rest_no_route' }), /nie jest listą/);
  assert.throws(() => czytajPostyPej([]), /pustą listę/);
});

test('OSGE: odczyt RSS z próbki – tylko tytuł, link i dzień (czas Warszawy)', () => {
  const lista = czytajRssOsge(OSGE_XML);
  assert.equal(lista.length, 4);
  assert.deepEqual(lista[0], {
    data: '2026-11-27',
    tytul: 'OSGE i Miasto Łódź z porozumieniem w sprawie małych reaktorów modułowych',
    link: 'https://osge.com/osge-i-miasto-lodz-z-porozumieniem-w-sprawie-malych-reaktorow-modulowych/',
  });
  assert.equal(lista[2].tytul, 'Odkryj świat SMR podczas Nocy Wieżowców 2026 w Warszawie'); // spacja na końcu usunięta
  // 23:30 UTC 30 listopada = 1 grudnia w Warszawie
  const pozno = OSGE_XML.replace('Fri, 27 Nov 2026 11:00:00 +0000', 'Mon, 30 Nov 2026 23:30:00 +0000');
  assert.equal(czytajRssOsge(pozno)[0].data, '2026-12-01');
});

test('OSGE: treść wpisu (description, content:encoded) nie jest czytana – nawet gdy udaje tytuł i link', () => {
  const pulapka = '<![CDATA[<title>PUŁAPKA</title><link>https://zly.example/</link><pubDate>Mon, 01 Jan 2024 00:00:00 +0000</pubDate>]]>';
  const xml = OSGE_XML.replace('<content:encoded><![CDATA[(treść usunięta w próbce)]]>', `<content:encoded>${pulapka}`)
    .replace('<description><![CDATA[(treść usunięta w próbce)]]>', `<description>${pulapka}`);
  assert.deepEqual(czytajRssOsge(xml), czytajRssOsge(OSGE_XML));
  // bez prawdziwego tytułu – błąd, a nie tytuł z treści
  const bezTytulu = xml.replace('<title>OSGE i Miasto Łódź z porozumieniem w sprawie małych reaktorów modułowych</title>', '');
  assert.throws(() => czytajRssOsge(bezTytulu), /wpis 1: brak tytułu/);
});

test('OSGE: link /en/ albo obcy, brak pubDate, nie RSS, bez wpisów → „nie mogę odczytać”', () => {
  assert.throws(() => czytajRssOsge(OSGE_XML.replace('<link>https://osge.com/odkryj', '<link>https://osge.com/en/odkryj')), /wpis 3: link spoza polskiej części/);
  assert.throws(() => czytajRssOsge(OSGE_XML.replace('<link>https://osge.com/odkryj', '<link>https://zly.example/odkryj')), /link spoza/);
  assert.throws(() => czytajRssOsge(OSGE_XML.replace('<pubDate>Thu, 22 Oct 2026 07:46:32 +0000</pubDate>', '')), /wpis 2: .*pubDate/);
  assert.throws(() => czytajRssOsge('<html><body>Strona</body></html>'), /to nie jest kanał RSS/);
  assert.throws(() => czytajRssOsge(OSGE_XML.split('<item>')[0] + '</channel></rss>'), /bez wpisów/);
});

test('PAA: odczyt listy gov.pl z próbki – ten sam odczyt co ME', () => {
  const lista = czytajListeGov(PAA_HTML);
  assert.equal(lista.length, 8);
  assert.deepEqual(lista[0], {
    data: '2026-12-17',
    tytul: 'Rozwój monitoringu radiacyjnego – kolejne stacje w sieci',
    link: 'https://www.gov.pl/web/paa/rozwoj-monitoringu-radiacyjnego--kolejne-stacje-w-sieci',
  });
  assert.throws(() => czytajListeGov(PAA_HTML.replaceAll('class="date"', 'class="data-wpisu"')), BladZrodla);
});

test('filtr PEJ, OSGE, PAA: całe źródła; „pomijaj” wariant B (decyzja Ani 18.12.2026) – prawdziwe tytuły z 18.12.2026', () => {
  assert.deepEqual(Object.keys(CALE_ZRODLA).sort(), ['me-aktualnosci', 'osge-aktualnosci', 'paa-aktualnosci', 'pej-aktualnosci']);
  const o = (zrodlo, tytul) => ocen({ zrodlo, tytul });
  for (const t of ['Droga Jackowo–Kurowo zamknięta do 8 grudnia', 'Tymczasowe zamknięcie drogi Jackowo-Kurowo w związku z modernizacją',
    'Czasowe zamknięcie Drogi Pożarowej nr 7']) {
    assert.deepEqual(o('pej-aktualnosci', t), { wynik: 'pominiete', filtr: 'pominięte: utrudnienia drogowe' }, t);
  }
  for (const t of ['9 grudnia możliwe utrudnienia w dostępie do mapy sytuacji radiacyjnej', '7 grudnia możliwe utrudnienia w dostępie do mapy sytuacji radiacyjnej']) {
    assert.deepEqual(o('paa-aktualnosci', t), { wynik: 'pominiete', filtr: 'pominięte: przerwa w mapie sytuacji radiacyjnej' }, t);
  }
  // zostają – wariant B bez dodatkowych wzorców (także sprawy lokalne PEJ)
  for (const t of ['Tymczasowe zamknięcie odcinka drogi Jackowo – droga pożarowa nr 7', 'Nowy, bezpieczniejszy przystanek autobusowy w Jackowie',
    'PEJ podpisały z gminą Choczewo umowę na nową drogę ze Słajszewa na plażę', 'Decyzja środowiskowa dla MOLF wydana — kolejny etap przygotowań do budowy infrastruktury hydrotechnicznej']) {
    assert.deepEqual(o('pej-aktualnosci', t), { wynik: 'tak', filtr: 'źródło: Polskie Elektrownie Jądrowe' }, t);
  }
  assert.deepEqual(o('osge-aktualnosci', 'OSGE i Miasto Łódź z porozumieniem w sprawie małych reaktorów modułowych'), { wynik: 'tak', filtr: 'źródło: Orlen Synthos Green Energy' });
  assert.deepEqual(o('paa-aktualnosci', 'Prezes PAA zastępcą szefa międzynarodowej misji MAEA w Jordanii'), { wynik: 'tak', filtr: 'źródło: Państwowa Agencja Atomistyki' });
  // zamknięcie drogi w innym źródle – bez pomijania (wzorce są osobne dla każdego źródła)
  assert.equal(o('osge-aktualnosci', 'Czasowe zamknięcie drogi').wynik, 'tak');
});

// ── Przebieg: Sejm, ELI, ME razem (udawane odpowiedzi) ─────────────────────────────────────────────────

// Sejm: przykłady testowe (nie z API) – numery T1, T2; strona 2 pusta = koniec.
const SEJM_STRONA_1 = [
  { number: 'T1', title: 'PRZYKŁAD TESTOWY: Rządowy projekt ustawy o zmianie ustawy – Prawo energetyczne', changeDate: '2026-12-01T15:00:00', processStartDate: '2026-11-28' },
  { number: 'T2', title: 'PRZYKŁAD TESTOWY: Poselski projekt ustawy o asystencji osobistej', changeDate: '2026-11-30T10:14:13', processStartDate: '2024-02-23' },
];

function udawanySerwer({ sejm = [SEJM_STRONA_1, []], eli = ELI, me = ME_HTML, pej = [PEJ_POSTY], osge = OSGE_XML, paa = PAA_HTML, zepsute = [] } = {}) {
  const zapytania = [];
  const fetch = async (url) => {
    zapytania.push(url.pathname + url.search);
    if (zepsute.some((p) => url.pathname.startsWith(p))) return odpowiedz('awaria', { status: 500 });
    if (url.hostname === 'pej.pl' && url.pathname === '/wp-json/wp/v2/posts') return odpowiedz(pej[Number(url.searchParams.get('page')) - 1] ?? []);
    if (url.hostname === 'osge.com' && url.pathname === '/feed/') return odpowiedz(osge);
    if (url.pathname === '/web/paa/aktualnosci2') return odpowiedz(paa);
    if (zepsute.some((p) => url.pathname.startsWith(p))) return odpowiedz('awaria', { status: 500 });
    if (url.pathname.startsWith('/sejm/term10/processes')) {
      const offset = Number(url.searchParams.get('offset'));
      return odpowiedz(sejm[offset / 50] ?? []);
    }
    if (url.pathname === '/eli/changes/acts') return odpowiedz(Number(url.searchParams.get('offset')) ? { items: [] } : eli);
    if (url.pathname === '/web/energia/aktualnosci') return odpowiedz(me);
    return odpowiedz('nie ma', { status: 404 });
  };
  return { pobierz: utworzPobieranie({ fetch, przerwaMs: 0 }), zapytania };
}

test('przebieg: pierwszy raz – wpisy z 6 źródeł (szczegóły Sejmu, ELI i ME), status nowy/zmiana, filtr, stan', async () => {
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz });
  assert.deepEqual(w.zrodla.map((r) => r.id), ['sejm-api', 'eli', 'me-aktualnosci', 'pej-aktualnosci', 'osge-aktualnosci', 'paa-aktualnosci']);
  assert.deepEqual(w.zrodla.map((r) => r.stan), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
  // Sejm: od 7 dni wstecz (czas Warszawy), strony aż do pustej listy
  assert.ok(zapytania[0].includes('modifiedSince=2026-11-25T05:23:00'), zapytania[0]);
  assert.ok(zapytania.some((z) => z.includes('/processes?') && z.includes('offset=50')), 'brak zapytania o 2. stronę Sejmu');
  const sejm = w.wpisy.filter((x) => x.zrodlo === 'sejm-api');
  assert.deepEqual(sejm.map((x) => [x.tytul.slice(0, 40), x.status]), [['PRZYKŁAD TESTOWY: Rządowy projekt ustawy', 'nowy']]);
  assert.equal(sejm[0].link, 'https://api.sejm.gov.pl/sejm/term10/processes/T1');
  // ELI: świeże energetyczne „nowy”, stary akt „zmiana”, ceny paliw „pominięte”, reszta tylko liczona
  const eli = Object.fromEntries(w.wpisy.filter((x) => x.zrodlo === 'eli').map((x) => [x.link.split('/acts/')[1], x]));
  assert.equal(eli['DU/2026/1577'].status, 'nowy');
  assert.equal(eli['DU/2025/498'].status, 'zmiana');
  assert.equal(eli['MP/2026/1194'].filtr, 'pominięte: ceny paliw');
  assert.equal(eli['DU/2026/1556'], undefined);
  assert.equal(w.zrodla[1].odrzucone, 3);
  // ME: pierwszy raz tylko ostatnie 7 dni (od 25.11) – 2 wpisy (ceny paliw, pominięte); 2 wpisy z 23.11 tylko zapamiętane
  const me = w.wpisy.filter((x) => x.zrodlo === 'me-aktualnosci');
  assert.deepEqual(me.map((x) => [x.data, x.filtr]), [['2026-12-02', 'pominięte: ceny paliw'], ['2026-12-01', 'pominięte: ceny paliw']]);
  assert.equal(Object.keys(w.stan.zrodla['me-aktualnosci'].widziane).length, 4);
  assert.ok(!zapytania.some((z) => z.startsWith('/web/energia/') && z.includes('page=2')), 'pierwszy raz: strona 1 ME sięga dalej niż 7 dni – bez strony 2');
  // Dziennik: tylko 6 pól, bez treści dokumentów
  for (const x of w.wpisy) assert.deepEqual(Object.keys(x), ['data', 'zrodlo', 'tytul', 'link', 'status', 'filtr']);
  // Stan: ostatnio widziana zmiana = najnowsza changeDate
  assert.equal(w.stan.zrodla['sejm-api'].ostatnio_widziany, '2026-12-01T15:00:00');
  assert.equal(w.stan.zrodla['me-aktualnosci'].ostatnio_widziany, '2026-12-02');
});

test('przebieg PEJ, OSGE, PAA: pierwszy raz (18.12.2026) – po jednym zapytaniu, lang=pl i 3 pola, starsze niż 7 dni tylko zapamiętane', async () => {
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan: null, teraz: TERAZ_J, pobierz });
  assert.deepEqual(w.zrodla.slice(3).map((r) => [r.id, r.stan]), [['pej-aktualnosci', 'ok'], ['osge-aktualnosci', 'ok'], ['paa-aktualnosci', 'ok']]);
  assert.deepEqual(zapytania.filter((z) => z.startsWith('/wp-json/')), ['/wp-json/wp/v2/posts?lang=pl&per_page=20&page=1&orderby=date&order=desc&_fields=date,link,title']);
  assert.deepEqual(zapytania.filter((z) => z === '/feed/'), ['/feed/']);
  assert.deepEqual(zapytania.filter((z) => z.startsWith('/web/paa/')), ['/web/paa/aktualnosci2']);
  const zrodlo = (id) => w.wpisy.filter((x) => x.zrodlo === id).map((x) => [x.data, x.status, x.filtr]);
  assert.deepEqual(zrodlo('pej-aktualnosci'), [['2026-12-15', 'nowy', 'źródło: Polskie Elektrownie Jądrowe']]);
  assert.deepEqual(zrodlo('osge-aktualnosci'), []); // najnowszy wpis OSGE z 27.11 – tylko zapamiętany
  assert.deepEqual(zrodlo('paa-aktualnosci'), [['2026-12-17', 'nowy', 'źródło: Państwowa Agencja Atomistyki'], ['2026-12-11', 'nowy', 'źródło: Państwowa Agencja Atomistyki']]);
  assert.deepEqual(['pej-aktualnosci', 'osge-aktualnosci', 'paa-aktualnosci'].map((id) => Object.keys(w.stan.zrodla[id].widziane).length), [6, 4, 8]);
  assert.equal(w.stan.zrodla['osge-aktualnosci'].ostatnio_widziany, '2026-11-27');
  for (const x of w.wpisy) assert.deepEqual(Object.keys(x), ['data', 'zrodlo', 'tytul', 'link', 'status', 'filtr']);
  // drugi raz te same dane → nic nowego
  const drugi = await przebieg({ stan: w.stan, teraz: new Date('2026-12-18T09:53:00Z'), pobierz: udawanySerwer().pobierz });
  assert.equal(drugi.wpisy.filter((x) => ['pej-aktualnosci', 'osge-aktualnosci', 'paa-aktualnosci'].includes(x.zrodlo)).length, 0);
});

test('przebieg PEJ i PAA, nie pierwszy raz: „pomijaj” (wariant B) – do dziennika jako „pominięte: …”; powtórzone adresy raz', async () => {
  const stan = nowyStan();
  for (const id of ['pej-aktualnosci', 'paa-aktualnosci']) stan.zrodla[id].ostatnio_widziany = '2026-11-20';
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan, teraz: TERAZ_J, pobierz });
  const pominiete = w.wpisy.filter((x) => x.zrodlo.endsWith('-aktualnosci') && x.zrodlo !== 'me-aktualnosci' && x.filtr.startsWith('pominięte')).map((x) => [x.zrodlo, x.tytul]);
  assert.deepEqual(pominiete, [
    ['pej-aktualnosci', 'Droga Jackowo–Kurowo zamknięta do 8 grudnia'],
    ['paa-aktualnosci', '9 grudnia możliwe utrudnienia w dostępie do mapy sytuacji radiacyjnej'],
    ['paa-aktualnosci', '7 grudnia możliwe utrudnienia w dostępie do mapy sytuacji radiacyjnej'],
  ]);
  assert.equal(w.wpisy.filter((x) => x.zrodlo === 'pej-aktualnosci').length, 6);
  // PEJ: 6 wpisów (mniej niż 20) – ostatnia strona, bez pytania o stronę 2
  assert.equal(zapytania.filter((z) => z.startsWith('/wp-json/')).length, 1);
  // PAA: cała strona nowa → strony 2 i 3 (w próbce te same wpisy – wpisane raz), nigdy 4
  assert.deepEqual(zapytania.filter((z) => z.startsWith('/web/paa/')), ['/web/paa/aktualnosci2', '/web/paa/aktualnosci2?page=2&size=10', '/web/paa/aktualnosci2?page=3&size=10']);
  assert.equal(w.wpisy.filter((x) => x.zrodlo === 'paa-aktualnosci').length, 8);
});

test('przebieg PEJ: pełne strony samych nowych wpisów → strony 2 i 3, nigdy 4', async () => {
  const strona = (n) => Array.from({ length: 20 }, (_, i) => ({
    date: '2026-12-17T10:00:00', link: `https://pej.pl/dla-mediow/aktualnosc/przyklad-testowy-${n}-${i}/`, title: { rendered: `PRZYKŁAD TESTOWY ${n}.${i}` },
  }));
  const stan = nowyStan();
  stan.zrodla['pej-aktualnosci'].ostatnio_widziany = '2026-11-20';
  const { pobierz, zapytania } = udawanySerwer({ pej: [strona(1), strona(2), strona(3), strona(4)] });
  const w = await przebieg({ stan, teraz: TERAZ_J, pobierz });
  assert.deepEqual(zapytania.filter((z) => z.startsWith('/wp-json/')).map((z) => new URLSearchParams(z.split('?')[1]).get('page')), ['1', '2', '3']);
  assert.equal(w.wpisy.filter((x) => x.zrodlo === 'pej-aktualnosci').length, 60);
});

test('przebieg: PEJ oddaje wpis angielski, OSGE – awaria → tylko te źródła „nie mogę odczytać”, bez częściowych wpisów; reszta działa', async () => {
  const pej = structuredClone(PEJ_POSTY);
  pej[4].link = 'https://pej.pl/en/press-center/news/przyklad-testowy/';
  const w = await przebieg({ stan: null, teraz: TERAZ_J, pobierz: udawanySerwer({ pej: [pej], zepsute: ['/feed/'] }).pobierz });
  const stany = Object.fromEntries(w.zrodla.map((r) => [r.id, r.stan]));
  assert.deepEqual(stany, { 'sejm-api': 'ok', eli: 'ok', 'me-aktualnosci': 'ok', 'pej-aktualnosci': 'blad', 'osge-aktualnosci': 'blad', 'paa-aktualnosci': 'ok' });
  assert.match(w.stan.zrodla['pej-aktualnosci'].ostatni_blad.komunikat, /^nie mogę odczytać: wpis 5: link spoza polskich aktualności PEJ/);
  assert.match(w.stan.zrodla['osge-aktualnosci'].ostatni_blad.komunikat, /^nie mogę odczytać: HTTP 500 \(\/feed\/\)/);
  assert.equal(w.wpisy.filter((x) => ['pej-aktualnosci', 'osge-aktualnosci'].includes(x.zrodlo)).length, 0);
  assert.deepEqual(w.stan.zrodla['pej-aktualnosci'].widziane, {});
});

test('przebieg: drugi raz te same dane → nic nowego (powtórki po kluczu zmiany)', async () => {
  const pierwszy = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const { pobierz, zapytania } = udawanySerwer();
  const drugi = await przebieg({ stan: pierwszy.stan, teraz: new Date('2026-12-03T04:23:00Z'), pobierz });
  assert.equal(drugi.wpisy.length, 0);
  assert.ok(zapytania[0].includes('modifiedSince=2026-11-30T15:00:00'), `zapas 1 dnia: ${zapytania[0]}`);
});

test('przebieg ME: wszystkie wpisy na stronie nowe → strona 2, potem 3, nigdy 4; powtórzony adres wpisany raz', async () => {
  const stan = nowyStan();
  stan.zrodla['me-aktualnosci'].ostatnio_widziany = '2026-11-01';
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan, teraz: TERAZ, pobierz });
  const me = zapytania.filter((z) => z.startsWith('/web/energia/aktualnosci'));
  assert.deepEqual(me, ['/web/energia/aktualnosci', '/web/energia/aktualnosci?page=2&size=10', '/web/energia/aktualnosci?page=3&size=10']);
  assert.equal(w.wpisy.filter((x) => x.zrodlo === 'me-aktualnosci').length, 4);
});

test('przebieg: błąd źródła → „nie mogę odczytać”, data nie przesunięta, licznik rośnie, inne źródła działają', async () => {
  const pierwszy = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const przed = pierwszy.stan.zrodla.eli;
  const zly = { pobierz: udawanySerwer({ zepsute: ['/eli/'] }).pobierz };
  const a = await przebieg({ stan: pierwszy.stan, teraz: new Date('2026-12-03T04:23:00Z'), ...zly });
  const b = await przebieg({ stan: a.stan, teraz: new Date('2026-12-04T04:23:00Z'), ...zly });
  for (const [w, n] of [[a, 1], [b, 2]]) {
    const eli = w.stan.zrodla.eli;
    assert.equal(eli.ostatnio_widziany, przed.ostatnio_widziany);
    assert.deepEqual(eli.widziane, przed.widziane);
    assert.equal(eli.bledy_z_rzedu, n);
    assert.match(eli.ostatni_blad.komunikat, /^nie mogę odczytać: HTTP 500/);
    assert.equal(w.zrodla[0].stan, 'ok');
    assert.equal(w.zrodla[2].stan, 'ok');
  }
  // Źródło wraca → licznik zerowany
  const c = await przebieg({ stan: b.stan, teraz: new Date('2026-12-05T04:23:00Z'), pobierz: udawanySerwer().pobierz });
  assert.equal(c.stan.zrodla.eli.bledy_z_rzedu, 0);
  assert.equal(c.stan.zrodla.eli.ostatni_blad, null);
});

test('przebieg: zły wpis w odpowiedzi (brak changeDate) → błąd całego źródła, bez częściowych wpisów', async () => {
  const sejm = [[{ number: 'T9', title: 'PRZYKŁAD TESTOWY: o energetyce' }], []];
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer({ sejm }).pobierz });
  assert.equal(w.zrodla[0].stan, 'blad');
  assert.equal(w.wpisy.filter((x) => x.zrodlo === 'sejm-api').length, 0);
  assert.deepEqual(w.stan.zrodla['sejm-api'].widziane, {});
});

test('przebieg: Sejm bez końca stron → błąd (nie przesuwamy daty bez pełnej listy)', async () => {
  const pelna = Array.from({ length: 50 }, (_, i) => ({ number: `T${i}`, title: 'PRZYKŁAD TESTOWY', changeDate: '2026-12-01T10:00:00' }));
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer({ sejm: Array(25).fill(pelna) }).pobierz });
  assert.match(w.zrodla[0].blad, /więcej niż 20 stron/);
  assert.equal(w.stan.zrodla['sejm-api'].ostatnio_widziany, null);
});

test('czas: format API w czasie Warszawy (zima i lato), zapas 1 dnia', () => {
  assert.equal(czasWarszawa(new Date('2026-12-02T04:23:00Z')), '2026-12-02T05:23:00');
  assert.equal(czasWarszawa(new Date('2026-07-01T04:23:00Z')), '2026-07-01T06:23:00');
  assert.equal(odKiedy('2026-12-01T15:36:29', TERAZ), '2026-11-30T15:36:29');
});

test('podsumowanie: tekst z zewnątrz bez znaczników markdown; w próbie – lista odrzuconych', async () => {
  assert.equal(bezpiecznie('![x](https://zly) <b>|'), '\\!\\[x\\]\\(https://zly\\) \\<b\\>\\|');
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const tekst = podsumowanie({ wynik: w, proba: true });
  assert.match(tekst, /tryb próba/);
  assert.match(tekst, /Odrzucone przez filtr – ELI/);
  assert.match(tekst, /asystencji osobistej/);
  assert.doesNotMatch(podsumowanie({ wynik: w, proba: false }), /Odrzucone przez filtr/);
});

// ── Zapis na robot-dane i issue ──────────────────────────────────────────────────────────────────────

// Folder wyniku robota (jak z robot.mjs), z którego czyta zapiszDziennik.
function folderWyniku({ wpisy, stan, tryb = 'normalny' }) {
  const wynik = mkdtempSync(join(tmpdir(), 'robot-wynik-'));
  writeFileSync(join(wynik, 'wynik.json'), JSON.stringify({ tryb, przebieg: stan.ostatni_przebieg, zrodla: [] }));
  writeFileSync(join(wynik, 'wpisy.json'), JSON.stringify(wpisy));
  writeFileSync(join(wynik, 'stan.json'), JSON.stringify(stan, null, 1));
  return wynik;
}
const DZIENNIK = (dane) => join(dane, 'dziennik', '2026-12.jsonl');
// Ten sam obiekt z polami w odwrotnej kolejności (na każdym poziomie) – do sprawdzenia, że liczy się treść, nie tekst.
const odwrocPola = (x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, odwrocPola(v)]))
  : x);

test('zapis: dziennik miesiąca z nagłówkiem (źródła i licencje), stan, README; drugi zapis z innymi wpisami dopisuje na końcu, wcześniejsze linie nietknięte', async () => {
  const w = await przebieg({ stan: nowyStan(), teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const dane = mkdtempSync(join(tmpdir(), 'robot-dane-'));
  assert.equal(zapiszDziennik({ wynik: folderWyniku(w), dane }).zapisane, true);
  const przed = readFileSync(DZIENNIK(dane), 'utf-8');
  const linie = przed.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(linie[0], NAGLOWEK);
  const GOV_CC = 'teksty gov.pl: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)';
  assert.deepEqual(NAGLOWEK.zrodla.map((z) => [z.id, z.licencja]), [['sejm-api', 'nie podana'], ['eli', 'nie podana'], ['me-aktualnosci', GOV_CC],
    ['pej-aktualnosci', 'nie podana'], ['osge-aktualnosci', 'nie podana'], ['paa-aktualnosci', GOV_CC]]);
  assert.equal(linie.length, 1 + w.wpisy.length);
  assert.ok(existsSync(join(dane, 'stan.json')) && existsSync(join(dane, 'README.md')));
  // Drugi zapis – inne wpisy (przykład testowy): dopisane na końcu, początek pliku bez zmian
  const inne = [{ data: '2026-12-02', zrodlo: 'sejm-api', tytul: 'PRZYKŁAD TESTOWY: o energetyce', link: 'https://api.sejm.gov.pl/sejm/term10/processes/T7', status: 'nowy', filtr: 'tytuł: energ' }];
  zapiszDziennik({ wynik: folderWyniku({ wpisy: inne, stan: w.stan }), dane });
  const po = readFileSync(DZIENNIK(dane), 'utf-8');
  assert.ok(po.startsWith(przed), 'wcześniejsze linie dziennika zmienione');
  assert.deepEqual(po.slice(przed.length).trim().split('\n').map((l) => JSON.parse(l)), inne);
  // Tryb próba – bez zmian: nic nie zapisuje
  assert.throws(() => zapiszDziennik({ wynik: folderWyniku({ wpisy: inne, stan: w.stan, tryb: 'proba' }), dane }), /tryb próba/);
  assert.equal(readFileSync(DZIENNIK(dane), 'utf-8'), po);
});

test('reguła zapisu: bez wpisów i ze stanem różnym tylko godzinami i kolejnością pól → żaden plik nie jest ruszany', async () => {
  const w = await przebieg({ stan: nowyStan(), teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const dane = mkdtempSync(join(tmpdir(), 'robot-dane-'));
  zapiszDziennik({ wynik: folderWyniku(w), dane });
  writeFileSync(join(dane, 'README.md'), 'stary README'); // gdyby zapis ruszył pliki, README zostałby nadpisany
  const stanPrzed = readFileSync(join(dane, 'stan.json'), 'utf-8');
  const dziennikPrzed = readFileSync(DZIENNIK(dane), 'utf-8');
  const pozniej = odwrocPola(structuredClone(w.stan));
  pozniej.ostatni_przebieg = '2026-12-02T09:53:00.000Z';
  for (const s of Object.values(pozniej.zrodla)) s.ostatni_sukces = '2026-12-02T09:53:00.000Z';
  assert.notEqual(JSON.stringify(pozniej), JSON.stringify(w.stan)); // jako tekst – inne
  const r = zapiszDziennik({ wynik: folderWyniku({ wpisy: [], stan: pozniej }), dane });
  assert.equal(r.zapisane, false);
  assert.equal(readFileSync(join(dane, 'README.md'), 'utf-8'), 'stary README');
  assert.equal(readFileSync(join(dane, 'stan.json'), 'utf-8'), stanPrzed);
  assert.equal(readFileSync(DZIENNIK(dane), 'utf-8'), dziennikPrzed);
});

test('reguła zapisu: licznik błędów, komunikat i „ostatnio widziany” – zapis; sama godzina błędu – bez zapisu; pierwszy raz – zapis', () => {
  const stan = nowyStan();
  stan.ostatni_przebieg = '2026-12-02T04:23:00.000Z';
  const zmien = (f) => { const s = structuredClone(stan); f(s); return s; };
  const bezWpisow = (nowy, poprzedni = stan) => trzebaZapisac({ wpisy: [], poprzedni, nowy });
  // licznik błędów 0 → 1 (pierwszy błąd musi trafić na robot-dane, inaczej issue po 2 błędach nigdy nie powstanie)
  const blad1 = zmien((s) => { s.zrodla.eli.bledy_z_rzedu = 1; s.zrodla.eli.ostatni_blad = { czas: '2026-12-02T04:23:00.000Z', komunikat: 'nie mogę odczytać: HTTP 500' }; });
  assert.equal(bezWpisow(blad1), true);
  // ten sam błąd, inna tylko godzina → bez zapisu
  const tenSam = structuredClone(blad1);
  tenSam.zrodla.eli.ostatni_blad.czas = '2026-12-02T09:53:00.000Z';
  assert.equal(bezWpisow(tenSam, blad1), false);
  // inny komunikat przy tym samym liczniku → zapis
  const innyKomunikat = structuredClone(blad1);
  innyKomunikat.zrodla.eli.ostatni_blad.komunikat = 'nie mogę odczytać: HTTP 503';
  assert.equal(bezWpisow(innyKomunikat, blad1), true);
  // błąd mija (licznik 1 → 0) → zapis
  assert.equal(bezWpisow(stan, blad1), true);
  // przesunięcie „ostatnio widziany” bez wpisów → zapis
  assert.equal(bezWpisow(zmien((s) => { s.zrodla['sejm-api'].ostatnio_widziany = '2026-12-02T08:00:00'; })), true);
  // pierwszy przebieg (brak poprzedniego stanu) → zapis
  assert.equal(trzebaZapisac({ wpisy: [], poprzedni: null, nowy: stan }), true);
  // stanBezGodzin nie zmienia podanego stanu
  stanBezGodzin(blad1);
  assert.equal(blad1.zrodla.eli.ostatni_blad.czas, '2026-12-02T04:23:00.000Z');
});

test('drugi przebieg tego samego dnia: bez nowości – nic do zapisu; z jedną nową zmianą – jedna nowa linia, bez powtórek', async () => {
  const dane = mkdtempSync(join(tmpdir(), 'robot-dane-'));
  const rano = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  zapiszDziennik({ wynik: folderWyniku(rano), dane });
  const przed = readFileSync(DZIENNIK(dane), 'utf-8');
  const stanRano = JSON.parse(readFileSync(join(dane, 'stan.json'), 'utf-8'));
  const POLUDNIE = new Date('2026-12-02T09:53:00Z');
  // te same dane → nic
  const bez = await przebieg({ stan: stanRano, teraz: POLUDNIE, pobierz: udawanySerwer().pobierz });
  assert.equal(bez.wpisy.length, 0);
  assert.equal(zapiszDziennik({ wynik: folderWyniku(bez), dane }).zapisane, false);
  assert.equal(readFileSync(DZIENNIK(dane), 'utf-8'), przed);
  // jedna nowa zmiana w Sejmie (przykład testowy T3) → dokładnie jedna nowa linia
  const T3 = { number: 'T3', title: 'PRZYKŁAD TESTOWY: Rządowy projekt ustawy o magazynach energii elektrycznej', changeDate: '2026-12-02T09:00:00', processStartDate: '2026-12-01' };
  const nowa = await przebieg({ stan: stanRano, teraz: POLUDNIE, pobierz: udawanySerwer({ sejm: [[...SEJM_STRONA_1, T3], []] }).pobierz });
  assert.deepEqual(nowa.wpisy.map((x) => x.link), ['https://api.sejm.gov.pl/sejm/term10/processes/T3']);
  zapiszDziennik({ wynik: folderWyniku(nowa), dane });
  const po = readFileSync(DZIENNIK(dane), 'utf-8');
  assert.ok(po.startsWith(przed));
  const linki = po.trim().split('\n').slice(1).map((l) => JSON.parse(l).link);
  assert.equal(linki.length, new Set(linki).size, 'powtórzony wpis w dzienniku');
  assert.equal(linki.length, rano.wpisy.length + 1);
});

test('issue: po 2 błędach z rzędu, tylko gdy nie ma otwartego o tym samym tytule', () => {
  const wynik = { zrodla: [
    { id: 'eli', nazwa: 'ELI', stan: 'blad', blad: 'nie mogę odczytać: HTTP 500 (/eli/changes/acts)', bledy_z_rzedu: 2 },
    { id: 'sejm-api', nazwa: 'Sejm', stan: 'blad', blad: 'nie mogę odczytać: HTTP 500', bledy_z_rzedu: 1 },
    { id: 'me-aktualnosci', nazwa: 'ME', stan: 'ok', blad: null, bledy_z_rzedu: 0 },
  ] };
  const lista = doZgloszenia({ wynik, otwarteTytuly: [], przebieg: 'adres-przebiegu' });
  assert.deepEqual(lista.map((z) => z.tytul), ['[Robot źródeł] Problem z danymi: eli']);
  assert.match(lista[0].tresc, /HTTP 500/);
  assert.match(lista[0].tresc, /nigdy nic nie scala/);
  assert.deepEqual(doZgloszenia({ wynik, otwarteTytuly: [tytulIssue('eli')], przebieg: 'x' }), []);
});

// ── Workflow: uprawnienia i push tylko na robot-dane ───────────────────────────────────────────────────

test('workflow: permissions: {} na górze, „Czytaj” bez uprawnień, jedyny push – na robot-dane, akcje przypięte, bez sekretów', () => {
  const yml = readFileSync(join(REPO, '.github', 'workflows', 'robot-zrodla.yml'), 'utf-8');
  const linie = yml.split('\n');
  assert.ok(linie.includes('permissions: {}'), 'brak permissions: {} na poziomie całego workflow');
  const czytaj = yml.slice(yml.indexOf('\n  czytaj:'), yml.indexOf('\n  zapisz:'));
  assert.match(czytaj, /\n    permissions: \{\}\n/, 'zadanie „Czytaj” ma mieć permissions: {}');
  assert.doesNotMatch(czytaj, /GH_TOKEN|github\.token|: write|gh auth/, 'zadanie „Czytaj” nie używa tokena');
  const zapisz = yml.slice(yml.indexOf('\n  zapisz:'));
  assert.match(zapisz, /\n    permissions:\n      contents: write\n      issues: write\n    steps:/, 'zadanie „Zapisz”: tylko contents i issues');
  const push = linie.filter((l) => /\bgit\b.*\bpush\b/.test(l) && !l.trim().startsWith('#'));
  assert.deepEqual(push.map((l) => l.trim()), ['git -C dane push origin HEAD:refs/heads/robot-dane']);
  assert.doesNotMatch(yml, /secrets\./, 'robot nie używa sekretów');
  assert.doesNotMatch(yml, /--force|\+HEAD|merge/i, 'bez force-push i scalania');
  for (const l of linie.filter((x) => /^\s*(?:-\s+)?uses:/.test(x))) assert.match(l, /@[0-9a-f]{40} # v/, `akcja nieprzypięta: ${l.trim()}`);
  // Dwa terminy (decyzja Ani 3.12.2026) i concurrency – dwa przebiegi nigdy naraz
  assert.deepEqual(linie.filter((l) => /^\s*- cron:/.test(l)).map((l) => l.trim()), ['- cron: "23 4 * * *"', '- cron: "53 9 * * *"']);
  assert.match(yml, /\nconcurrency:\n  group: robot-zrodla\n  cancel-in-progress: false\n/);
  // Wiadomość commita zaczyna się od [CF-Pages-Skip] – Cloudflare Pages nie buduje podglądu z robot-dane
  const commity = linie.filter((l) => /\bgit\b.*\bcommit\b/.test(l) && !l.trim().startsWith('#'));
  assert.deepEqual(commity.map((l) => l.trim()), ['git -C dane commit -q -m "[CF-Pages-Skip] [Robot źródeł] Dziennik $(date -u +%Y-%m-%d)"']);
});

// ── Data z przyszłości (1.01.2027) ────────────────────────────────────────────────────────────────────────
// Prawdziwy przypadek: 22.12.2026 ELI podało changeDate z grudnia 2027; robot zapamiętał ją jako „ostatnio widziany”
// i przez 10 dni pytał o zmiany od 21.12.2027 – bez błędu, ale i bez nowych aktów.
test('data z przyszłości: akt z changeDate 2027 nie zostaje „ostatnio widziany” (PRZYKŁAD TESTOWY)', async () => {
  const eli = structuredClone(ELI);
  eli.items[0].changeDate = '2027-12-18T00:00:00';
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer({ eli }).pobierz });
  const zapamietana = w.stan.zrodla.eli.ostatnio_widziany;
  assert.ok(zapamietana && zapamietana < '2026-12-04', `ostatnio widziany: ${zapamietana}`);
  assert.equal(zapamietana, ELI.items.slice(1).map((a) => a.changeDate.slice(0, 19)).sort().at(-1));
});
test('data z przyszłości już w pamięci: robot cofa się 14 dni, nadrabia i zapisuje to w raporcie (ELI i PEJ)', async () => {
  const pierwszy = await przebieg({ stan: null, teraz: TERAZ, pobierz: udawanySerwer().pobierz });
  const stan = structuredClone(pierwszy.stan);
  stan.zrodla.eli.ostatnio_widziany = '2027-12-22T00:00:00';
  stan.zrodla['pej-aktualnosci'].ostatnio_widziany = '2027-05-01';
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan, teraz: TERAZ, pobierz });
  // TERAZ = 2.12.2026 05:23 w Warszawie; 14 dni wstecz = 18.11.2026 05:23; ELI pyta dzień wcześniej (odKiedy).
  assert.ok(zapytania.some((z) => z.startsWith('/eli/changes/acts?since=2026-11-17T05:23:00')), zapytania.find((z) => z.includes('/changes/')));
  const r = Object.fromEntries(w.zrodla.map((x) => [x.id, x]));
  assert.deepEqual(r.eli.cofnieto, { z: '2027-12-22T00:00:00', do: '2026-11-18T05:23:00' });
  assert.deepEqual(r['pej-aktualnosci'].cofnieto, { z: '2027-05-01', do: '2026-11-18' });
  assert.equal(r.eli.stan, 'ok');
  assert.ok(w.stan.zrodla.eli.ostatnio_widziany < '2026-12-04', w.stan.zrodla.eli.ostatnio_widziany);
  assert.ok(w.stan.zrodla['pej-aktualnosci'].ostatnio_widziany < '2026-12-04', w.stan.zrodla['pej-aktualnosci'].ostatnio_widziany);
  // Źródła z prawidłową datą – bez cofania.
  assert.equal(r['sejm-api'].cofnieto, undefined);
});
