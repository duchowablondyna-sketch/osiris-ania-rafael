// Planowane elektrownie jądrowe (Etap A1, plan Ani 18.12.2026) – pokazywane tylko z panelu „Co się zmieni?”,
// po kliknięciu przycisku (napis „Pokaż…” / „Ukryj…”, bez aria-pressed – decyzja Ani 18.12.2026).
// Plan, nie pewność: w okienku tylko kroki formalne z datą i źródłem (bez dat uruchomienia, ocen i prognoz).
// Dane: public/data/atom-planowane.json – pobierane dopiero przy pierwszym włączeniu (nie przy starcie strony);
// liczba punktów w napisie przycisku – z tego pliku przy budowaniu (__ATOM_LICZBA__, vite.config.js).
// Wygląd i zachowanie (decyzje Ani 18.12.2026): fuksja #E879F9 z białą obwódką i delikatną poświatą
// (src/atom-wyglad.js); pełne koło (puste kółko, pierścień z kropką i kreskowanie mają już inne znaczenie),
// przy kadrze Polski 18 px – większe niż kropki farm (9 i 15 px); podpis nazwy od przybliżenia 6.
// Punkty zostają po zamknięciu panelu – wtedy w rogu mapy plakietka „Planowane: atom ✕” (✕ wyłącza warstwę).
// Przycisk w panelu wypełniony kolorem punktów, tekst ciemny (kontrast ≥ 4,5:1 – scripts/testy-atom.mjs).
// Okienko: własna mała funkcja (nie parametry src/okienko-gem.js – tamto okienko ma na stałe „według GEM”
// i służy dwóm działającym warstwom), z tymi samymi klasami wyglądu.
import { t, tn, liczba, formatDoby, formatMiesiaca, JEZYK } from './jezyk.js';
import { naZmianePanelu, otwartyPanel } from './panele.js';
import { obrazekPodpisu } from './moce.js';
import { WYGLAD_ATOMU } from './atom-wyglad.js';
import { KROKI_BUDOWY } from './atom-kroki.js';

export const PLIK_ATOMU = 'data/atom-planowane.json';
const DANE_GEM = '2026-09'; // współrzędne: wyciąg GEM, wydanie 09.2026
const WARSTWY = ['atom-poswiata', 'atom', 'atom-podpis'];

const KOLOR = WYGLAD_ATOMU.kolor;
const LICZBA = typeof __ATOM_LICZBA__ === 'number' ? __ATOM_LICZBA__ : null;

if (typeof document !== 'undefined') {
  document.documentElement.style.setProperty('--kolor-atom', KOLOR);
  document.documentElement.style.setProperty('--kolor-atom-obwodka', WYGLAD_ATOMU.obwodka);
}

function element(tag, klasa, tekst) {
  const e = document.createElement(tag);
  if (klasa) e.className = klasa;
  if (tekst !== undefined) e.textContent = tekst;
  return e;
}

// ── Stan ─────────────────────────────────────────────────────────────────────

let mapa = null;
let okienka = null;
let linijkaZrodla = null;
let mapaGotowa;
const naMape = new Promise((r) => (mapaGotowa = r));
let wczytanie = null; // obietnica: dane wczytane i warstwy dodane
let dane = new Map(); // id → właściwości (MapLibre zamienia tablice we właściwościach na napisy – kroki bierzemy stąd)
let wlaczona = false;
let wTrakcie = false;
const przyciski = new Set();
let plakietka = null;

/** Wołane z src/main.js po wczytaniu mapy. linijkaZrodla – ta sama dolna linijka źródła co w innych okienkach. */
export function podlaczMapeAtomu(map, opcje) {
  mapa = map;
  okienka = opcje.okienka;
  linijkaZrodla = opcje.linijkaZrodla;
  mapaGotowa();
}

// ── Okienko punktu (wzór C, src/okienko.js) ───────────────────────────────────

const data = (rrrrMmDd) => formatDoby(rrrrMmDd);

// Link do dokumentu: „pej.pl, 31.03.2026 ↗” – nowa karta, rel="noopener noreferrer", dopisek dla czytnika;
// po angielsku z dopiskiem „(in Polish)” (dokumenty są po polsku).
function linkZrodla(z) {
  const a = element('a', 'okienko-atom__link');
  a.href = z.zrodlo_url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.append(`${z.zrodlo_nazwa}, ${data(z.zrodlo_data)}${JEZYK === 'en' ? ` ${t('wspolne.po_polsku')}` : ''} ↗`);
  a.append(element('span', 'tylko-czytnik', ` ${t('onas.nowa_karta')}`));
  return a;
}

function linia(el, tekst, klasa) {
  const s = element('span', `okienko-gem__linia${klasa ? ` ${klasa}` : ''}`, tekst);
  el.append(s);
  return s;
}

// ── Licznik postępu budowy (plan rozwoju 9.4, W1; decyzje Ani 1.01.2027: tylko Lubiatowo-Kopalino, blok 1, w tym okienku) ──
// Lista 7 kroków i zasady – src/atom-kroki.js (liczy się tylko krok potwierdzony dokumentem, jak pieczątka w książeczce).

const ZNAK_JEST = '\u25CF'; // ● krok potwierdzony
const ZNAK_BRAK = '\u25CB'; // ○ jeszcze nie

export function licznikBudowy(l) {
  const potwierdzone = new Set(l.potwierdzone.map((k) => k.krok));
  const el = element('div', 'okienko-atom__licznik');
  el.append(element('span', 'okienko-gem__sekcja', t('atom.licznik_tytul', l.blok)));
  const wiersz = element('div', 'okienko-atom__licznik-wiersz');
  const kropki = element('span', 'okienko-atom__kropki');
  kropki.setAttribute('aria-hidden', 'true');
  for (const k of KROKI_BUDOWY) kropki.append(element('span', `okienko-atom__kropka${potwierdzone.has(k) ? ' okienko-atom__kropka--jest' : ''}`));
  wiersz.append(kropki, element('span', 'okienko-atom__licznik-wynik', t('atom.licznik_wynik', potwierdzone.size, KROKI_BUDOWY.length)));
  el.append(wiersz);
  const p = l.postepowanie;
  const fakt = linia(el, `${data(p.data)} – ${t(`atom.postepowanie.${p.rodzaj}`, data(p.termin))} · `);
  fakt.append(linkZrodla(p));
  linia(el, t('atom.licznik_zastrzezenie'), 'okienko-gem__podpis');
  // Nazwy kroków – po rozwinięciu (warstwa 3), żeby okienko zostało krótkie; działa z klawiatury i na dotyk.
  const wiecej = element('details', 'okienko-atom__licznik-kroki');
  wiecej.append(element('summary', null, t('atom.licznik_jakie')));
  const lista = element('ol', null);
  for (const k of KROKI_BUDOWY) {
    const jest = l.potwierdzone.find((x) => x.krok === k);
    const znak = jest ? ZNAK_JEST : ZNAK_BRAK;
    const li = element('li', null, `${znak} ${t(`atom.krok_budowy.${k}`)}`);
    if (jest) li.append(` – ${data(jest.data)} · `, linkZrodla(jest));
    lista.append(li);
  }
  wiecej.append(lista);
  el.append(wiecej);
  linia(el, t('atom.licznik_terminy'), 'okienko-gem__podpis');
  return el;
}

export function trescOkienkaAtomu(p) {
  const el = element('div', 'okienko-gem okienko-atom');
  el.append(element('strong', null, JEZYK === 'en' ? p.nazwa_en : p.nazwa_pl));
  linia(el, t('atom.podtytul'), 'okienko-gem__podpis');
  linia(el, t('atom.inwestor', p.inwestor));
  linia(el, t('atom.technologia', p.technologia));
  if (p.moc) {
    const m = linia(el, `${t('atom.moc', tn('liczba.blok', p.moc.bloki), liczba(p.moc.mwe))} · `);
    m.append(linkZrodla(p.moc));
  }
  el.append(element('span', 'okienko-gem__sekcja', t('atom.kroki')));
  const lista = element('ul', 'okienko-atom__kroki');
  for (const k of p.kroki) {
    const li = element('li', 'okienko-atom__krok');
    li.append(element('span', 'okienko-atom__krok-co', `${data(k.data)} – ${t(`atom.krok.${k.rodzaj}`)}`));
    li.append(element('span', 'okienko-atom__krok-organ', t('atom.organ', t(`atom.organ.${k.organ}`))));
    const z = element('span', 'okienko-atom__krok-zrodlo', `${t('atom.zrodlo')} `);
    z.append(linkZrodla(k));
    li.append(z);
    lista.append(li);
  }
  el.append(lista);
  if (p.licznik) el.append(licznikBudowy(p.licznik));
  const dol = linijkaZrodla('GEM', 'dane', formatMiesiaca(DANE_GEM));
  dol.prepend(`${t('atom.lokalizacja')} · `);
  dol.classList.add('okienko-gem__dol');
  el.append(dol);
  return el;
}

// ── Warstwa na mapie ─────────────────────────────────────────────────────────

async function dodajWarstwy(geo) {
  dane = new Map(geo.features.map((f) => [f.properties.id, f.properties]));
  const nazwa = (p) => (JEZYK === 'en' ? p.nazwa_en : p.nazwa_pl);
  // Na źródle tylko to, czego potrzebuje mapa (id do okienka i podpisu).
  mapa.addSource('atom', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: geo.features.map((f) => ({ type: 'Feature', geometry: f.geometry, properties: { id: f.properties.id } })) },
  });
  // Promień: przy kadrze Polski (przybliżenie 5) 7 px + obwódka 2 px = 18 px średnicy.
  const PROMIEN = ['interpolate', ['linear'], ['zoom'], 2, 3.5, 5, 7, 9, 14];
  // Poświata: miękkie koło w kolorze punktu pod spodem (bez ruchu).
  mapa.addLayer({
    id: 'atom-poswiata',
    type: 'circle',
    source: 'atom',
    layout: { visibility: 'none' },
    paint: {
      'circle-color': KOLOR,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 8, 5, 16, 9, 30],
      'circle-blur': 1,
      'circle-opacity': 0.55,
    },
  });
  mapa.addLayer({
    id: 'atom',
    type: 'circle',
    source: 'atom',
    layout: { visibility: 'none' },
    paint: {
      'circle-color': KOLOR,
      'circle-radius': PROMIEN,
      'circle-stroke-color': WYGLAD_ATOMU.obwodka,
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 2, 1, 5, 2, 9, 3],
    },
  });
  const obrazki = await Promise.all(geo.features.map((f) => obrazekPodpisu(nazwa(f.properties), KOLOR)));
  geo.features.forEach((f, i) => mapa.addImage(`atom-podpis-${f.properties.id}`, obrazki[i].obraz, { pixelRatio: obrazki[i].pixelRatio }));
  mapa.addLayer({
    id: 'atom-podpis',
    type: 'symbol',
    source: 'atom',
    minzoom: 6,
    layout: {
      visibility: 'none',
      'icon-image': ['concat', 'atom-podpis-', ['get', 'id']],
      'icon-anchor': 'top',
      'icon-offset': [0, 15],
    },
  });
  okienka.dodaj({
    id: 'atom',
    warstwy: ['atom'],
    tresc: (obiekty) => {
      const p = dane.get(obiekty[0].properties.id);
      return p ? { el: trescOkienkaAtomu(p), lngLat: obiekty[0].geometry.coordinates } : null;
    },
  });
  mapa.on('mouseenter', 'atom', () => (mapa.getCanvas().style.cursor = 'pointer'));
  mapa.on('mouseleave', 'atom', () => (mapa.getCanvas().style.cursor = ''));
}

function wczytaj() {
  wczytanie ??= naMape
    .then(() => fetch(`${import.meta.env.BASE_URL}${PLIK_ATOMU}`))
    .then((odp) => (odp.ok ? odp.json() : null))
    .then((geo) => {
      if (!geo?.features?.length) throw new Error('brak danych atom-planowane');
      return dodajWarstwy(geo);
    })
    .catch((e) => {
      wczytanie = null; // następne kliknięcie spróbuje jeszcze raz
      throw e;
    });
  return wczytanie;
}

// ── Przełącznik ──────────────────────────────────────────────────────────────

function odswiez() {
  for (const { przycisk, blad } of przyciski) {
    przycisk.querySelector('.atom-przelacznik__tekst').textContent = wlaczona ? t('atom.ukryj') : t('atom.pokaz', LICZBA ?? '');
    if (wlaczona) blad.hidden = true;
  }
  // Plakietka – gdy punkty są włączone, a panelu „Co się zmieni?” (z przyciskiem) nie widać.
  if (plakietka) plakietka.hidden = !(wlaczona && otwartyPanel() !== 'zmiany');
}

async function ustaw(wlacz) {
  if (wTrakcie) return;
  if (wlacz) {
    wTrakcie = true;
    try {
      await wczytaj();
    } catch {
      for (const { blad } of przyciski) blad.hidden = false;
      return;
    } finally {
      wTrakcie = false;
    }
  }
  wlaczona = wlacz;
  if (mapa) for (const id of WARSTWY) if (mapa.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', wlacz ? 'visible' : 'none');
  // Wyłączenie zamyka przypięte okienko punktu (punktu już nie widać).
  if (!wlacz && document.querySelector('.okienko .okienko-atom')) okienka?.zamknij();
  odswiez();
}

function utworzPlakietke() {
  if (plakietka) return;
  plakietka = element('button', 'atom-plakietka');
  plakietka.type = 'button';
  plakietka.hidden = true;
  // Widoczny napis „Planowane: atom ✕”; czytnik czyta napis i „ukryj … na mapie” (✕ to tylko znak).
  const x = element('span', 'atom-plakietka__x', '✕');
  x.setAttribute('aria-hidden', 'true');
  plakietka.append(element('span', 'atom-plakietka__kropka'), `${t('atom.plakietka')} `, x, element('span', 'tylko-czytnik', ` – ${t('atom.plakietka_czytnik')}`));
  plakietka.addEventListener('click', () => ustaw(false));
  (document.querySelector('.mapa-gora')?.parentElement ?? document.body).append(plakietka);
}

// Zamknięcie panelu albo przejście do innego pytania nie wyłącza punktów – pokazuje plakietkę.
if (typeof document !== 'undefined') naZmianePanelu(() => odswiez());

/** Przycisk z linijką objaśnienia – do panelu „Co się zmieni?” (src/kalendarz.js), pod najbliższym terminem. */
export function przyciskAtomu() {
  const box = element('div', 'atom-przelacznik');
  const przycisk = element('button', 'atom-przelacznik__przycisk');
  przycisk.type = 'button';
  przycisk.id = 'atom-przycisk';
  przycisk.setAttribute('aria-describedby', 'atom-opis');
  przycisk.append(element('span', 'atom-przelacznik__kropka'), element('span', 'atom-przelacznik__tekst'));
  przycisk.addEventListener('click', () => ustaw(!wlaczona));
  const opis = element('p', 'atom-przelacznik__opis', t('atom.opis'));
  opis.id = 'atom-opis';
  const blad = element('p', 'atom-przelacznik__blad brak-danych', t('atom.brak'));
  blad.hidden = true;
  blad.setAttribute('role', 'status');
  box.append(przycisk, opis, blad);
  przyciski.add({ przycisk, blad });
  utworzPlakietke();
  odswiez();
  return box;
}
