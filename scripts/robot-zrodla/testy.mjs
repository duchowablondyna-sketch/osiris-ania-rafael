// Robot źródeł – testy (bez sieci). Uruchom: node --test scripts/robot-zrodla/testy.mjs (także w npm run sprawdz
// i w workflow przed każdym przebiegiem robota).
// Próbki w proby/: eli-zmiany.json – prawdziwe akty z /eli/changes/acts (odczyt 2.12.2026, wybrane pola),
// me-lista.html – fragment strony aktualności ME (odczyt 2.12.2026, 4 wpisy, bez obrazków).
// Tytuły „musi przejść / nie może przejść” – prawdziwe tytuły z tych odczytów; wyjątki są opisane przy nich.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ocen, HASLA_ELI, POMIJAJ } from './filtr.mjs';
import { utworzPobieranie, BladZrodla, USER_AGENT, HOSTY } from './pobierz.mjs';
import { czytajListeMe, czasWarszawa, odKiedy, odkoduj } from './zrodla.mjs';
import { przebieg, nowyStan, podsumowanie, bezpiecznie } from './robot.mjs';
import { zapiszDziennik, doZgloszenia, NAGLOWEK, tytulIssue, trzebaZapisac, stanBezGodzin } from './zapisz.mjs';

const TU = fileURLToPath(new URL('.', import.meta.url));
const REPO = join(TU, '..', '..');
const proba = (plik) => readFileSync(join(TU, 'proby', plik), 'utf-8');
const ELI = JSON.parse(proba('eli-zmiany.json'));
const ME_HTML = proba('me-lista.html');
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
  const lista = czytajListeMe(ME_HTML);
  assert.equal(lista.length, 4);
  assert.deepEqual(lista[0], {
    data: '2026-12-02',
    tytul: 'Maksymalna cena detaliczna paliw obowiązująca 3 grudnia 2026 r.',
    link: 'https://www.gov.pl/web/energia/maksymalna-cena-detaliczna-paliw-obowiazujaca-3-grudnia-2026-r',
  });
  assert.equal(lista[2].tytul, 'Zespół do spraw wydobycia węgla kamiennego i brunatnego powołany przez Ministra Energii');
});

test('ME: zmieniony wygląd albo pusta strona → „nie mogę odczytać”, bez zgadywania', () => {
  assert.throws(() => czytajListeMe(ME_HTML.replaceAll('class="date"', 'class="data-wpisu"')), BladZrodla);
  assert.throws(() => czytajListeMe(ME_HTML.replaceAll('class="title"', 'class="naglowek"')), BladZrodla);
  assert.throws(() => czytajListeMe(ME_HTML.replace('02.12.2026', '2 grudnia 2026')), BladZrodla);
  assert.throws(() => czytajListeMe(ME_HTML.replace('art-prev', 'lista-wpisow')), /wygląd strony/);
  assert.throws(() => czytajListeMe('<div class="art-prev"><ul></ul></div>'), /pusty/);
});

test('ME: encje HTML w tytule odkodowane do zwykłego tekstu', () => {
  assert.equal(odkoduj(' Minister &quot;Energii&quot; &amp; URE &#8211; spotkanie&nbsp;'), 'Minister "Energii" & URE – spotkanie');
});

// ── Pobieranie: hosty, przekierowania, limity, User-Agent ──────────────────────────────────────────────

const odpowiedz = (cialo, { status = 200, naglowki = {} } = {}) =>
  new Response(typeof cialo === 'string' ? cialo : JSON.stringify(cialo), { status, headers: naglowki });

test('pobieranie: tylko api.sejm.gov.pl i www.gov.pl, https, także po przekierowaniu (bez łączenia z obcym)', async () => {
  assert.deepEqual([...HOSTY].sort(), ['api.sejm.gov.pl', 'www.gov.pl']);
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

// ── Przebieg: Sejm, ELI, ME razem (udawane odpowiedzi) ─────────────────────────────────────────────────

// Sejm: przykłady testowe (nie z API) – numery T1, T2; strona 2 pusta = koniec.
const SEJM_STRONA_1 = [
  { number: 'T1', title: 'PRZYKŁAD TESTOWY: Rządowy projekt ustawy o zmianie ustawy – Prawo energetyczne', changeDate: '2026-12-01T15:00:00', processStartDate: '2026-11-28' },
  { number: 'T2', title: 'PRZYKŁAD TESTOWY: Poselski projekt ustawy o asystencji osobistej', changeDate: '2026-11-30T10:14:13', processStartDate: '2024-02-23' },
];

function udawanySerwer({ sejm = [SEJM_STRONA_1, []], eli = ELI, me = ME_HTML, zepsute = [] } = {}) {
  const zapytania = [];
  const fetch = async (url) => {
    zapytania.push(url.pathname + url.search);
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

test('przebieg: pierwszy raz – wpisy z 3 źródeł, status nowy/zmiana, filtr, stan', async () => {
  const { pobierz, zapytania } = udawanySerwer();
  const w = await przebieg({ stan: null, teraz: TERAZ, pobierz });
  assert.deepEqual(w.zrodla.map((r) => r.stan), ['ok', 'ok', 'ok']);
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
  assert.ok(!zapytania.some((z) => z.includes('page=2')), 'pierwszy raz: strona 1 sięga dalej niż 7 dni – bez strony 2');
  // Dziennik: tylko 6 pól, bez treści dokumentów
  for (const x of w.wpisy) assert.deepEqual(Object.keys(x), ['data', 'zrodlo', 'tytul', 'link', 'status', 'filtr']);
  // Stan: ostatnio widziana zmiana = najnowsza changeDate
  assert.equal(w.stan.zrodla['sejm-api'].ostatnio_widziany, '2026-12-01T15:00:00');
  assert.equal(w.stan.zrodla['me-aktualnosci'].ostatnio_widziany, '2026-12-02');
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
  assert.deepEqual(NAGLOWEK.zrodla.map((z) => z.licencja), ['nie podana', 'nie podana', 'teksty gov.pl: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)']);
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
