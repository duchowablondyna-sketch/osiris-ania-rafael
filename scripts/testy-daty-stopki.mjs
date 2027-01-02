// Daty w stopce i w tekstach o danych (S1, decyzje Ani 11.12.2026).
// 1. Gotowa strona (dist/): 4 wpisy stopki – moce PSE, wykaz rozdzielni, PGE, Energa – mają daty „stan na” i „pobrano”
//    z plików public/data/ (te same pola co sekcje na mapie i linijka „stan na” z D6.2c); format liczony tu niezależnie.
// 2. W tych 4 kluczach słowników nie ma dat wpisanych ręcznie – tylko znaczniki {{@dane:plik:pole}}.
// 3. Zdanie „wykaz starszy niż moce” jest prawdziwe (stan wykazu < stan mocy).
// 4. Kwartał PGE w tytule dokumentu (PL i EN) zgadza się z nazwą dokumentu w osd-pge.json.
// 5. Inne daty z plików: KOBiZE (scripts/karta/licz.mjs), Raport KSE (moc zainstalowana), model sieci Energi (lata[0]).
// Daty ręczne (bez pliku z datą): te same daty po polsku i po angielsku; ta sama data w kilku kluczach – zgodna; wydanie GEM
// zgodne z atrybucją w zrodla-gem.geojson. Punkt 6 (stopka = linijka „stan na” w panelu GDZIE) – scripts/testy-przegladarka.mjs.
// Uruchomienie: po zbudowaniu strony (npm run sprawdz buduje ją przed testami): node --test scripts/testy-daty-stopki.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';
import { wypelnij } from './jezyki.mjs';

const KATALOG = resolve(import.meta.dirname, '..');
const czytaj = (sciezka) => JSON.parse(readFileSync(join(KATALOG, sciezka), 'utf-8'));
const MOCE = czytaj('public/data/moce-pse.json');
const WYKAZ = czytaj('public/data/rozdzielnie-pse.json');
const PGE = czytaj('public/data/osd-pge.json');
const ENERGA = czytaj('public/data/osd-energa.json');
const GEM = czytaj('public/data/zrodla-gem.geojson');
const MOC_KSE = czytaj('scripts/karta/moc-zainstalowana-pse-2025.json');

// Format dat niezależny od kodu strony: PL 03.12.2026, EN 3 Dec 2026 (skróty miesięcy en-GB, wrzesień „Sept”).
const MIESIACE_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const dataPl = (d) => d.split('-').reverse().join('.');
const dataEn = (d) => {
  const [r, m, dz] = d.split('-');
  return `${Number(dz)} ${MIESIACE_EN[Number(m) - 1]} ${r}`;
};
const bezHtml = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Wpis stopki → zdania z datami, których oczekujemy (PL, EN).
const WPISY = [
  {
    klucz: 'stopka.moce',
    pl: [`stan na ${dataPl(MOCE.stan_na)}, dokument pobrany ${dataPl(MOCE.zrodlo.pobrano)}`],
    en: [`as of ${dataEn(MOCE.stan_na)}, document retrieved ${dataEn(MOCE.zrodlo.pobrano)}`],
  },
  {
    klucz: 'stopka.wykaz',
    pl: [`stan na ${dataPl(WYKAZ.stan_na)} (starszy niż moce – stan na ${dataPl(MOCE.stan_na)}), plik pobrany ${dataPl(WYKAZ.zrodlo.pobrano)}`],
    en: [`as of ${dataEn(WYKAZ.stan_na)} (older than the capacities – as of ${dataEn(MOCE.stan_na)}), file retrieved ${dataEn(WYKAZ.zrodlo.pobrano)}`],
  },
  {
    klucz: 'stopka.osd_pge',
    pl: [`stan na ${dataPl(PGE.zrodlo.stan_na)}, plik pobrany ${dataPl(PGE.zrodlo.pobrano)}`],
    en: [`as of ${dataEn(PGE.zrodlo.stan_na)}, file retrieved ${dataEn(PGE.zrodlo.pobrano)}`],
  },
  {
    klucz: 'stopka.osd_energa',
    pl: [`stan na ${dataPl(ENERGA.zrodlo.stan_na)}, plik pobrany ${dataPl(ENERGA.zrodlo.pobrano)}`],
    en: [`as of ${dataEn(ENERGA.zrodlo.stan_na)}, file retrieved ${dataEn(ENERGA.zrodlo.pobrano)}`],
  },
];

// Wpisy stopki „siec” z gotowej strony – w kolejności ze stopki: moce, wykaz, PGE, Energa.
const STRONY = { pl: ['index.html', 'mapa/index.html'], en: ['en/index.html', 'en/map/index.html'] };
const wpisyZeStrony = (plik) => {
  const html = readFileSync(join(KATALOG, 'dist', plik), 'utf-8');
  return [...html.matchAll(/<span data-zrodlo="siec">([\s\S]*?)<\/span>\s*(?=<span data-zrodlo|\S)/g)].map((m) => bezHtml(m[1]));
};

test('1. stopka na gotowej stronie: daty moce / wykaz / PGE / Energa z plików danych (PL i EN)', () => {
  assert.ok(existsSync(join(KATALOG, 'dist', 'index.html')), 'Brak dist/ – najpierw zbuduj stronę (npm run sprawdz robi to sam)');
  for (const [jezyk, pliki] of Object.entries(STRONY)) {
    for (const plik of pliki) {
      const wpisy = wpisyZeStrony(plik);
      assert.equal(wpisy.length, 4, `${plik}: oczekiwano 4 wpisów stopki data-zrodlo="siec", jest ${wpisy.length}`);
      WPISY.forEach((w, i) => {
        for (const zdanie of w[jezyk]) assert.ok(wpisy[i].includes(zdanie), `${plik} – ${w.klucz}: brak „${zdanie}”\n  jest: ${wpisy[i]}`);
      });
      assert.ok(!readFileSync(join(KATALOG, 'dist', plik), 'utf-8').includes('{{'), `${plik}: został znacznik {{…}}`);
    }
  }
});

test('1b. stopka idzie za plikiem danych: inna data w moce-pse.json → inna data w stopce', () => {
  const dane = { 'moce-pse': { ...MOCE, stan_na: '2027-01-15', zrodlo: { ...MOCE.zrodlo, pobrano: '2027-01-20' } }, 'rozdzielnie-pse': WYKAZ, 'osd-pge': PGE, 'osd-energa': ENERGA };
  assert.match(bezHtml(wypelnij('{{stopka.moce}}', 'pl', 'mapa', dane)), /stan na 15\.01\.2027, dokument pobrany 20\.01\.2027/);
  assert.match(bezHtml(wypelnij('{{stopka.moce}}', 'en', 'mapa', dane)), /as of 15 Jan 2027, document retrieved 20 Jan 2027/);
  assert.throws(() => wypelnij('{{@dane:moce-pse:nie_ma}}', 'pl', 'mapa', dane), /Brak pola „nie_ma”/);
  assert.throws(() => wypelnij('{{@dane:kalendarz:stan_na}}', 'pl', 'mapa', dane), /Nieznany plik danych/);
});

// Daty cyfrowe: 03.12.2026, 3.12.2026, 3 Dec 2026, 30 Sept 2026.
const DATA_CYFROWA = /\b\d{1,2}\.\d{1,2}\.\d{4}\b|\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b/;

test('2. w 4 kluczach stopki nie ma dat wpisanych ręcznie – tylko znaczniki {{@dane:…}}', () => {
  for (const [nazwa, slownik] of Object.entries({ pl, en })) {
    for (const { klucz } of WPISY) {
      const tekst = slownik[klucz];
      const data = tekst.replace(/\{\{@dane:[^}]+\}\}/g, '').match(DATA_CYFROWA);
      assert.equal(data, null, `${nazwa}.js – ${klucz}: data wpisana ręcznie „${data?.[0]}” (ma być {{@dane:plik:pole}})`);
      assert.match(tekst, /\{\{@dane:[\w-]+:[\w.]+\}\}/, `${nazwa}.js – ${klucz}: brak znacznika daty`);
    }
  }
});

test('3. „wykaz starszy niż moce” – stan wykazu wcześniejszy niż stan mocy', () => {
  assert.ok(
    WYKAZ.stan_na < MOCE.stan_na,
    `rozdzielnie-pse.json stan_na ${WYKAZ.stan_na} nie jest starszy niż moce-pse.json stan_na ${MOCE.stan_na} – zmień zdanie „starszy niż moce” w stopka.wykaz (PL i EN)`,
  );
});

test('4. kwartał PGE w stopce = nazwa dokumentu w osd-pge.json', () => {
  const kw = PGE.zrodlo.nazwa.match(/([IV]+) kwartał (\d{4})/);
  assert.ok(kw, `osd-pge.json: w nazwie dokumentu brak „… kwartał RRRR”: ${PGE.zrodlo.nazwa}`);
  const [, rzymski, rok] = kw;
  const q = { I: 1, II: 2, III: 3, IV: 4 }[rzymski];
  assert.ok(pl['stopka.osd_pge'].includes(`– ${rzymski} kwartał ${rok}`), `pl.js – stopka.osd_pge: brak „– ${rzymski} kwartał ${rok}”`);
  assert.ok(en['stopka.osd_pge'].includes(`– Q${q} ${rok}`), `en.js – stopka.osd_pge: brak „– Q${q} ${rok}”`);
});

test('5. KOBiZE, Raport KSE i model sieci Energi – zgodne z danymi', () => {
  const kobize = readFileSync(join(KATALOG, 'scripts/karta/licz.mjs'), 'utf-8').match(/kobize: \{ kg_mwh: (\d+), rok: (\d{4})/);
  assert.ok(kobize, 'scripts/karta/licz.mjs: nie znaleziono „kobize: { kg_mwh: …, rok: … }”');
  const [, kg, rokKobize] = kobize;
  for (const s of [pl, en]) assert.match(s['met.kobize'], new RegExp(`${kg} kg CO<sub>2</sub>/MWh \\(${rokKobize}\\)`), 'met.kobize: inne kg/MWh albo rok niż w scripts/karta/licz.mjs');
  const rokKse = MOC_KSE.stan_na.slice(0, 4);
  assert.ok(pl['karta.raport_kse'].includes(`Raport ${rokKse} KSE`), `pl.js – karta.raport_kse: nie „Raport ${rokKse} KSE” (stan_na ${MOC_KSE.stan_na})`);
  assert.ok(en['karta.raport_kse'].includes(`KSE Report ${rokKse}`), `en.js – karta.raport_kse: nie „KSE Report ${rokKse}”`);
  const rokModelu = ENERGA.lata[0];
  assert.match(pl['osd.energa.wiersz_grupa']('X', 'Y'), new RegExp(`model sieci na ${rokModelu}[ \u00a0]r\\.`), `pl.js – osd.energa.wiersz_grupa: nie rok ${rokModelu}`);
  assert.ok(en['osd.energa.wiersz_grupa']('X', 'Y').includes(`network model for ${rokModelu}`), `en.js – osd.energa.wiersz_grupa: nie rok ${rokModelu}`);
});

// Daty ręczne → wspólna postać: RRRR-MM-DD, RRRR-MM, RRRR-Qn, RRRR (każda tyle razy, ile stoi w tekście).
const MIESIACE_PL = ['stycz', 'lut', 'mar', 'kwie', 'maj', 'czerw', 'lip', 'sierp', 'wrze', 'październik', 'listopad', 'grud'];
const MIESIACE_EN_PELNE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const RZYMSKIE = { I: 1, II: 2, III: 3, IV: 4 };
const dwie = (n) => String(n).padStart(2, '0');
function datyWTekscie(tekst, jezyk) {
  let t = bezHtml(tekst).replace(/https?:\S+/g, '');
  const wynik = [];
  const wez = (wzor, naDate) => {
    t = t.replace(wzor, (...m) => {
      wynik.push(naDate(m));
      return ' ';
    });
  };
  if (jezyk === 'pl') {
    wez(/\b(\d{1,2})\.(\d{2})\.(\d{4})\b/g, (m) => `${m[3]}-${m[2]}-${dwie(m[1])}`);
    wez(/\b(\d{2})\.(\d{4})\b/g, (m) => `${m[2]}-${m[1]}`);
    wez(/\b([IV]+) (?:kw\.|kwarta\w*) (\d{4})/g, (m) => `${m[2]}-Q${RZYMSKIE[m[1]]}`);
    wez(/\b(stycz|lut|mar|kwie|maj|czerw|lip|sierp|wrze|październik|listopad|grud)[a-ząćęłńóśźż]* (\d{4})/gi, (m) => `${m[2]}-${dwie(MIESIACE_PL.indexOf(m[1].toLowerCase()) + 1)}`);
  } else {
    wez(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)[a-z]* (\d{4})\b/g, (m) => `${m[3]}-${dwie(MIESIACE_EN.findIndex((x) => x.startsWith(m[2].slice(0, 3))) + 1)}-${dwie(m[1])}`);
    wez(/\b(\d{2})\/(\d{4})\b/g, (m) => `${m[2]}-${m[1]}`);
    wez(/\bQ([1-4]) (\d{4})/g, (m) => `${m[2]}-Q${m[1]}`);
  }
  // Pełne nazwy miesięcy po angielsku stoją też w tekście PL (np. „September 2026 release”, „August 2004”).
  wez(new RegExp(`\\b(${MIESIACE_EN_PELNE.join('|')}) (\\d{4})`, 'g'), (m) => `${m[2]}-${dwie(MIESIACE_EN_PELNE.indexOf(m[1]) + 1)}`);
  wez(/\b((?:19|20)\d{2})\b/g, (m) => m[1]);
  return wynik.sort();
}

// Klucze z datami ręcznymi (komentarz „Data ręczna” w obu słownikach).
const RECZNE = [
  'mapa.slonce_prosumenci',
  'stopka.prosumenci',
  'stopka.morskie',
  'leg.morskie_opis',
  'farmy.pokaz.brak',
  'farmy.korekta.baltic_power',
  'stopka.baltic',
  'stopka.ladowe',
  'stopka.pv',
  'stopka.dane',
  'tytulowa.wegiel_zrodlo',
  'tytulowa.ladowe_zrodlo',
  'gem.wlasciciel_podpis',
  'met.co2',
];

test('daty ręczne: te same daty po polsku i po angielsku', () => {
  for (const klucz of RECZNE) {
    const p = datyWTekscie(pl[klucz], 'pl');
    assert.ok(p.length, `${klucz}: nie znaleziono żadnej daty w pl.js`);
    assert.deepEqual(datyWTekscie(en[klucz], 'en'), p, `${klucz}: inne daty w en.js niż w pl.js`);
  }
});

test('daty ręczne: ta sama data w kilku kluczach – zgodna', () => {
  const daty = (k) => datyWTekscie(pl[k], 'pl');
  for (const d of daty('mapa.slonce_prosumenci')) assert.ok(daty('stopka.prosumenci').includes(d), `prosumenci: data ${d} z mapa.slonce_prosumenci nie stoi w stopka.prosumenci`);
  for (const k of ['stopka.morskie', 'leg.morskie_opis', 'farmy.pokaz.brak']) assert.ok(daty(k).includes('2024-01'), `${k}: brak „styczeń 2024” (lista MKiŚ)`);
  const wydanie = GEM.atrybucja.match(/(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4}) release/);
  assert.ok(wydanie, `zrodla-gem.geojson: w atrybucji brak „<miesiąc> RRRR release”: ${GEM.atrybucja}`);
  for (const s of [pl, en]) assert.ok(s['stopka.ladowe'].includes(wydanie[0]), `stopka.ladowe: wydanie GEM inne niż w zrodla-gem.geojson („${wydanie[0]}”)`);
  // Farmy fotowoltaiczne (F1): to samo wydanie i miesiąc danych co w nagłówku farmy-pv.geojson.
  const pv = czytaj('public/data/farmy-pv.geojson');
  for (const s of [pl, en]) assert.ok(s['stopka.pv'].includes(pv.atrybucja.match(/\w+ \d{4} release/)[0]), 'stopka.pv: wydanie GEM inne niż w farmy-pv.geojson');
  assert.ok(daty('stopka.pv').includes(pv.dane), `stopka.pv: brak miesiąca danych ${pv.dane}`);
});
