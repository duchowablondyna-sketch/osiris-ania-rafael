// D6.2 – duża karta do czytania (decyzje Ani 10.12.2026; wzór: makieta D6, wariant K1 i powiększanie tekstu).
// - komputer: na środku ekranu, ok. 80% szerokości i wysokości; telefon: pełny ekran, „Zamknij” u góry (src/style.css);
// - otwiera ją przycisk z data-karta="…" (np. „Skąd to wiemy ▸” w panelu; od D6.2b także linijka „Wiatr i słońce
//   teraz” → karta „wiatr” i „i jeszcze N terminów ▸” → karta „zmiany”; od D6.2c linijka „Wolna moc dla odbiorców”
//   i pozycje podsumowania „Gdzie” → karta „siec”, otwarta od razu przy sekcji operatora – otworzKarte(…, { cel }));
//   zamyka: ✕, Esc, kliknięcie obok;
//   po zamknięciu fokus wraca na przycisk, który ją otworzył – panel pod spodem zostaje ten sam;
// - dostępność: role="dialog" + tytuł; reszta strony (mapa, menu, panel, stopka) dostaje inert – fokus i kliknięcia
//   nie uciekają poza kartę, mapa pod spodem się nie rusza. Okienko C (wyjaśnienia „?”, src/okienko.js) jest poza
//   <main>, więc działa także nad kartą (pierwsze Esc zamyka okienko, dopiero następne – kartę);
// - wielkość tekstu (zmiana decyzji Ani 10.12.2026): − / + co 10% w zakresie 50–400% (na końcach przycisk wyłączony),
//   między nimi bieżący procent – kliknięcie wraca do 100%; szczypanie (dwa palce, gładzik = ctrl + kółko) płynnie
//   w tym samym zakresie, tylko nad kartą. Wspólna dla wszystkich kart, zapamiętana w przeglądarce (localStorage;
//   gdy zapis nie działa – 100%). Powiększania całej strony nie blokujemy (poza kartą działa jak zawsze). Nagłówek
//   karty nie rośnie, wykresy mają stałą największą szerokość (src/style.css);
// - na dole każdej karty „Źródła” w tym samym układzie: kopie wpisów stopki z data-zrodlo="…" (bez id).
import { t, JEZYK } from './jezyk.js';
import { wiecejPonizej } from './wiecej-ponizej.js';
import { wczytajHistorieRce } from './kalkulator-rce.js';

const MIN = 50;
const MAX = 400;
const KROK = 10;
const KLUCZ_SKALI = 'source-tekst-karty'; // procent (50–400)
const CZULOSC_KOLKA = 0.01; // ctrl + kółko: procent × e^(−deltaY · czułość) – płynnie
const ZAPIS_PO_MS = 400; // szczypanie: zapis dopiero, gdy palce / gładzik się zatrzymają
const FOKUSOWALNE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, summary, [tabindex]:not([tabindex="-1"])';

const $ = (id) => document.getElementById(id);
const karta = $('karta-duza');
const tlo = $('karta-duza-tlo');
const tytul = $('karta-duza-tytul');
const tresc = $('karta-duza-tresc');
const zrodla = $('karta-duza-zrodla');
const mniej = $('karta-duza-mniej');
const wiecej = $('karta-duza-wiecej');
const procentPrzycisk = $('karta-duza-procent');
const zamknijPrzycisk = $('karta-duza-zamknij');
const sekcje = new Map([...(karta?.querySelectorAll('.karta-duza__sekcja') ?? [])].map((s) => [s.dataset.karta, s]));

let otwarta = null;
let wywolujacy = null;
let procent = 100;
let zegarZapisu = 0;
let sprawdzPrzewijanie = () => {};
const sluchacze = [];

/** fn(karta | null) – wołane po otwarciu i zamknięciu karty. */
export function naZmianeKarty(fn) {
  sluchacze.push(fn);
}

export function otwartaKarta() {
  return otwarta;
}

// Karty bez wpisu w stopce – w „Źródłach” jedno zdanie (D6.2b: kalendarz ma źródło przy każdym terminie).
const ZDANIE_ZRODEL = { zmiany: 'karta_duza.zrodla_kalendarz', zamow: 'karta_duza.zrodla_zamow' };

// Kopia wpisów stopki dla karty: każdy wpis osobnym akapitem, bez id (daty są już wpisane).
function kopiaZrodel(nazwa) {
  if (ZDANIE_ZRODEL[nazwa]) {
    const p = document.createElement('p');
    p.textContent = t(ZDANIE_ZRODEL[nazwa]);
    return [p];
  }
  return [...document.querySelectorAll(`.stopka__tresc [data-zrodlo="${nazwa}"]`)].map((wpis) => {
    const p = document.createElement('p');
    for (const w of wpis.childNodes) p.append(w.cloneNode(true));
    for (const x of p.querySelectorAll('[id]')) x.removeAttribute('id');
    return p;
  });
}

// Treść wczytywana przy pierwszym otwarciu karty.
const przyOtwarciu = {
  cena: () => {
    const pole = $('karta-duza-metoda-rce');
    if (pole.dataset.wczytane) return;
    pole.dataset.wczytane = '1';
    wczytajHistorieRce()
      .then((h) => {
        const metoda = h.meta.metoda;
        // Tekst z danych – dosłownie, w języku strony (PL, gdy brak EN).
        pole.textContent = (typeof metoda === 'string' ? metoda : metoda?.[JEZYK] ?? metoda?.pl) || t('wspolne.brak_danych');
      })
      .catch(() => {
        pole.textContent = t('wspolne.brak_danych');
        pole.classList.add('brak-danych');
        delete pole.dataset.wczytane; // następne otwarcie spróbuje jeszcze raz
      })
      .finally(() => sprawdzPrzewijanie());
  },
};

// cel – id elementu w karcie, przy którym karta ma się otworzyć (od razu, bez animacji; np. sekcja operatora w „siec”).
export function otworzKarte(nazwa, skad = document.activeElement, { cel } = {}) {
  if (!karta || !sekcje.has(nazwa)) return;
  if (!otwarta) wywolujacy = skad;
  otwarta = nazwa;
  karta.dataset.otwarta = nazwa; // np. linijka filtra „Gdzie” pod nagłówkiem – tylko w karcie „siec” (src/style.css)
  for (const [n, s] of sekcje) s.hidden = n !== nazwa;
  tytul.textContent = t(`karta_duza.tytul.${nazwa}`);
  zrodla.replaceChildren(...kopiaZrodel(nazwa));
  przyOtwarciu[nazwa]?.();
  for (const el of document.querySelectorAll('body > main, body > footer')) el.inert = true;
  tlo.hidden = false;
  karta.hidden = false;
  tresc.scrollTop = 0;
  const celEl = cel ? $(cel) : null;
  if (celEl && tresc.contains(celEl)) {
    tresc.scrollTop = celEl.getBoundingClientRect().top - tresc.getBoundingClientRect().top - 8;
  }
  sprawdzPrzewijanie();
  zamknijPrzycisk.focus({ preventScroll: true });
  for (const fn of sluchacze) fn(nazwa);
}

export function zamknijKarte() {
  if (!otwarta) return;
  const nazwa = otwarta;
  otwarta = null;
  karta.hidden = true;
  tlo.hidden = true;
  for (const el of document.querySelectorAll('body > main, body > footer')) el.inert = false;
  // Powrót do tego samego miejsca; gdy przycisku już nie widać (np. „Więcej” z zamkniętego okienka) – przycisk
  // tej karty w panelu.
  const cel = wywolujacy?.isConnected && wywolujacy.getClientRects().length ? wywolujacy : document.querySelector(`#panel [data-karta="${nazwa}"]`);
  wywolujacy = null;
  cel?.focus({ preventScroll: true });
  for (const fn of sluchacze) fn(null);
}

// ---------- Wielkość tekstu w karcie ----------
const wZakresie = (p) => Math.max(MIN, Math.min(MAX, p));

function czytajProcent() {
  try {
    const zapis = Number(localStorage.getItem(KLUCZ_SKALI));
    if (!Number.isFinite(zapis) || zapis <= 0) return 100;
    return Math.round(wZakresie(zapis <= 4 ? zapis * 100 : zapis)); // dawny zapis (1,15 itd.) – jako procent
  } catch {
    return 100;
  }
}

function zapiszProcent() {
  try {
    localStorage.setItem(KLUCZ_SKALI, String(procent));
  } catch {
    // zapis zablokowany – wielkość działa do końca wizyty
  }
}

// zapis: true – od razu (przyciski), 'pozniej' – po zatrzymaniu szczypania, false – bez zapisu (start).
function ustawProcent(nowy, zapis = true) {
  nowy = Math.round(wZakresie(nowy));
  const zmiana = nowy !== procent;
  procent = nowy;
  karta.style.setProperty('--skala-karty', String(procent / 100));
  karta.dataset.skala = String(procent);
  procentPrzycisk.textContent = `${procent}%`;
  procentPrzycisk.title = t('karta_duza.skala', procent);
  // Fokus nie może zostać na przycisku, który właśnie staje się nieaktywny.
  const naMniej = document.activeElement === mniej;
  const naWiecej = document.activeElement === wiecej;
  mniej.disabled = procent <= MIN;
  wiecej.disabled = procent >= MAX;
  if (naMniej && mniej.disabled) procentPrzycisk.focus();
  if (naWiecej && wiecej.disabled) procentPrzycisk.focus();
  if (!zmiana) return;
  clearTimeout(zegarZapisu);
  if (zapis === true) zapiszProcent();
  else if (zapis === 'pozniej') zegarZapisu = setTimeout(zapiszProcent, ZAPIS_PO_MS);
  sprawdzPrzewijanie(); // treść mogła się wydłużyć – „↓ więcej poniżej”
}

// − / +: do następnej pełnej dziesiątki (po szczypaniu, np. 133% → 140% albo 130%).
const krokWyzej = () => ustawProcent((Math.floor(procent / KROK) + 1) * KROK);
const krokNizej = () => ustawProcent((Math.ceil(procent / KROK) - 1) * KROK);

function podlaczSzczypanie() {
  // Gładzik (Mac) i ctrl + kółko myszy nad kartą: płynnie, zamiast przybliżania strony. Poza kartą – bez zmian.
  let dokladny = procent; // bez zaokrąglania między zdarzeniami – płynny ruch
  karta.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return; // zwykłe przewijanie
      e.preventDefault();
      if (Math.round(dokladny) !== procent) dokladny = procent;
      dokladny = wZakresie(dokladny * Math.exp(-e.deltaY * CZULOSC_KOLKA));
      ustawProcent(dokladny, 'pozniej');
    },
    { passive: false },
  );
  // Dwa palce w karcie: procent rośnie i maleje razem z odległością palców.
  let start = null;
  const odleglosc = (d) => Math.hypot(d[0].clientX - d[1].clientX, d[0].clientY - d[1].clientY);
  karta.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) start = { odleglosc: odleglosc(e.touches), procent };
    },
    { passive: true },
  );
  karta.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault(); // bez przybliżania strony i mapy pod kartą
      ustawProcent(start.procent * (odleglosc(e.touches) / start.odleglosc), 'pozniej');
    },
    { passive: false },
  );
  karta.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) start = null;
  });
  // Safari (iPhone, iPad, gładzik) ma własne zdarzenia szczypania – w karcie je wyłączamy.
  for (const typ of ['gesturestart', 'gesturechange']) karta.addEventListener(typ, (e) => e.preventDefault(), { passive: false });
}

// Tab i Shift+Tab krążą w karcie. Okienko C (poza kartą) zachowuje swój fokus.
function pilnujFokusu(e) {
  const okienko = document.querySelector('.okienko:not([hidden])');
  if (okienko?.contains(document.activeElement)) return;
  const lista = [...karta.querySelectorAll(FOKUSOWALNE)].filter((el) => el.getClientRects().length && !el.closest('[hidden]'));
  if (!lista.length) return;
  const pierwszy = lista[0];
  const ostatni = lista.at(-1);
  const w = karta.contains(document.activeElement);
  if (e.shiftKey && (!w || document.activeElement === pierwszy)) {
    e.preventDefault();
    ostatni.focus();
  } else if (!e.shiftKey && (!w || document.activeElement === ostatni)) {
    e.preventDefault();
    pierwszy.focus();
  }
}

/** Wołane z src/main.js przed uruchomPanele() – Esc karty musi być obsłużone przed Esc panelu. */
export function uruchomKarteDuza() {
  if (!karta) return;
  sprawdzPrzewijanie = wiecejPonizej(tresc) ?? (() => {});
  procent = 0; // wymusza pierwsze ustawienie przycisków i napisu
  ustawProcent(czytajProcent(), false);
  mniej.addEventListener('click', krokNizej);
  wiecej.addEventListener('click', krokWyzej);
  procentPrzycisk.addEventListener('click', () => ustawProcent(100));
  zamknijPrzycisk.addEventListener('click', () => zamknijKarte());
  tlo.addEventListener('click', () => zamknijKarte()); // kliknięcie obok karty
  podlaczSzczypanie();
  // Przyciski „Skąd to wiemy ▸” i inne z data-karta – w panelu (a w D6.2b/c także w innych miejscach).
  document.addEventListener('click', (e) => {
    const przycisk = e.target.closest?.('button[data-karta]');
    if (przycisk && !karta.contains(przycisk)) otworzKarte(przycisk.dataset.karta, przycisk);
  });
  // Esc: okienko C (document) oznacza swój Esc (preventDefault) – tu, na window, dostajemy je później. Zamknięcie
  // karty też oznaczamy, żeby to samo Esc nie zamknęło panelu (src/panele.js słucha po nas).
  window.addEventListener('keydown', (e) => {
    if (!otwarta) return;
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      zamknijKarte();
    } else if (e.key === 'Tab') {
      pilnujFokusu(e);
    }
  });
}
