// Okienka obiektów z GEM (elektrownie i lądowe farmy wiatrowe) – etap D3, decyzje Ani 10.12.2026.
// Układ W2: tytuł (nazwa dosłownie z GEM) + „nazwa według GEM”, sekcje „Co to jest” i „Czyje i od kiedy”;
// lokalizacja i link GEM.wiki w dolnej linijce źródła. Właściciel dosłownie z GEM (z udziałami),
// podpis „według GEM (wydanie 09.2026)”. Część bez DOM (lata, właściciele, kolejność faz) – testy w Node
// (scripts/testy-okienko-gem.mjs); część z DOM buduje treść okienka (wzór C, src/okienko.js).

import { t, tn } from './jezyk.js';

// „1942” albo „1983–2011” (lata jako napisy z GEM; puste pomijamy). Brak lat → null.
export function zakresLat(lata) {
  const liczby = lata.map((r) => Number.parseInt(r, 10)).filter(Number.isFinite);
  if (!liczby.length) return null;
  const od = Math.min(...liczby);
  const doRoku = Math.max(...liczby);
  return od === doRoku ? String(od) : `${od}–${doRoku}`;
}

// Właściciele bez powtórzeń, w kolejności pierwszego wystąpienia, z liczbą bloków/faz i znacznikiem niepełnego
// właściciela (pole wlasciciel_niepelny z wyciągu). Brak właściciela (null) – osobna pozycja.
export function wlascicieleBezPowtorzen(wpisy) {
  const mapa = new Map();
  for (const w of wpisy) {
    const klucz = w.wlasciciel ?? null;
    if (!mapa.has(klucz)) mapa.set(klucz, { wlasciciel: klucz, ile: 0, niepelny: false });
    const m = mapa.get(klucz);
    m.ile += 1;
    if (w.wlasciciel_niepelny) m.niepelny = true;
  }
  return [...mapa.values()];
}

// Fazy farmy rosnąco (decyzja Ani 10.12.2026): numer fazy liczbowo (1, 2, 10; „2a” po „2”), bez fazy na początku,
// fazy z nazwą (np. „(Łódź)”) na końcu alfabetycznie.
export function posortujFazy(fazy) {
  const klucz = (f) => {
    const faza = f.faza && f.faza !== 'null' ? String(f.faza) : '';
    const m = /^(\d+)([a-z]?)$/i.exec(faza);
    if (!faza) return [0, 0, ''];
    return m ? [1, Number(m[1]), m[2]] : [2, 0, faza];
  };
  return [...fazy].sort((a, b) => {
    const [x, y] = [klucz(a), klucz(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
  });
}

// Właściciele farmy: raz, gdy wszystkie fazy mają tego samego; inaczej przy każdej fazie (etykieta z opisFazy).
export function wlascicieleFarmy(fazy, opisFazy) {
  const wspolny = wlascicieleBezPowtorzen(fazy);
  if (wspolny.length === 1) return wspolny;
  return fazy.map((f) => ({
    wlasciciel: f.wlasciciel ?? null,
    ile: 1,
    niepelny: f.wlasciciel_niepelny === true,
    etykieta: opisFazy(f.faza) || `${f.gem_unit_id}: `,
  }));
}

function dopisz(el, tekst, klasa) {
  const p = document.createElement('span');
  p.className = `okienko-gem__linia${klasa ? ` ${klasa}` : ''}`;
  p.textContent = tekst;
  el.append(p);
  return p;
}

// Linijki właściciela. wlasciciele: [{ wlasciciel, ile, niepelny, etykieta? }]; jednostka: 'liczba.blok' albo null.
function wlasnosc(el, wlasciciele, jednostka) {
  if (!wlasciciele.some((w) => w.wlasciciel)) {
    dopisz(el, t('gem.wlasciciel_brak'));
    return;
  }
  if (wlasciciele.length === 1) {
    const [w] = wlasciciele;
    dopisz(el, t('gem.wlasciciel', w.wlasciciel), 'okienko-gem__wlasciciel');
    if (w.niepelny) dopisz(el, t('gem.wlasciciel_niepelny'), 'okienko-gem__wciecie okienko-gem__uwaga');
  } else {
    dopisz(el, t('gem.wlasciciele'));
    for (const w of wlasciciele) {
      const nazwa = w.wlasciciel ?? t('gem.wlasciciel_brak_krotko');
      const ile = jednostka && !w.etykieta ? ` ${t('gem.wlasciciel_ile', tn(jednostka, w.ile))}` : '';
      dopisz(el, `${w.etykieta ?? ''}${nazwa}${ile}`, 'okienko-gem__wciecie okienko-gem__wlasciciel');
      if (w.niepelny) dopisz(el, t('gem.wlasciciel_niepelny'), 'okienko-gem__wciecie okienko-gem__uwaga');
    }
  }
  dopisz(el, t('gem.wlasciciel_podpis'), 'okienko-gem__wciecie okienko-gem__podpis');
}

function naglowekSekcji(el, klucz) {
  const h = document.createElement('span');
  h.className = 'okienko-gem__sekcja';
  h.textContent = t(klucz);
  el.append(h);
}

// Link „GEM.wiki ↗” (nowa karta). nazwa (opcjonalnie): dla czytnika – gdy w okienku jest kilka takich linków.
function linkWiki(wiki, nazwa = '') {
  const a = Object.assign(document.createElement('a'), { href: wiki, target: '_blank', rel: 'noopener noreferrer' });
  a.className = 'okienko-gem__wiki';
  a.append('GEM.wiki ↗');
  const czytnik = document.createElement('span');
  czytnik.className = 'tylko-czytnik';
  czytnik.textContent = `${nazwa && ` – ${nazwa}`} ${t('onas.nowa_karta')}`;
  a.append(czytnik);
  return a;
}

// Dolna linijka: „lokalizacja: … · GEM.wiki ↗ · ŹRÓDŁO GEM · dane: …” – lokalizacja i link przed linijką źródła
// (zrodlo: element <p class="zrodlo"> z linijkaZrodla w src/main.js).
function linijkaDolna(zrodlo, dokladnosc, wiki) {
  const przed = [document.createTextNode(t(dokladnosc === 'exact' ? 'lokalizacja.dokladna' : 'lokalizacja.przyblizona'))];
  if (wiki) przed.push(document.createTextNode(' · '), linkWiki(wiki));
  przed.push(document.createTextNode(' · '));
  zrodlo.prepend(...przed);
  zrodlo.classList.add('okienko-gem__dol');
  return zrodlo;
}

// wlasciciele: null – okienko bez sekcji „Czyje i od kiedy” (farmy fotowoltaiczne, decyzja Ani 2.01.2027).
// dane: { nazwa, co: [linijki], wlasciciele, jednostka, ileBlokow, lata, dokladnosc, wiki, zrodlo: element }
export function budujOkienkoGem(dane) {
  const el = document.createElement('div');
  el.className = 'okienko-gem';
  const tytul = document.createElement('strong');
  tytul.textContent = dane.nazwa;
  el.append(tytul);
  dopisz(el, t('gem.nazwa_wg'), 'okienko-gem__podpis');
  naglowekSekcji(el, 'gem.sekcja.co');
  for (const linia of dane.co) dopisz(el, linia);
  if (dane.wlasciciele) {
    naglowekSekcji(el, 'gem.sekcja.czyje');
    wlasnosc(el, dane.wlasciciele, dane.jednostka);
  }
  if (dane.lata) {
    dopisz(el, dane.jednostka && dane.ileBlokow > 1
      ? t('gem.uruchomienie_bloki', dane.lata, tn(dane.jednostka, dane.ileBlokow))
      : t('gem.uruchomienie', dane.lata));
  }
  el.append(linijkaDolna(dane.zrodlo, dane.dokladnosc, dane.wiki));
  return el;
}

// Kilka obiektów GEM w jednym punkcie (farmy fotowoltaiczne): lista – nazwa, opis i link przy każdym.
// dane: { tytul, podtytul, co: [linijki], farmy: [{ nazwa, opis, wiki }], dokladnosc, zrodlo: element }
export function budujOkienkoGrupyGem(dane) {
  const el = document.createElement('div');
  el.className = 'okienko-gem';
  const tytul = document.createElement('strong');
  tytul.textContent = dane.tytul;
  el.append(tytul);
  dopisz(el, dane.podtytul, 'okienko-gem__podpis');
  for (const linia of dane.co) dopisz(el, linia);
  const lista = document.createElement('ul');
  lista.className = 'okienko-gem__lista';
  for (const f of dane.farmy) {
    const li = document.createElement('li');
    const nazwa = document.createElement('strong');
    nazwa.textContent = f.nazwa;
    li.append(nazwa);
    dopisz(li, f.opis);
    if (f.wiki) li.append(linkWiki(f.wiki, f.nazwa));
    lista.append(li);
  }
  el.append(lista);
  dopisz(el, t('gem.nazwy_wg'), 'okienko-gem__podpis');
  el.append(linijkaDolna(dane.zrodlo, dane.dokladnosc, null));
  return el;
}
