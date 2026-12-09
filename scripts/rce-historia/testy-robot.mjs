// Robot RCE (PR 1b) – testy bez sieci. Uruchom: node --test scripts/rce-historia/testy-robot.mjs (także w npm run sprawdz
// i w zadaniu „Pobierz z API PSE” workflow robot-rce.yml). Dane SYNTETYCZNE (PRZYKŁAD TESTOWY) z przyklad-testowy.mjs;
// API PSE udawane, polecenia git i gh podmienione (nic nie jest wysyłane).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { liczMiesiac, wstawMiesiac, pustaHistoria } from './licz.mjs';
import { utworzPobieranie } from './pobierz.mjs';
import { doba, udawaneApi } from './przyklad-testowy.mjs';
import {
  miesiaceDoPobrania, porownaj, decyzja, tytulPR, opisPR, dataPL, liczbaPL, tysiace, dob, czasPL, zakresyDob, ZDANIE_KWADRANSE,
} from './porownaj.mjs';
import { uruchomRobota, zapiszWyjscie, KOMUNIKAT_SYMULACJI } from './robot.mjs';
import { zglosPR, zglosProblem, trescIssue, PREFIKS_ISSUE, PREFIKS_ISSUE_TEST, ZNACZNIK_TESTU } from './zglos.mjs';

const REPO = fileURLToPath(new URL('../..', import.meta.url));

// ── Pomocnicze (PRZYKŁAD TESTOWY) ──────────────────────────────────────────────────────────────────────

const domyslnaCena = (d, i) => 100 + i;

/** Lista dób od..do włącznie. */
function dni(od, doD) {
  const w = [];
  for (let d = od; d <= doD; d = new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10)) w.push(d);
  return w;
}

/** Historia z podanych dób (miesiąc po miesiącu, jak robi to pobierz.mjs). Doby miesiąca przed pierwszą z listy
 *  trafiają na listę brakujących („brak w odpowiedzi API”). */
function historia(doby, { dzis, cena = domyslnaCena, pomin = [] }) {
  const wgMiesiaca = new Map();
  for (const d of doby) {
    const m = d.slice(0, 7);
    if (!wgMiesiaca.has(m)) wgMiesiaca.set(m, []);
    wgMiesiaca.get(m).push(d);
  }
  let h = pustaHistoria();
  for (const [m, lista] of wgMiesiaca) {
    const rek = lista.filter((d) => !pomin.includes(d)).flatMap((d) => doba(d, (i) => cena(d, i)));
    h = wstawMiesiac(h, m, liczMiesiac(m, rek, lista.at(-1)), { czasPobrania: '2026-12-01T06:00:00.000Z', dzis });
  }
  return h;
}

async function robot(stara, teraz, api, tryb = 'normalny') {
  const licznik = { zapytan: 0 };
  return uruchomRobota({
    tekst: JSON.stringify(stara) + '\n', teraz: new Date(teraz), licznik, tryb,
    pobierz: utworzPobieranie({ przerwaMs: 0, licznik, fetch: api }),
  });
}

const tymczasowy = (t) => {
  const k = mkdtempSync(join(tmpdir(), 'robot-rce-test-'));
  t.after(() => rmSync(k, { recursive: true, force: true }));
  return k;
};

// ── Porównanie ─────────────────────────────────────────────────────────────────────────────────────────

test('porównanie (PRZYKŁAD TESTOWY): doszło / ubyło / zmienione / pełna → brakująca / uzupełnione', () => {
  const stara = historia([...dni('2025-10-01', '2025-10-02'), ...dni('2026-11-01', '2026-11-05')], { dzis: '2026-11-06', pomin: ['2026-11-03'] });
  // nowa: 11-02 godz. 5 – pierwszy kwadrans ujemny; 11-03 uzupełniona; 11-04 brak w odpowiedzi; doszły 11-06 i 11-07
  const cena = (d, i) => (d === '2026-11-02' && i === 20 ? -50 : 100 + i);
  const nowa = historia(dni('2026-11-01', '2026-11-07'), { dzis: '2026-12-08', cena, pomin: ['2026-11-04'] });
  assert.deepEqual(stara.brakujace, [{ doba: '2026-11-03', powod: 'brak w odpowiedzi API' }]);
  const r = porownaj(stara, nowa, { odOkna: '2025-11' });
  assert.deepEqual(r.doszly, ['2026-11-06', '2026-11-07']);
  assert.deepEqual(r.ubyly, ['2025-10-01', '2025-10-02']);
  assert.equal(r.zmienione.length, 1);
  assert.equal(r.zmienione[0].doba, '2026-11-02');
  // godz. 5: przed (120+121+122+123)/4 = 121,5; po (−50+121+122+123)/4 = 79
  assert.deepEqual(r.zmienione[0].godziny, [{ godz: 5, ktora: null, od_utc: '2026-11-02T04:00:00Z', srednia: [121.5, 79], ujemne: [0, 1] }]);
  assert.deepEqual(r.pelneNaBrakujace, [{ doba: '2026-11-04', powod: 'brak w odpowiedzi API' }]);
  assert.deepEqual(r.uzupelnione, ['2026-11-03']);
  assert.deepEqual(r.zniknely, []);
  assert.deepEqual(r.brakujace, [{ doba: '2026-11-04', powod: 'brak w odpowiedzi API', status: 'była pełna' }]);
  assert.equal(r.zmianWstecz, 3); // zmieniona + pełna → brakująca + uzupełniona
  assert.equal(decyzja(r), 'zmiany');
});

test('porównanie dób 92 i 100 kwadransów (PRZYKŁAD TESTOWY): godzina rozpoznana po od_utc, druga „2” odróżniona', () => {
  const zmien = (dzien, sloty) => (d, i) => (d === dzien && sloty.includes(Math.floor(i / 4)) ? 999 : 100 + i);
  // 2026-03-29 (92 kwadranse): slot 2 to godzina 3 (godziny 2 nie ma)
  const s1 = historia(['2026-03-29'], { dzis: '2026-12-01' });
  const n1 = historia(['2026-03-29'], { dzis: '2026-12-01', cena: zmien('2026-03-29', [2]) });
  const r1 = porownaj(s1, n1, { odOkna: '2025-11' });
  assert.deepEqual(r1.zmienione[0].godziny.map(({ godz, ktora, od_utc }) => ({ godz, ktora, od_utc })),
    [{ godz: 3, ktora: null, od_utc: '2026-03-29T01:00:00Z' }]);
  // 2026-10-25 (100 kwadransów): sloty 2 i 3 to godzina 2 – pierwsza (UTC+2) i druga (UTC+1)
  const s2 = historia(['2026-10-25'], { dzis: '2026-12-01' });
  const n2 = historia(['2026-10-25'], { dzis: '2026-12-01', cena: zmien('2026-10-25', [3]) });
  const r2 = porownaj(s2, n2, { odOkna: '2025-11' });
  assert.deepEqual(r2.zmienione[0].godziny.map(({ godz, ktora, od_utc }) => ({ godz, ktora, od_utc })),
    [{ godz: 2, ktora: 'druga', od_utc: '2026-10-25T01:00:00Z' }]);
  const n3 = historia(['2026-10-25'], { dzis: '2026-12-01', cena: zmien('2026-10-25', [2, 3]) });
  assert.deepEqual(porownaj(s2, n3, { odOkna: '2025-11' }).zmienione[0].godziny.map((g) => [g.ktora, g.od_utc]),
    [['pierwsza', '2026-10-25T00:00:00Z'], ['druga', '2026-10-25T01:00:00Z']]);
  // w opisie PR: „02:00 (druga)”
  const opis = opisPR({ roznice: r2, stara: s2, nowa: n2, czasPobrania: new Date('2026-12-09T06:41:00Z'), zapytan: 1, ponownie: ['2026-10'], rozmiar: { przed: 1, po: 1, gzipPrzed: 1, gzipPo: 1 } });
  assert.match(opis, /\| 25\.10\.2026 \| 02:00 \(druga\) \| 113,50 \| 999,00 \| 0 \| 0 \|/); // (112+113+114+115)/4
});

// ── Robot: przełom miesiąca, wybór miesięcy, błąd, progi ───────────────────────────────────────────────

test('przesunięcie okna na przełomie miesiąca (PRZYKŁAD TESTOWY): najstarszy miesiąc = „ubyło”, nie zmiana', async () => {
  const stara = historia([...dni('2025-11-01', '2025-11-03'), ...dni('2025-12-01', '2025-12-03'), ...dni('2026-12-01', '2026-12-27')], { dzis: '2026-12-28' });
  const r = await robot(stara, '2027-01-04T07:00:00Z', udawaneApi());
  assert.equal(r.stan, 'zmiany');
  assert.deepEqual(r.wybor.ponownie, ['2026-12', '2027-01']);
  assert.deepEqual(r.roznice.ubyly, ['2025-11-01', '2025-11-02', '2025-11-03']);
  assert.deepEqual(r.roznice.doszly, [...dni('2026-12-28', '2026-12-31'), ...dni('2027-01-01', '2027-01-03')]);
  assert.deepEqual(r.roznice.zmienione, []);
  assert.equal(r.roznice.zmianWstecz, 0);
  assert.equal(r.wynik.ostatnia, '2027-01-03');
  const nowa = JSON.parse(r.plik);
  assert.ok('2025-12-01' in nowa.doby, 'grudzień 2025 zostaje w oknie (od 2025-12)');
  assert.ok(!('2025-11-01' in nowa.doby));
  assert.match(r.opis, /### Ubyły[^\n]*\n01\.11\.2025 – 03\.11\.2025 \(3 doby\)/);
  assert.equal(tytulPR({ ostatnia: r.wynik.ostatnia, zmianWstecz: 0 }), '[Robot OSIRIS] Historia RCE – doby do 03.01.2027');
});

test('wybór miesięcy (PRZYKŁAD TESTOWY): 14 dób wstecz przez granicę miesiąca, miesiące z brakującymi', () => {
  const h = (doby, brakujace = []) => ({ meta: null, doby: Object.fromEntries(doby.map((d) => [d, {}])), brakujace: brakujace.map((d) => ({ doba: d, powod: 'x' })) });
  assert.deepEqual(miesiaceDoPobrania(h(['2026-12-05']), new Date('2026-12-14T08:00:00Z')),
    { od: '2026-11', do: '2026-12', ponownie: ['2026-11', '2026-12'], ostatnia: '2026-12-05' }); // 05.12 − 14 = 21.11
  assert.deepEqual(miesiaceDoPobrania(h(['2026-12-20']), new Date('2026-12-28T08:00:00Z')).ponownie, ['2026-12']); // 06.12
  assert.deepEqual(miesiaceDoPobrania(h(['2026-12-15']), new Date('2026-12-28T08:00:00Z')).ponownie, ['2026-12']); // 01.12 – granica
  assert.deepEqual(miesiaceDoPobrania(h(['2026-12-14']), new Date('2026-12-28T08:00:00Z')).ponownie, ['2026-11', '2026-12']); // 30.11
  // brakujące: marzec 2026 pobierany ponownie; październik 2025 przed oknem (od 2025-11) – pomijany
  const w = miesiaceDoPobrania(h(['2026-12-20'], ['2025-10-02', '2026-03-10']), new Date('2026-12-28T08:00:00Z'));
  assert.deepEqual(w.ponownie, ['2026-03', '2026-12']);
  assert.equal(w.od, '2026-03');
  // 1 stycznia: wczoraj = 31 grudnia → bieżący miesiąc jeszcze bez pełnych dób
  assert.deepEqual(miesiaceDoPobrania(h(['2026-12-30']), new Date('2027-01-01T08:00:00Z')), { od: '2026-12', do: '2026-12', ponownie: ['2026-12'], ostatnia: '2026-12-30' });
  // ostatnia doba w pliku może być brakująca
  assert.equal(miesiaceDoPobrania(h(['2026-12-01'], ['2026-12-02']), new Date('2026-12-10T08:00:00Z')).ostatnia, '2026-12-02');
  assert.throws(() => miesiaceDoPobrania(pustaHistoria(), new Date()), /pusty/);
});

test('robot pobiera ponownie miesiąc już pełny (14 dób wstecz przez granicę) i pokazuje zmianę wstecz (PRZYKŁAD TESTOWY)', async () => {
  const stara = historia(dni('2026-11-01', '2026-12-05'), { dzis: '2026-12-06' });
  const cena = (d, i) => (d === '2026-11-25' && i === 0 ? 500 : 100 + i);
  const r = await robot(stara, '2026-12-14T08:00:00Z', udawaneApi({ cena }));
  assert.deepEqual(r.wybor.ponownie, ['2026-11', '2026-12']);
  assert.equal(r.wynik.zapytan, 29 + 13, 'listopad (30 × 96 → 29 stron) + grudzień do 13.12 (13 stron)');
  assert.deepEqual(r.roznice.zmienione.map((z) => z.doba), ['2026-11-25']);
  assert.deepEqual(r.roznice.doszly, dni('2026-12-06', '2026-12-13'));
  assert.equal(r.stan, 'zmiany');
  assert.equal(r.wynik.zmian_wstecz, 1);
});

test('błąd API w środku (PRZYKŁAD TESTOWY) → stan „blad”, brak pliku i opisu do PR (wszystko albo nic)', async (t) => {
  const stara = historia(dni('2026-11-01', '2026-12-05'), { dzis: '2026-12-06' });
  const r = await robot(stara, '2026-12-14T08:00:00Z', udawaneApi({ zepsuty: '2026-12' }));
  assert.equal(r.stan, 'blad');
  assert.match(r.wynik.komunikat, /HTTP 500/);
  assert.equal(r.wynik.zapytan, 29 + 1, 'listopad pobrany, grudzień padł na 1. zapytaniu');
  assert.equal(r.plik, undefined);
  assert.equal(r.opis, undefined);
  assert.match(r.podsumowanie, /wszystko albo nic/);
  const k = tymczasowy(t);
  zapiszWyjscie(k, r);
  assert.equal(JSON.parse(readFileSync(join(k, 'wynik.json'), 'utf-8')).stan, 'blad');
  assert.ok(!existsSync(join(k, 'rce-historia.json')), 'bez pliku z częścią danych');
  assert.ok(!existsSync(join(k, 'opis.md')));
  // pusty albo uszkodzony plik historii – też błąd (robot nie buduje historii od zera)
  assert.equal((await uruchomRobota({ tekst: '', pobierz: async () => assert.fail('bez zapytań') })).stan, 'blad');
  assert.equal((await uruchomRobota({ tekst: JSON.stringify(pustaHistoria()), pobierz: async () => assert.fail('bez zapytań') })).stan, 'blad');
});

test('tryb wymus-problem: udawany błąd pobierania bez żadnego zapytania do API', async () => {
  const licznik = { zapytan: 0 };
  const r = await uruchomRobota({ tekst: '{}', tryb: 'wymus-problem', licznik, pobierz: async () => assert.fail('bez zapytań') });
  assert.equal(r.stan, 'blad');
  assert.equal(r.wynik.komunikat, KOMUNIKAT_SYMULACJI);
  assert.match(r.wynik.komunikat, /SYMULACJA/);
  assert.equal(licznik.zapytan, 0);
});

test('progi PR (PRZYKŁAD TESTOWY): te same dane dwa razy → bez zmian; 1 nowa doba → bez PR; 2 → PR; zmiana wstecz → PR', async () => {
  const stara = historia(dni('2026-12-01', '2026-12-20'), { dzis: '2026-12-21' });
  const api = udawaneApi();
  const r0 = await robot(stara, '2026-12-21T08:00:00Z', api);
  assert.equal(r0.stan, 'bez-zmian');
  assert.equal(r0.roznice.zmianWstecz, 0);
  assert.deepEqual(r0.roznice.doszly, []);
  const r0b = await robot(JSON.parse(r0.plik), '2026-12-21T08:00:00Z', api); // drugi raz na wyniku pierwszego
  assert.equal(r0b.stan, 'bez-zmian');
  assert.equal(r0b.roznice.zmianWstecz, 0);
  assert.deepEqual(JSON.parse(r0b.plik).doby, JSON.parse(r0.plik).doby);
  const r1 = await robot(stara, '2026-12-22T08:00:00Z', api);
  assert.equal(r1.stan, 'bez-zmian');
  assert.deepEqual(r1.roznice.doszly, ['2026-12-21']);
  assert.match(r1.podsumowanie, /Bez PR: doszła 1 nowa doba i brak zmian wstecz/);
  const r2 = await robot(stara, '2026-12-23T08:00:00Z', api);
  assert.equal(r2.stan, 'zmiany');
  // 0 nowych dób, ale zmieniona godzina wstecz → PR
  const rz = await robot(stara, '2026-12-21T08:00:00Z', udawaneApi({ cena: (d, i) => (d === '2026-12-10' && i === 22 ? -1 : 100 + i) }));
  assert.equal(rz.stan, 'zmiany');
  assert.equal(rz.wynik.zmian_wstecz, 1);
  // pełna → brakująca (doba bez rekordów w odpowiedzi API) → PR; to nie błąd przebiegu
  const rb = await robot(stara, '2026-12-21T08:00:00Z', udawaneApi({ pomin: ['2026-12-15'] }));
  assert.equal(rb.stan, 'zmiany');
  assert.deepEqual(rb.roznice.pelneNaBrakujace, [{ doba: '2026-12-15', powod: 'brak w odpowiedzi API' }]);
  // brakująca → pełna (uzupełniona) → PR
  const zBrakiem = historia(dni('2026-12-01', '2026-12-20'), { dzis: '2026-12-21', pomin: ['2026-12-15'] });
  const ru = await robot(zBrakiem, '2026-12-21T08:00:00Z', api);
  assert.equal(ru.stan, 'zmiany');
  assert.deepEqual(ru.roznice.uzupelnione, ['2026-12-15']);
  // tryb próba: ten sam wynik, w podsumowaniu zdanie, że nic nie wysyła
  const rp = await robot(stara, '2026-12-23T08:00:00Z', api, 'proba');
  assert.match(rp.podsumowanie, /Tryb próba:\*\* robot otworzyłby teraz PR – w tym trybie nic nie wysyła/);
});

// ── Tytuł i opis PR ────────────────────────────────────────────────────────────────────────────────────

test('tytuł i opis PR: daty DD.MM.RRRR, przecinek dziesiętny, „[Robot OSIRIS]”, liczby dób po polsku', async () => {
  assert.equal(tytulPR({ ostatnia: '2026-12-08', zmianWstecz: 0 }), '[Robot OSIRIS] Historia RCE – doby do 08.12.2026');
  assert.equal(tytulPR({ ostatnia: '2026-12-08', zmianWstecz: 1 }), '[Robot OSIRIS] Historia RCE – doby do 08.12.2026 · zmiany wstecz: 1 doba');
  assert.equal(tytulPR({ ostatnia: '2026-12-08', zmianWstecz: 3 }), '[Robot OSIRIS] Historia RCE – doby do 08.12.2026 · zmiany wstecz: 3 doby');
  assert.equal(tytulPR({ ostatnia: '2026-12-08', zmianWstecz: 12, test: true }), '[Robot OSIRIS][TEST] Historia RCE – doby do 08.12.2026 · zmiany wstecz: 12 dób');
  assert.deepEqual([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 112].map(dob), ['doba', 'doby', 'doby', 'dób', 'dób', 'dób', 'dób', 'dób', 'doby', 'dób', 'dób']);
  assert.equal(dataPL('2026-01-05'), '05.01.2026');
  assert.equal(liczbaPL(412.3), '412,30');
  assert.equal(liczbaPL(-0.5), '-0,50');
  assert.equal(tysiace(142487), '142 487');
  assert.equal(czasPL(new Date('2026-12-07T06:41:00Z')), '07.12.2026, 07:41');
  assert.equal(czasPL(new Date('2026-07-06T06:41:00Z')), '06.07.2026, 08:41');
  assert.equal(zakresyDob(['2026-12-03', '2026-12-01', '2026-12-02', '2026-12-05']), '01.12.2026 – 03.12.2026 (3 doby); 05.12.2026');

  const stara = historia(dni('2026-12-01', '2026-12-20'), { dzis: '2026-12-21' });
  const r = await robot(stara, '2026-12-23T08:00:00Z', udawaneApi({ cena: (d, i) => (d === '2026-12-10' && i === 20 ? -50 : 100 + i) }));
  const o = r.opis;
  assert.match(o, /Pobrano z API PSE:\*\* 23\.12\.2026, 09:00 \(czas polski\) · zapytań do API: 22/);
  assert.match(o, /Okno przed:\*\* 01\.12\.2026 – 20\.12\.2026 \(pełnych dób: 20, brakujących: 0\)/);
  assert.match(o, /Okno po:\*\* 01\.12\.2026 – 22\.12\.2026 \(pełnych dób: 22, brakujących: 0\)/);
  assert.match(o, /Rozmiar pliku:\*\* [\d ]+ B → [\d ]+ B \(po gzip: [\d ]+ B → [\d ]+ B\)/);
  assert.match(o, /\| 10\.12\.2026 \| 05:00 \| 121,50 \| 79,00 \| 0 \| 1 \|/);
  assert.match(o, /### Doszły\n21\.12\.2026 – 22\.12\.2026 \(2 doby\)/);
  assert.ok(o.includes(ZDANIE_KWADRANSE));
  assert.match(o, /Approve workflows to run/);
  assert.match(o, /raporty\.pse\.pl/);
  assert.match(o, /Scala tylko Ania\. Robot nigdy nie scala\./);
  assert.match(o, /22\.12\.2026, 12:00: \d+,\d\d zł\/MWh/);
  assert.doesNotMatch(o, /\d\.\d\d (zł|\|)/, 'bez kropki dziesiętnej w liczbach');
  assert.doesNotMatch(o, /\d{4}-\d{2}-\d{2}/, 'daty tylko DD.MM.RRRR');
  assert.equal(tytulPR({ ostatnia: r.wynik.ostatnia, zmianWstecz: r.wynik.zmian_wstecz }), '[Robot OSIRIS] Historia RCE – doby do 22.12.2026 · zmiany wstecz: 1 doba');
});

// ── Zgłoszenie PR (git i gh podmienione) ───────────────────────────────────────────────────────────────

function udawaneGh({ otwartePR = [], otwarteIssue = [], galezie = [], diff = 'public/data/rce-historia.json', bledy = [], przypisani = ['wlascicielka'] } = {}) {
  const polecenia = [];
  const uruchom = (cmd, args) => {
    const calosc = `${cmd} ${args.join(' ')}`;
    polecenia.push(calosc);
    for (const [wzor, komunikat] of bledy) if (calosc.includes(wzor)) throw new Error(komunikat);
    if (cmd === 'gh' && args[0] === 'pr' && args[1] === 'list') return JSON.stringify(otwartePR);
    if (cmd === 'gh' && args[0] === 'issue' && args[1] === 'list') return JSON.stringify(otwarteIssue);
    if (cmd === 'gh' && args[0] === 'issue' && args[1] === 'view') return przypisani.join('\n');
    if (cmd === 'gh' && args[1] === 'create') return `https://github.com/przyklad/repo/${args[0] === 'pr' ? 'pull' : 'issues'}/7\n`;
    if (cmd === 'git' && args[0] === 'ls-remote') return galezie.map((g) => `0123abc\trefs/heads/${g}`).join('\n');
    if (cmd === 'git' && args[0] === 'diff') return diff;
    return '';
  };
  return { uruchom, polecenia };
}

function przygotujPR(t, wynik) {
  const k = tymczasowy(t);
  const wynikDir = join(k, 'wynik'), repo = join(k, 'repo'), podsumowanie = join(k, 'podsumowanie.md');
  mkdirSync(wynikDir);
  mkdirSync(join(repo, 'public', 'data'), { recursive: true });
  writeFileSync(join(wynikDir, 'wynik.json'), JSON.stringify(wynik));
  writeFileSync(join(wynikDir, 'opis.md'), '## Historia cen RCE – PRZYKŁAD TESTOWY\n');
  writeFileSync(join(wynikDir, 'rce-historia.json'), '{"doby":{}}\n');
  writeFileSync(podsumowanie, '');
  return { wynikDir, repo, podsumowanie };
}
const WYNIK_ZMIANY = { stan: 'zmiany', ostatnia: '2026-12-08', zmian_wstecz: 0 };
const opcjePR = (p, gh, tryb = 'normalny') => ({ wynikDir: p.wynikDir, repo: p.repo, tryb, uruchom: gh.uruchom, log: () => {}, podsumowanie: p.podsumowanie, recenzent: 'wlascicielka', repoGh: 'przyklad/repo', runId: '123' });

test('PR: otwarty PR „[Robot OSIRIS] Historia RCE” albo gałąź z tą samą datą blokuje; testowy PR nie blokuje', (t) => {
  const p = przygotujPR(t, WYNIK_ZMIANY);
  const otwarty = udawaneGh({ otwartePR: [{ number: 5, title: '[Robot OSIRIS] Historia RCE – doby do 01.12.2026', headRefName: 'robot-osiris/rce-2026-12-01' }] });
  assert.deepEqual(zglosPR(opcjePR(p, otwarty)), { akcja: 'juz-zgloszone', powod: 'otwarty-pr' });
  assert.ok(!otwarty.polecenia.some((c) => c.startsWith('git push')));
  const galaz = udawaneGh({ galezie: ['main', 'robot-osiris/rce-2026-12-08'] });
  assert.deepEqual(zglosPR(opcjePR(p, galaz)), { akcja: 'juz-zgloszone', powod: 'galaz' });
  assert.ok(!galaz.polecenia.some((c) => c.startsWith('git push') || c.startsWith('gh pr create')));
  assert.match(readFileSync(p.podsumowanie, 'utf-8'), /Gałąź robot-osiris\/rce-2026-12-08 już istnieje/);
  const testowy = udawaneGh({ otwartePR: [{ number: 6, title: '[Robot OSIRIS][TEST] Historia RCE – doby do 08.12.2026', headRefName: 'robot-osiris/test-1' }] });
  assert.equal(zglosPR(opcjePR(p, testowy)).akcja, 'pr');
});

test('PR: stara gałąź robot-osiris/rce-… bez otwartego PR nie blokuje – przypomnienie; jedyny push na robot-osiris/…', (t) => {
  const p = przygotujPR(t, WYNIK_ZMIANY);
  const gh = udawaneGh({ galezie: ['main', 'robot-osiris/rce-2026-12-01', 'robot-osiris/pse-2026-11-01-abcd'] });
  const w = zglosPR(opcjePR(p, gh));
  assert.equal(w.akcja, 'pr');
  assert.equal(w.galaz, 'robot-osiris/rce-2026-12-08');
  assert.equal(w.tytul, '[Robot OSIRIS] Historia RCE – doby do 08.12.2026');
  assert.deepEqual(w.przypomnienia, ['Przypomnienie: usuń gałąź robot-osiris/rce-2026-12-01 (bez otwartego PR).']);
  assert.match(readFileSync(p.podsumowanie, 'utf-8'), /usuń gałąź robot-osiris\/rce-2026-12-01/);
  const push = gh.polecenia.filter((c) => /\bpush\b/.test(c));
  assert.deepEqual(push, ['git push -q origin HEAD:refs/heads/robot-osiris/rce-2026-12-08']);
  const commit = gh.polecenia.find((c) => c.includes(' commit '));
  assert.ok(commit.includes('-m [Robot OSIRIS] Historia RCE – doby do 08.12.2026'));
  assert.doesNotMatch(commit, /CF-Pages-Skip/i);
  assert.ok(gh.polecenia.some((c) => c.startsWith('gh pr create -R przyklad/repo --base main --head robot-osiris/rce-2026-12-08')));
  assert.ok(gh.polecenia.some((c) => c.includes('--add-reviewer wlascicielka')));
  assert.ok(!gh.polecenia.some((c) => /merge/i.test(c)), 'robot nigdy nie scala');
  assert.equal(readFileSync(join(p.repo, 'public/data/rce-historia.json'), 'utf-8'), '{"doby":{}}\n');
});

test('PR: stan bez-zmian → nic; tryb wymus-pr → zawsze testowy PR z „[TEST]”, SYMULACJA i plikiem-znacznikiem', (t) => {
  const p = przygotujPR(t, { stan: 'bez-zmian', ostatnia: '2026-12-08', zmian_wstecz: 0 });
  const nic = udawaneGh();
  assert.deepEqual(zglosPR(opcjePR(p, nic)), { akcja: 'nic' });
  assert.deepEqual(nic.polecenia, []);
  const gh = udawaneGh({ otwartePR: [{ number: 5, title: '[Robot OSIRIS] Historia RCE – doby do 01.12.2026', headRefName: 'robot-osiris/rce-2026-12-01' }] });
  const w = zglosPR(opcjePR(p, gh, 'wymus-pr'));
  assert.equal(w.akcja, 'pr');
  assert.equal(w.galaz, 'robot-osiris/test-123');
  assert.match(w.tytul, /^\[Robot OSIRIS\]\[TEST\] Historia RCE – doby do 08\.12\.2026$/);
  assert.match(readFileSync(join(p.repo, ZNACZNIK_TESTU), 'utf-8'), /SYMULACJA – tryb wymus-pr, NIE SCALAĆ/);
  assert.match(readFileSync(join(p.wynikDir, 'opis-pr.md'), 'utf-8'), /^> \*\*SYMULACJA – tryb wymus-pr, NIE SCALAĆ/);
  assert.deepEqual(gh.polecenia.filter((c) => /\bpush\b/.test(c)), ['git push -q origin HEAD:refs/heads/robot-osiris/test-123']);
  // wynik z błędem nigdy nie daje PR
  const pb = przygotujPR(t, { stan: 'blad', komunikat: 'HTTP 500' });
  assert.throws(() => zglosPR(opcjePR(pb, udawaneGh())), /wszystko albo nic/);
});

// ── Zgłoszenie problemu (issue) ────────────────────────────────────────────────────────────────────────

function przygotujIssue(t, wynik) {
  const k = tymczasowy(t);
  const wynikDir = join(k, 'wynik'), podsumowanie = join(k, 'podsumowanie.md');
  mkdirSync(wynikDir);
  if (wynik) writeFileSync(join(wynikDir, 'wynik.json'), JSON.stringify(wynik));
  writeFileSync(podsumowanie, '');
  return { wynikDir, podsumowanie };
}
const opcjeIssue = (p, gh, extra = {}) => ({
  wynikDir: p.wynikDir, tryb: 'normalny', etap: 'pobierz', wynikZadania: 'failure', uruchom: gh.uruchom, log: () => {},
  podsumowanie: p.podsumowanie, osoba: 'wlascicielka', repoGh: 'przyklad/repo', przebieg: 'https://github.com/przyklad/repo/actions/runs/1', dzis: '2026-12-09', ...extra,
});

test('issue: tytuł, przypisanie i wzmianka @, komunikat błędu z zadania „Pobierz”', (t) => {
  const p = przygotujIssue(t, { stan: 'blad', komunikat: 'HTTP 500' });
  const gh = udawaneGh();
  const w = zglosProblem(opcjeIssue(p, gh));
  assert.equal(w.tytul, '[Robot OSIRIS] Problem z historią RCE – 09.12.2026');
  assert.equal(w.przypisane, true);
  const create = gh.polecenia.filter((c) => c.startsWith('gh issue create'));
  assert.equal(create.length, 1);
  assert.match(create[0], /--assignee wlascicielka$/);
  const tresc = readFileSync(join(p.wynikDir, 'opis-issue.md'), 'utf-8');
  assert.match(tresc, /^@wlascicielka – /);
  assert.match(tresc, /pobieranie z API PSE/);
  assert.match(tresc, /`HTTP 500`/);
  assert.match(tresc, /wszystko albo nic/);
  assert.doesNotMatch(tresc, /SYMULACJA/);
  assert.match(readFileSync(p.podsumowanie, 'utf-8'), /przypisane do wlascicielka/);
});

test('issue: gh odrzuca przypisanie → issue bez przypisania, wzmianka zostaje, zdanie w podsumowaniu; ciche pominięcie też opisane', (t) => {
  const p = przygotujIssue(t, { stan: 'blad', komunikat: 'HTTP 500' });
  const gh = udawaneGh({ bledy: [['--assignee', 'GraphQL: Resource not accessible by integration (addAssigneesToAssignable)']] });
  const w = zglosProblem(opcjeIssue(p, gh));
  assert.equal(w.akcja, 'issue');
  assert.equal(w.przypisane, false);
  const create = gh.polecenia.filter((c) => c.startsWith('gh issue create'));
  assert.equal(create.length, 2);
  assert.doesNotMatch(create[1], /--assignee/);
  assert.match(readFileSync(join(p.wynikDir, 'opis-issue.md'), 'utf-8'), /^@wlascicielka/);
  const pods = readFileSync(p.podsumowanie, 'utf-8');
  assert.match(pods, /GitHub odrzucił przypisanie .* tworzę issue bez przypisania; powiadomienie przez wzmiankę @wlascicielka/);
  assert.match(pods, /bez przypisania: https:/);
  // GitHub przyjmuje polecenie, ale po cichu pomija assignee
  const p2 = przygotujIssue(t, { stan: 'blad', komunikat: 'HTTP 500' });
  const cicho = udawaneGh({ przypisani: [''] });
  assert.equal(zglosProblem(opcjeIssue(p2, cicho)).przypisane, false);
  assert.match(readFileSync(p2.podsumowanie, 'utf-8'), /po cichu pominął assignee wlascicielka/);
});

test('issue: bez duplikatów; prefiks testowy i prawdziwy nie blokują się nawzajem', (t) => {
  const p = przygotujIssue(t, { stan: 'blad', komunikat: 'x' });
  const prawdziwe = [{ number: 3, title: `${PREFIKS_ISSUE} – 01.12.2026` }];
  const testowe = [{ number: 4, title: `${PREFIKS_ISSUE_TEST} – 02.12.2026` }];
  assert.equal(zglosProblem(opcjeIssue(p, udawaneGh({ otwarteIssue: prawdziwe }))).akcja, 'juz-zgloszone');
  assert.equal(zglosProblem(opcjeIssue(p, udawaneGh({ otwarteIssue: testowe }))).akcja, 'issue', 'testowe issue nie blokuje prawdziwego');
  const wt = zglosProblem(opcjeIssue(p, udawaneGh({ otwarteIssue: prawdziwe }), { tryb: 'wymus-problem' }));
  assert.equal(wt.akcja, 'issue', 'prawdziwe issue nie blokuje testowego');
  assert.equal(wt.tytul, '[Robot OSIRIS][TEST] Problem z historią RCE – 09.12.2026');
  assert.match(readFileSync(join(p.wynikDir, 'opis-issue.md'), 'utf-8'), /SYMULACJA – tryb wymus-problem/);
  assert.equal(zglosProblem(opcjeIssue(p, udawaneGh({ otwarteIssue: testowe }), { tryb: 'wymus-problem' })).akcja, 'juz-zgloszone');
});

test('issue: błąd w zadaniu „Zgłoś PR” albo przerwane (cancelled) bez wyniku – issue i tak powstaje', (t) => {
  const p = przygotujIssue(t, null);
  const w = zglosProblem(opcjeIssue(p, udawaneGh(), { etap: 'zglos-pr', wynikZadania: 'cancelled' }));
  assert.equal(w.akcja, 'issue');
  const tresc = readFileSync(join(p.wynikDir, 'opis-issue.md'), 'utf-8');
  assert.match(tresc, /zgłoszenie PR \(zadanie „Zgłoś PR”\) – wynik zadania: `cancelled`/);
  assert.match(tresc, /Komunikat:\*\* brak \(zadanie przerwane/);
  assert.match(trescIssue({ tryb: 'normalny', etap: 'pobierz', wynikZadania: 'failure', komunikat: 'zły `znak`\nlinia', osoba: null }), /`zły  znak  linia`/);
});

// ── Plik workflow ──────────────────────────────────────────────────────────────────────────────────────

test('workflow robot-rce.yml: uprawnienia, cron, bez sekretów, bez znacznika pomijania budowy, jedyny push na robot-osiris/…, bez scalania', () => {
  const yml = readFileSync(join(REPO, '.github', 'workflows', 'robot-rce.yml'), 'utf-8');
  const zglos = readFileSync(join(REPO, 'scripts', 'rce-historia', 'zglos.mjs'), 'utf-8');
  const robotJs = readFileSync(join(REPO, 'scripts', 'rce-historia', 'robot.mjs'), 'utf-8');
  const linie = yml.split('\n');
  const kod = linie.filter((l) => !l.trim().startsWith('#'));
  // cron dokładnie jak w decyzji Ani 9.12.2026
  assert.deepEqual(linie.filter((l) => /^\s*- cron:/.test(l)).map((l) => l.trim()), ['- cron: "41 6 * * 1"', '- cron: "41 6 * * 2"']);
  assert.match(yml, /options: \[normalny, proba, wymus-pr, wymus-problem\]/);
  // uprawnienia
  assert.ok(linie.includes('permissions: {}'), 'brak permissions: {} na poziomie całego workflow');
  const zadania = Object.fromEntries(yml.split(/\njobs:\n/)[1].split(/\n(?=  [a-z][a-z-]*:\n)/).map((b) => [b.match(/^  ([a-z-]+):/)[1], b]));
  assert.deepEqual(Object.keys(zadania), ['pobierz', 'zglos-pr', 'zglos-problem']);
  assert.match(zadania.pobierz, /\n    permissions: \{\}\n/);
  assert.match(zadania['zglos-pr'], /\n    permissions:\n      contents: write\n      pull-requests: write\n    steps:/);
  assert.match(zadania['zglos-problem'], /\n    permissions:\n      issues: write\n    steps:/);
  for (const [nazwa, blok] of Object.entries(zadania)) assert.match(blok, /\n    timeout-minutes: \d+\n/, `timeout-minutes w zadaniu ${nazwa}`);
  assert.equal((kod.join('\n').match(/write/g) ?? []).length, 3, 'write tylko w trzech uprawnieniach wyżej');
  // bez sekretów, bez pakietów, akcje przypięte do pełnego SHA
  assert.doesNotMatch(yml, /secrets\./);
  assert.doesNotMatch(kod.join('\n'), /\bnpm\b/, 'sam Node – bez npm ci i pakietów');
  for (const l of linie.filter((x) => /^\s*uses:/.test(x))) assert.match(l, /@[0-9a-f]{40} # v\d/, l);
  // bez znacznika pomijania budowy Cloudflare (Ania chce podglądu gałęzi)
  assert.doesNotMatch(yml + zglos + robotJs, /CF-Pages-Skip/i);
  // jedyny push – w zglos.mjs, na gałąź robot-osiris/…; w workflow żadnego push; nigdzie scalania
  assert.ok(!kod.some((l) => /\bgit\b.*\bpush\b/.test(l)), 'push tylko w zglos.mjs');
  assert.equal((zglos.match(/'push'/g) ?? []).length, 1);
  assert.match(zglos, /run\('git', \['push', '-q', 'origin', `HEAD:refs\/heads\/\$\{galaz\}`\]\)/);
  assert.match(zglos, /export const GALAZ_ROBOTA = 'robot-osiris\/';/);
  assert.doesNotMatch(yml + zglos + robotJs, /merge/i);
  // warunki zadań
  const warunek = (blok) => blok.match(/\n    if: (.+)\n/)[1];
  assert.match(warunek(zadania['zglos-pr']), /^inputs\.tryb != 'proba' && /);
  const w = warunek(zadania['zglos-problem']);
  assert.match(w, /^always\(\) && inputs\.tryb != 'proba' && /);
  for (const z of ["needs.pobierz.result == 'failure'", "needs.pobierz.result == 'cancelled'", "needs.zglos-pr.result == 'failure'", "needs.zglos-pr.result == 'cancelled'"]) {
    assert.ok(w.includes(z), `warunek zglos-problem: ${z}`);
  }
  assert.match(zadania['zglos-problem'], /\n    needs: \[pobierz, zglos-pr\]\n/);
  assert.match(yml, /\nconcurrency:\n  group: robot-rce\n  cancel-in-progress: false\n/);
});
