// Kalkulator kosztu energii po RCE (E2, PR 2; decyzje Ani 3.12.2026) – testy obliczeń (src/kalkulator-rce-licz.js).
// Uruchom: node --test scripts/testy-kalkulator.mjs (także w npm run sprawdz).
// Dane testowe są SYNTETYCZNE (PRZYKŁAD TESTOWY) – ceny wymyślone, wyniki policzone ręcznie w komentarzach.
// Jedna kontrola na prawdziwym pliku: doba 27.11.2026, godz. 0–2 (średnie sprawdzone przez Anię na raporty.pse.pl
// 3.12.2026) – pomijana, gdy okno pliku już tej doby nie obejmuje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import {
  policz, okres, dobyOkresu, wGodzinach, roboczy, trzyCyfry, datyPobrania, ostatniaDoba, plusDni, CALA_DOBA,
} from '../src/kalkulator-rce-licz.js';
import { liczDobe, kwadransowDoby, polnocPL, KWADRANS_MS } from './rce-historia/licz.mjs';

const KATALOG = resolve(import.meta.dirname, '..');

// ── PRZYKŁAD TESTOWY: historia w kształcie rce-historia.json ─────────────────────────────────────────────
// Godziny doby jak w pliku: zwykła doba 0–23; 29.03.2026 bez godziny 2 (23 h); 25.10.2026 godzina 2 dwa razy (25 h).
const godzinyDoby = (d) => {
  const n = kwadransowDoby(d) / 4;
  if (n === 23) return [0, 1, ...Array.from({ length: 21 }, (_, i) => i + 3)];
  if (n === 25) return [0, 1, 2, 2, ...Array.from({ length: 21 }, (_, i) => i + 3)];
  return Array.from({ length: 24 }, (_, i) => i);
};
const dobaTestowa = (d, cena = (h) => 100 + h, ujemne = () => 0) => {
  const godz = godzinyDoby(d);
  return { od_utc: new Date(polnocPL(d)).toISOString().replace('.000', ''), godz, srednia: godz.map((h, i) => cena(h, i, d)), ujemne: godz.map((h, i) => ujemne(h, i, d)) };
};
// 30 dób kończących się na `koniec` (włącznie) – pełny okres „ostatnie 30 dni”.
function historiaTestowa(koniec, { dni = 30, cena, ujemne, bez = [] } = {}) {
  const doby = {};
  for (let i = dni - 1; i >= 0; i--) {
    const d = plusDni(koniec, -i);
    if (!bez.includes(d)) doby[d] = dobaTestowa(d, cena, ujemne);
  }
  return {
    meta: {
      okres: { od: plusDni(koniec, -(dni - 1)), do: koniec },
      pobrania_miesiecy: { [koniec.slice(0, 7)]: '2026-12-03T07:20:23.047Z' },
      przetworzenie: { tekst: 'Informacja została przetworzona w całości lub w części.' },
    },
    doby,
    brakujace: bez.map((d) => ({ doba: d, powod: 'PRZYKŁAD TESTOWY' })),
  };
}

const prawie = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

// ── Okres i dni ─────────────────────────────────────────────────────────────────────────────────────────

test('okres: 30 dni i 12 pełnych miesięcy liczone od ostatniej doby w pliku (nie od dziś)', () => {
  const h = (koniec) => ({ meta: { okres: { do: koniec } }, doby: {}, brakujace: [] });
  assert.deepEqual(okres(h('2026-12-02'), '30'), { od: '2026-11-03', do: '2026-12-02' });
  // Ostatnia doba nie kończy miesiąca → grudzień niepełny, 12 miesięcy: XII 2025 – XI 2026.
  assert.deepEqual(okres(h('2026-12-02'), '12m'), { od: '2025-12-01', do: '2026-11-30' });
  // Ostatnia doba = ostatni dzień miesiąca → ten miesiąc jest pełny i się liczy.
  assert.deepEqual(okres(h('2026-11-30'), '12m'), { od: '2025-12-01', do: '2026-11-30' });
  assert.deepEqual(okres(h('2026-03-01'), '12m'), { od: '2025-03-01', do: '2026-02-28' });
  assert.equal(dobyOkresu(okres(h('2026-11-30'), '12m')).length, 365);
  // Bez meta – najpóźniejsza doba z danych (pełna albo brakująca).
  assert.equal(ostatniaDoba({ doby: { '2026-11-01': {} }, brakujace: [{ doba: '2026-11-02' }] }), '2026-11-02');
  assert.equal(okres({ doby: {}, brakujace: [] }, '30'), null);
});

test('dni: poniedziałek–piątek według daty doby; święta jak zwykłe dni', () => {
  assert.equal(roboczy('2026-11-27'), true); // piątek
  assert.equal(roboczy('2026-11-28'), false); // sobota
  assert.equal(roboczy('2026-11-29'), false); // niedziela
  assert.equal(roboczy('2026-11-30'), true); // poniedziałek
  assert.equal(roboczy('2026-11-11'), true); // Święto Niepodległości (środa) – liczone jak zwykły dzień
  // Listopad 2026 (1.11 – niedziela): 21 dni roboczych.
  const w = policz({ historia: historiaTestowa('2026-11-30'), mw: 1, godziny: CALA_DOBA, dni: 'robocze', rodzajOkresu: '30' });
  assert.equal(w.dobWOkresie, 21);
  assert.equal(w.godzin, 21 * 24);
});

test('godziny: cała doba, od–do, zmiana nocna przez północ (22–6), „od” = „do” – błąd', () => {
  const wybrane = (g) => Array.from({ length: 24 }, (_, h) => h).filter((h) => wGodzinach(h, g));
  assert.deepEqual(wybrane(CALA_DOBA), Array.from({ length: 24 }, (_, h) => h));
  assert.deepEqual(wybrane({ od: 8, do: 16 }), [8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(wybrane({ od: 22, do: 6 }), [0, 1, 2, 3, 4, 5, 22, 23]);
  assert.deepEqual(wybrane({ od: 23, do: 24 }), [23]);
  assert.deepEqual(wybrane({ od: 8, do: 8 }), []);
  const historia = historiaTestowa('2026-11-30');
  assert.deepEqual(policz({ historia, mw: 1, godziny: { od: 8, do: 8 }, dni: 'wszystkie', rodzajOkresu: '30' }), { blad: 'godziny' });
  assert.deepEqual(policz({ historia, mw: 0, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' }), { blad: 'mw' });
});

// ── Liczenie ────────────────────────────────────────────────────────────────────────────────────────────

test('przykład ręczny: cena godziny h = 100 + h zł/MWh, 30 dób, 2 MW', () => {
  const historia = historiaTestowa('2026-11-30');
  // Cała doba: Σ(100+h) dla h = 0…23 = 2400 + 276 = 2676 zł/MWh·h na dobę; 30 dób × 2676 × 2 MW = 160 560 zł.
  const w = policz({ historia, mw: 2, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(w.godzin, 720);
  assert.equal(w.energiaMwh, 1440);
  prawie(w.koszt, 160560);
  prawie(w.srednia, 111.5); // 2676 / 24
  assert.deepEqual(w.okres, { od: '2026-11-01', do: '2026-11-30' });
  // 8–16: Σ(108…115) = 8 × 111,5 = 892; 30 × 892 × 2 = 53 520 zł; średnia 111,5.
  const w2 = policz({ historia, mw: 2, godziny: { od: 8, do: 16 }, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(w2.godzin, 240);
  prawie(w2.koszt, 53520);
  prawie(w2.srednia, 111.5);
  // 22–6: godziny 22, 23, 0…5 → (122 + 123 + 100 + … + 105) = 245 + 615 = 860; 30 × 860 × 2 = 51 600 zł.
  const w3 = policz({ historia, mw: 2, godziny: { od: 22, do: 6 }, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(w3.godzin, 240);
  prawie(w3.koszt, 51600);
  // „1,5” MW: 1,5 × 30 × 2676 = 120 420 zł.
  prawie(policz({ historia, mw: 1.5, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' }).koszt, 120420);
});

test('najtańsze i najdroższe godziny – ze wszystkich 24 godzin, wybrane zaznaczone, remis: wcześniejsza godzina', () => {
  const historia = historiaTestowa('2026-11-30', { cena: (h) => (h >= 10 && h <= 14 ? 50 : 200 + h) });
  const w = policz({ historia, mw: 1, godziny: { od: 0, do: 11 }, dni: 'wszystkie', rodzajOkresu: '30' });
  // 10–14 po 50 zł – remis pięciu godzin → trzy najwcześniejsze: 10, 11, 12; tylko 10 jest w wybranych (0–11).
  assert.deepEqual(w.najtansze.map((p) => [p.godz, p.srednia, p.wybrana]), [[10, 50, true], [11, 50, false], [12, 50, false]]);
  assert.deepEqual(w.najdrozsze.map((p) => p.godz), [23, 22, 21]);
  assert.equal(w.profil.length, 24);
});

test('doby zmiany czasu: 29.03.2026 – 23 godziny (bez 2:00), 25.10.2026 – 25 godzin (2:00 dwa razy)', () => {
  const marzec = historiaTestowa('2026-03-31'); // 2.03–31.03
  assert.equal(marzec.doby['2026-03-29'].godz.length, 23);
  const caly = policz({ historia: marzec, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(caly.godzin, 30 * 24 - 1);
  const druga = policz({ historia: marzec, mw: 1, godziny: { od: 2, do: 3 }, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(druga.godzin, 29); // w dobie 29.03 godziny 2:00 nie było
  const pazdziernik = historiaTestowa('2026-10-31'); // 2.10–31.10
  assert.equal(pazdziernik.doby['2026-10-25'].godz.length, 25);
  assert.equal(policz({ historia: pazdziernik, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' }).godzin, 30 * 24 + 1);
  const druga10 = policz({ historia: pazdziernik, mw: 3, godziny: { od: 2, do: 3 }, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(druga10.godzin, 31); // 25.10 – obie godziny 2:00
  prawie(druga10.koszt, 3 * 31 * 102);
});

test('ceny ujemne: obniżają koszt, liczone są tylko kwadranse z wybranych godzin', () => {
  // Godziny 12–13: średnia −40 zł/MWh, 4 kwadranse ujemne; godzina 14: 2 ujemne kwadranse, średnia 10.
  const historia = historiaTestowa('2026-11-30', {
    cena: (h) => (h === 12 || h === 13 ? -40 : h === 14 ? 10 : 100),
    ujemne: (h) => (h === 12 || h === 13 ? 4 : h === 14 ? 2 : 0),
  });
  const w = policz({ historia, mw: 5, godziny: { od: 12, do: 14 }, dni: 'wszystkie', rodzajOkresu: '30' });
  prawie(w.koszt, 5 * 30 * 2 * -40); // −12 000 zł
  prawie(w.srednia, -40);
  assert.equal(w.ujemne, 30 * 8);
  const caly = policz({ historia, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(caly.ujemne, 30 * 10);
  prawie(caly.koszt, 30 * (21 * 100 - 80 + 10));
  assert.deepEqual(caly.najtansze.map((p) => p.godz), [12, 13, 14]);
});

test('doby brakujące: wypisane, nie liczone i nie uzupełniane', () => {
  const historia = historiaTestowa('2026-11-30', { bez: ['2026-11-10', '2026-11-28'] });
  const w = policz({ historia, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.deepEqual(w.brakujace, ['2026-11-10', '2026-11-28']);
  assert.equal(w.dobPoliczonych, 28);
  assert.equal(w.dobWOkresie, 30);
  prawie(w.koszt, 28 * 2676); // bez dopisywania brakujących dób
  // Poniedziałek–piątek: sobota 28.11 nie jest w wybranych dniach – nie jest wymieniana.
  const r = policz({ historia, mw: 1, godziny: CALA_DOBA, dni: 'robocze', rodzajOkresu: '30' });
  assert.deepEqual(r.brakujace, ['2026-11-10']);
  // Doba, której w ogóle nie ma w pliku (ani w doby, ani w brakujace) – też jako brak.
  delete historia.doby['2026-11-11'];
  assert.deepEqual(policz({ historia, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' }).brakujace, ['2026-11-10', '2026-11-11', '2026-11-28']);
  // Same braki → komunikat, nie zero.
  const pusta = { meta: { okres: { do: '2026-11-30' } }, doby: {}, brakujace: [] };
  assert.equal(policz({ historia: pusta, mw: 1, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' }).blad, 'brak-godzin');
});

test('dowód: przy stałej mocy koszt z kwadransów = koszt ze średnich godzinowych (także doby 23 i 25 h)', () => {
  for (const d of ['2026-11-15', '2026-03-29', '2026-10-25']) {
    const n = kwadransowDoby(d);
    const start = polnocPL(d);
    // Ceny kwadransów z 2 miejscami po przecinku, różne w obrębie godziny, część ujemna.
    const ceny = Array.from({ length: n }, (_, i) => Math.round(((i * 7919) % 120000) - 20000 + (i % 7) * 13) / 100);
    const rekordy = ceny.map((c, i) => ({
      business_date: d,
      dtime_utc: new Date(start + (i + 1) * KWADRANS_MS).toISOString().slice(0, 19).replace('T', ' '),
      rce_pln: c,
    }));
    const wynik = liczDobe(d, rekordy);
    assert.ok(wynik.ok, wynik.powod);
    const historia = { meta: { okres: { do: d } }, doby: { [d]: wynik.dane }, brakujace: [] };
    const mw = 7.5;
    const zKwadransow = ceny.reduce((s, c) => s + mw * 0.25 * c, 0);
    const w = policz({ historia, mw, godziny: CALA_DOBA, dni: 'wszystkie', rodzajOkresu: '30' });
    assert.equal(w.godzin, n / 4);
    // Średnie w pliku zaokrąglone do 0,01 zł/MWh → różnica najwyżej 0,005 zł/MWh × MW × h.
    assert.ok(Math.abs(w.koszt - zKwadransow) <= 0.005 * mw * w.godzin + 1e-9, `${d}: ${w.koszt} vs ${zKwadransow}`);
  }
});

test('kontrola Ani (prawdziwy plik): 5 MW, doba 27.11.2026, godz. 0–2 → 5 × (1016,78 + 976,61) = 9966,95 zł', (t) => {
  const plik = JSON.parse(readFileSync(resolve(KATALOG, 'public/data/rce-historia.json'), 'utf-8'));
  const doba = plik.doby['2026-11-27'];
  if (!doba) return t.skip('okno pliku nie obejmuje już doby 27.11.2026');
  const historia = { meta: { okres: { do: '2026-11-27' } }, doby: { '2026-11-27': doba }, brakujace: [] };
  const w = policz({ historia, mw: 5, godziny: { od: 0, do: 2 }, dni: 'wszystkie', rodzajOkresu: '30' });
  assert.equal(w.godzin, 2);
  prawie(w.koszt, 9966.95, 1e-6);
  prawie(w.srednia, (1016.78 + 976.61) / 2, 1e-9);
});

// ── Zapis wyniku ────────────────────────────────────────────────────────────────────────────────────────

test('zaokrąglenie kosztu do 3 cyfr znaczących i zapis słowny (PL i EN)', () => {
  assert.deepEqual(trzyCyfry(4563210), { liczba: 4.56, rzad: 'mln' });
  assert.deepEqual(trzyCyfry(456321), { liczba: 456, rzad: 'tys' });
  assert.deepEqual(trzyCyfry(987.6), { liczba: 988, rzad: '' });
  assert.deepEqual(trzyCyfry(999600), { liczba: 1, rzad: 'mln' });
  assert.deepEqual(trzyCyfry(-12345), { liczba: -12.3, rzad: 'tys' });
  assert.deepEqual(trzyCyfry(2.3456e9), { liczba: 2.35, rzad: 'mld' });
  assert.deepEqual(trzyCyfry(0), { liczba: 0, rzad: '' });
  const nbsp = (s) => s.replaceAll(' ', ' ');
  assert.equal(nbsp(pl['kalk.kwota']('4,56', 'mln')), 'ok. 4,56 mln zł');
  assert.equal(nbsp(pl['kalk.kwota']('456', 'tys')), 'ok. 456 tys. zł');
  assert.equal(nbsp(pl['kalk.kwota']('988', '')), 'ok. 988 zł');
  assert.equal(nbsp(en['kalk.kwota']('4.56', 'mln')), 'approx. PLN 4.56 million');
  assert.equal(nbsp(en['kalk.kwota']('456', 'tys')), 'approx. PLN 456 thousand');
});

test('data pobrania przy wyniku – z miesięcy okresu', () => {
  const historia = {
    meta: { pobrania_miesiecy: { '2025-11': '2026-12-03T07:26:19Z', '2025-12': '2026-12-03T07:27:34Z', '2026-11': '2026-12-03T07:20:23Z', '2026-12': '2026-12-10T08:20:15Z' } },
  };
  assert.deepEqual(datyPobrania(historia, { od: '2025-12-01', do: '2026-11-30' }), { od: '2026-12-03T07:20:23Z', do: '2026-12-03T07:27:34Z' });
  assert.equal(datyPobrania(historia, { od: '2024-01-01', do: '2024-02-01' }), null);
});

test('teksty kalkulatora: te same klucze PL i EN; zastrzeżenia jako objaśnienie SOURCE', () => {
  const kl = (s) => Object.keys(s).filter((k) => k.startsWith('kalk.')).sort();
  assert.deepEqual(kl(pl), kl(en));
  assert.ok(pl['kalk.objasnienie'].startsWith('Objaśnienie SOURCE:'));
  assert.ok(en['kalk.objasnienie'].startsWith('SOURCE explanation:'));
  for (const slowo of ['hurtowej', 'opłat sieciowych', 'mocowej', 'OZE', 'kogeneracyjnej', 'akcyzy', 'VAT', 'marży', 'prognozą', 'ujemne']) {
    assert.ok(pl['kalk.objasnienie'].includes(slowo), `objaśnienie PL bez „${slowo}”`);
  }
  for (const slowo of ['wholesale', 'network charges', 'capacity fee', 'RES', 'CHP', 'excise', 'VAT', 'margin', 'forecast', 'negative']) {
    assert.ok(en['kalk.objasnienie'].includes(slowo), `objaśnienie EN bez „${slowo}”`);
  }
  // Pole kalkulatora ma inne znaczenie niż pole E1 – podpis mówi to wprost.
  assert.ok(pl['kalk.mw_opis'].includes(pl['szukaj.etykieta']));
  assert.ok(en['kalk.mw_opis'].includes(en['szukaj.etykieta']));
});
