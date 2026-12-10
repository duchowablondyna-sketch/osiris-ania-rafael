// D6.1 – menu „4 pytania” w lewym górnym rogu i jeden panel naraz (decyzje Ani 10.12.2026; wzór: makieta D6 na gałęzi
// feat/d6-makieta). Panel ma cztery sekcje (#panel-skad, #panel-cena, #panel-siec, #panel-zmiany) – ich treść stoi
// w mapa/index.html, tu tylko pokazujemy jedną z nich.
// - kliknięcie pytania otwiera jego panel; kliknięcie otwartego pytania, ✕ (telefon: ▾) albo Esc – zamyka;
// - po zamknięciu fokus wraca na pytanie;
// - na starcie żaden panel nie jest otwarty (tryb spokojny); otwarte pytanie pamiętamy tylko w tej karcie przeglądarki
//   (src/zwijanie.js), na telefonie – bez pamiętania (start zawsze bez panelu, jak dotąd okna);
// - inne moduły słuchają zmian (naZmianePanelu): kalendarz wczytuje się przy pierwszym otwarciu „Co się zmieni?”,
//   zmiana panelu kończy odtwarzanie doby.
import { t } from './jezyk.js';
import { wiecejPonizej } from './wiecej-ponizej.js';
import { TELEFON, czytajWartosc, zapiszWartosc } from './zwijanie.js';

export const PYTANIA = ['skad', 'cena', 'siec', 'zmiany'];
const KLUCZ = 'panel';

const $ = (id) => document.getElementById(id);
const menu = $('menu-pytan');
const panel = $('panel');
const tytul = $('panel-tytul');
const tresc = $('panel-tresc');
const przyciski = new Map([...menu.querySelectorAll('[data-pytanie]')].map((b) => [b.dataset.pytanie, b]));
const sekcje = new Map(PYTANIA.map((p) => [p, $(`panel-${p}`)]));

let otwarte = null;
const sluchacze = [];

/** fn(pytanie | null) – wołane po każdej zmianie (otwarcie innego pytania albo zamknięcie panelu). */
export function naZmianePanelu(fn) {
  sluchacze.push(fn);
}

export function otwartyPanel() {
  return otwarte;
}

export function otworzPanel(pytanie) {
  if (!sekcje.has(pytanie) || pytanie === otwarte) return;
  otwarte = pytanie;
  for (const [p, b] of przyciski) b.setAttribute('aria-expanded', String(p === pytanie));
  for (const [p, s] of sekcje) s.hidden = p !== pytanie;
  tytul.textContent = t(`menu.${pytanie}`);
  panel.hidden = false;
  tresc.scrollTop = 0;
  tresc.dispatchEvent(new Event('scroll')); // „↓ więcej poniżej” – nowa treść, nowa wysokość
  if (!TELEFON.matches) zapiszWartosc(KLUCZ, pytanie);
  for (const fn of sluchacze) fn(pytanie);
}

export function zamknijPanel({ fokus = true } = {}) {
  if (!otwarte) return;
  const przycisk = przyciski.get(otwarte);
  otwarte = null;
  for (const b of przyciski.values()) b.setAttribute('aria-expanded', 'false');
  panel.hidden = true;
  zapiszWartosc(KLUCZ, null);
  for (const fn of sluchacze) fn(null);
  // Fokus był w panelu (który znika) albo na pytaniu – wraca na pytanie, żeby klawiatura nie zgubiła miejsca.
  if (fokus && (panel.contains(document.activeElement) || document.activeElement === document.body || document.activeElement === przycisk)) {
    przycisk?.focus();
  }
}

// Panel stoi zaraz pod menu (komputer), a na niskim ekranie – obok menu (src/style.css): wysokość i szerokość menu
// zależą od języka i czcionki, więc je mierzymy.
function ustawOdGory() {
  panel.style.setProperty('--panel-od-gory', `${Math.round(menu.offsetTop + menu.offsetHeight + 10)}px`);
  panel.style.setProperty('--panel-od-lewej', `${Math.round(menu.offsetLeft + menu.offsetWidth + 10)}px`);
}

/** Wołane z src/main.js – po podpięciu słuchaczy (kalendarz, odtwarzanie doby). */
export function uruchomPanele() {
  for (const [p, b] of przyciski) {
    b.addEventListener('click', () => (otwarte === p ? zamknijPanel() : otworzPanel(p)));
  }
  $('panel-zamknij').addEventListener('click', () => zamknijPanel());
  // Esc zamyka panel. Okienko C (src/okienko.js) słucha na document i oznacza swój Esc (preventDefault) – tu, na window,
  // dostajemy to samo naciśnięcie później: pierwsze Esc zamyka okienko, dopiero następne – panel.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && otwarte) zamknijPanel();
  });
  // Przejście na telefon (obrót, zwężenie okna) zamyka panel – na telefonie start jest zawsze bez panelu.
  TELEFON.addEventListener('change', (e) => {
    if (e.matches) zamknijPanel({ fokus: false });
  });
  new ResizeObserver(ustawOdGory).observe(menu);
  ustawOdGory();
  wiecejPonizej(tresc);
  const zapamietane = TELEFON.matches ? null : czytajWartosc(KLUCZ);
  if (PYTANIA.includes(zapamietane)) otworzPanel(zapamietane);
}
