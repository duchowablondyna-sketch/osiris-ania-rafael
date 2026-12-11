// Kalendarz energetyki – pytanie „Co się zmieni?” (Etap K3; D6.2b: w panelu najbliższy termin, cały kalendarz w dużej
// karcie „zmiany”). Moduł i dane (public/data/kalendarz.json) wczytują się dopiero po pierwszym otwarciu pytania (src/karta.js).
// Zasady (ZRODLA.md, „Kalendarz energetyki”): plan to nie pewność – zdanie wpisu mówi, co podaje dokument;
// termin tylko z dokładnością źródła; przesunięcie tylko z dokumentami po obu stronach.
// Wszystkie napisy – src/teksty/pl.js i en.js (klucze karta.kal_*); zdania wpisów – kal.<id>.
import { t, tn, liczba, JEZYK, LOCALE, formatDoby, formatMiesiaca, tekstPl } from './jezyk.js';
import { kluczTerminu, porownajTerminy, najblizszyTermin, pierwszeZdanie, dzisWarszawa } from './kalendarz-licz.js';

// Liczba miejsc po przecinku jak w dokumencie (dane trzymają liczbę, np. 0.195 = „0,1950” u URE).
const MIEJSCA = { zl_kwh_netto: 4, zl_mwh: 2 };

function element(tag, klasa, tekst) {
  const e = document.createElement(tag);
  if (klasa) e.className = klasa;
  if (tekst !== undefined) e.textContent = tekst;
  return e;
}

// ── Terminy ──────────────────────────────────────────────────────────────────

// Jeden punkt w czasie z dokładnością źródła: „2036 r.”, „I kw. 2027 r.”, „1 stycznia 2027 r.”, „czerwiec 2026 r.”.
function punkt(wartosc, dokladnosc) {
  const rok = wartosc.slice(0, 4);
  if (dokladnosc === 'rok') return t('karta.kal_rok', rok);
  if (dokladnosc === 'kwartal') return t('karta.kal_kwartal', Number(wartosc.slice(6)), rok);
  if (dokladnosc === 'polrocze') return t('karta.kal_polrocze', Number(wartosc.slice(6)), rok);
  if (dokladnosc === 'miesiac') return t('karta.kal_miesiac', formatMiesiaca(wartosc));
  const dzien = new Date(`${wartosc}T12:00:00Z`).toLocaleDateString(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  return t('karta.kal_dzien', dzien);
}

// Krok historii zapisany słowami (decyzja Ani 3.12.2026, Rybnik: „2 bloki do VI 2026 r., 2 bloki w 2027 r.”) –
// klucz karta.kal_h.<wpis>.<termin>.<nr kroku>; bez takiego klucza – zwykły zapis terminu.
function krokHistorii(w, termin, i) {
  const klucz = `karta.kal_h.${w.id}.${termin.id}.${i}`;
  return tekstPl(klucz) === undefined ? formatTerminu(termin.historia[i]) : t(klucz);
}
const etapy = (w, termin) => [...termin.historia.map((_, i) => krokHistorii(w, termin, i)), formatTerminu(termin)].join(' → ');

// Termin (albo stary termin z historii) z przybliżeniem: „do końca 2026 r.”, „nie później niż I kw. 2027 r.”, „2026–2027 r.”.
export function formatTerminu(x) {
  if (x.do) {
    const dokladnoscDo = x.dokladnosc_do ?? x.dokladnosc;
    if (x.dokladnosc === 'rok' && dokladnoscDo === 'rok') return t('karta.kal_zakres_lat', x.od, x.do);
    return t('karta.kal_zakres', punkt(x.od, x.dokladnosc), punkt(x.do, dokladnoscDo));
  }
  const p = punkt(x.od, x.dokladnosc);
  switch (x.przyblizenie) {
    case 'nie_pozniej_niz':
      return x.dokladnosc === 'rok' ? t('karta.kal_nie_pozniej_rok', x.od) : t('karta.kal_nie_pozniej', p);
    case 'koniec':
      return t('karta.kal_koniec', x.od.slice(0, 4));
    case 'okolo':
      return t('karta.kal_okolo', p);
    case 'przelom':
      return t('karta.kal_przelom', p);
    case 'wstepnie':
      return t('karta.kal_wstepnie', p);
    default:
      return p;
  }
}

// Kolejność terminów (kluczTerminu) – src/kalendarz-licz.js, wspólna z linijką „Najbliższy termin” (D6.2b).
const pierwszyTermin = (w) => [...w.terminy].sort(porownajTerminy)[0];

// „4 GW”, „0,1925 zł/kWh netto”, „800 mln zł” – jednostka przez słownik (po angielsku „PLN 800 million”).
function ilosc(w) {
  const klucz = w.jednostka
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '_');
  return t(`karta.kal_ilosc.${klucz}`, liczba(w.wartosc, MIEJSCA[klucz]));
}

// Data: „3.11.2026” (bez zera na początku, jak w zapowiedzi Ani) / „3 Nov 2026”; sam miesiąc – „lipiec 2026”.
const data = (d) => (JEZYK === 'en' ? formatDoby(d) : formatDoby(d).replace(/^0/, ''));
const dataDokumentu = (d) => (d.length === 7 ? formatMiesiaca(d) : data(d));

// Miejsce w dokumencie: po polsku – jak w danych; po angielsku – same strony („p. 28”, „pp. 19, 55”), bez polskiego opisu
// (decyzja Ani 3.12.2026). Bez numeru strony (artykuły, strona HTML) – po angielsku nic.
function miejsce(m) {
  if (JEZYK !== 'en') return m;
  const strony = [...new Set([...m.matchAll(/\bs\. (\d+(?:–\d+)?)/g)].map((x) => x[1]))];
  if (!strony.length) return '';
  return strony.length === 1 && !strony[0].includes('–') ? t('karta.kal_strona', strony[0]) : t('karta.kal_strony', strony.join(', '));
}
const zMiejscem = (data, m) => (miejsce(m) ? ` · ${data} · ${miejsce(m)}` : ` · ${data}`);

// Tytuł dokumentu z danych jest po polsku – po angielsku z dopiskiem „(in Polish)”.
const tytulDokumentu = (d) => (JEZYK === 'en' ? `${d} ${t('wspolne.po_polsku')}` : d);

// ── Części wpisu ─────────────────────────────────────────────────────────────

let okienkaGetter = () => null;

// „✓ sprawdzone na oryginale” – przy źródle z poziomem 3 (człowiek porównał z oryginałem). Objaśnienie we wzorze C.
function znaczekSprawdzone() {
  const b = element('button', 'kal-sprawdzone', t('karta.kal_sprawdzone'));
  b.type = 'button';
  b.setAttribute('aria-haspopup', 'dialog');
  const okienka = okienkaGetter();
  const tresc = () => {
    const el = element('div', 'okienko-pytajnik');
    el.append(element('strong', null, t('karta.kal_sprawdzone_tytul')), element('p', null, t('karta.kal_sprawdzone_opis')));
    const podpis = element('p', 'zrodlo', t('slownik.objasnienie'));
    el.append(podpis);
    return el;
  };
  if (okienka) okienka.podlacz(b, tresc);
  else {
    // Okienka C jeszcze nie ma (zakładka otwarta przed wczytaniem mapy) – podpinamy przy pierwszym kliknięciu.
    b.title = t('karta.kal_sprawdzone_opis');
    b.addEventListener('click', function pozniej() {
      const o = okienkaGetter();
      if (!o) return;
      b.removeEventListener('click', pozniej);
      b.removeAttribute('title');
      o.podlacz(b, tresc);
      b.click();
    });
  }
  return b;
}

// Link do dokumentu: nowa karta, rel="noopener noreferrer", dopisek dla czytnika.
function linkDokumentu(tekst, url) {
  if (!url) return element('span', null, tekst);
  const a = element('a', null, tekst);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.append(element('span', 'tylko-czytnik', ` ${t('onas.nowa_karta')}`));
  return a;
}

// Linijka źródła: „ŹRÓDŁO <dokument> · data · miejsce [✓]”.
function linijkaZrodla(z) {
  const p = element('p', 'zrodlo kal-zrodlo');
  p.append(element('span', 'zrodlo__etykieta', t('karta.kal_zrodlo')), linkDokumentu(tytulDokumentu(z.dokument), z.url));
  p.append(zMiejscem(dataDokumentu(z.data), z.miejsce));
  if (z.rodzaj === 'omowienie') p.append(` · ${t('karta.kal_omowienie')}`);
  if (z.poziom >= 3) p.append(' ', znaczekSprawdzone());
  return p;
}

// Przesunięcie: „2033 r. → 2036 r.” i pod spodem dokumenty obu terminów (z datą i stroną).
function przesuniecie(w, termin) {
  const zrodloTeraz = w.zrodla.find((z) => z.id === termin.zrodlo);
  const box = element('div', 'kal-przesuniecie');
  const linia = element('p', 'kal-przesuniecie__linia');
  const etykieta = w.terminy.length > 1 ? t('karta.kal_przesuniecie_co', t(`karta.kal_t.${w.id}.${termin.id}`)) : t('karta.kal_przesuniecie');
  linia.append(element('span', 'kal-przesuniecie__etykieta', etykieta));
  linia.append(element('span', 'kal-przesuniecie__terminy liczby', etapy(w, termin)));
  box.append(linia);
  const lista = element('ul', 'kal-przesuniecie__dokumenty');
  for (const [i, h] of termin.historia.entries()) {
    const li = element('li', null, `${krokHistorii(w, termin, i)}: `);
    li.append(linkDokumentu(tytulDokumentu(h.zrodlo.dokument), h.zrodlo.url), zMiejscem(dataDokumentu(h.zrodlo.data), h.zrodlo.miejsce));
    if (h.zrodlo.poziom >= 3) li.append(' ', znaczekSprawdzone());
    lista.append(li);
  }
  const teraz = element('li', null, `${formatTerminu(termin)}: `);
  teraz.append(linkDokumentu(tytulDokumentu(zrodloTeraz.dokument), zrodloTeraz.url), zMiejscem(dataDokumentu(zrodloTeraz.data), termin.miejsce));
  // Znaczek także przy obecnym terminie (wcześniej go tu brakowało – PPEJ 2026 w przesunięciach EJ1, 3.12.2026).
  if (zrodloTeraz.poziom >= 3) teraz.append(' ', znaczekSprawdzone());
  lista.append(teraz);
  box.append(lista);
  return box;
}

// Pełny wpis: tytuł, status, terminy, zdanie, przesunięcia, źródła.
function karta(w) {
  const art = element('article', 'kal-wpis');
  art.id = `kal-${w.id}`;
  art.tabIndex = -1;
  const naglowek = element('div', 'kal-wpis__naglowek');
  naglowek.append(element('h4', 'kal-wpis__tytul', t(`karta.kal_tytul.${w.id}`)), element('span', `kal-status kal-status--${w.status}`, t(`karta.kal_status.${w.status}`)));
  art.append(naglowek);

  const terminy = element('ul', 'kal-wpis__terminy');
  for (const x of [...w.terminy].sort(porownajTerminy)) {
    const li = element('li', 'kal-termin');
    li.append(element('span', 'kal-termin__data liczby', formatTerminu(x)));
    const opis = element('span', 'kal-termin__opis', t(`karta.kal_t.${w.id}.${x.id}`));
    if (x.wielkosc) opis.append(' · ', element('span', 'liczby', ilosc(x.wielkosc)));
    li.append(opis);
    if (x.warunek === 'decyzja_KE') li.append(element('span', 'kal-warunek', t('karta.kal_warunek_ke')));
    terminy.append(li);
  }
  art.append(terminy);
  art.append(element('p', 'kal-wpis__zdanie', t(w.tekst)));
  for (const x of w.terminy) if (x.historia?.length) art.append(przesuniecie(w, x));
  for (const z of w.zrodla) art.append(linijkaZrodla(z));
  return art;
}

// Krótka linijka w innym roku: kolejny termin wpisu, z przejściem do pełnego wpisu.
function odnosnik(w, x, rokWpisu) {
  const b = element('button', 'kal-odnosnik');
  b.type = 'button';
  b.append(element('span', 'kal-termin__data liczby', formatTerminu(x)), ' ');
  const opis = element('span', null, `${t(`karta.kal_tytul.${w.id}`)} – ${t(`karta.kal_t.${w.id}.${x.id}`)}`);
  if (x.wielkosc) opis.append(` · ${ilosc(x.wielkosc)}`);
  b.append(opis, ' ', element('span', 'kal-odnosnik__zob', t('karta.kal_zob', rokWpisu)));
  b.addEventListener('click', () => przejdzDo(w.id));
  return b;
}

function przejdzDo(id) {
  const cel = document.getElementById(`kal-${id}`);
  if (!cel) return;
  const ograniczRuch = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cel.scrollIntoView({ block: 'start', behavior: ograniczRuch ? 'auto' : 'smooth' });
  cel.focus({ preventScroll: true });
}

// ── Układ (wariant 3, decyzja Ani 3.12.2026): ramka przesunięć na górze, pod nią oś czasu ──

// Oś czasu: wpis pod rokiem swojego pierwszego terminu; kolejne terminy w późniejszych latach – krótkie odnośniki.
function osCzasu(wpisy) {
  const lata = new Map();
  const dodaj = (rok, co) => {
    if (!lata.has(rok)) lata.set(rok, []);
    lata.get(rok).push(co);
  };
  for (const w of wpisy) {
    const pierwszy = pierwszyTermin(w);
    const rokWpisu = pierwszy.od.slice(0, 4);
    dodaj(rokWpisu, { klucz: kluczTerminu(pierwszy), el: () => karta(w) });
    const inneLata = new Set();
    for (const x of w.terminy) {
      const rok = x.od.slice(0, 4);
      if (rok === rokWpisu || inneLata.has(`${rok}-${x.id}`)) continue;
      inneLata.add(`${rok}-${x.id}`);
      dodaj(rok, { klucz: kluczTerminu(x), el: () => odnosnik(w, x, rokWpisu) });
    }
  }
  const os = element('div', 'kal-os');
  for (const rok of [...lata.keys()].sort()) {
    const sekcja = element('section', 'kal-rok');
    sekcja.append(element('h3', 'kal-rok__naglowek liczby', rok));
    for (const c of lata.get(rok).sort((a, b) => a.klucz.localeCompare(b.klucz))) sekcja.append(c.el());
    os.append(sekcja);
  }
  return os;
}

// Ramka „Terminy, które się przesunęły” – każdy termin z historią: stary → nowy, przejście do wpisu.
function ramkaPrzesuniec(wpisy) {
  const box = element('section', 'kal-ramka');
  box.append(element('h3', 'kal-ramka__naglowek', t('karta.kal_przesuniete_tytul')));
  const lista = element('ul', 'kal-ramka__lista');
  for (const w of wpisy) {
    for (const x of w.terminy) {
      if (!x.historia?.length) continue;
      const li = element('li');
      const b = element('button', 'kal-odnosnik');
      b.type = 'button';
      b.append(element('span', null, `${t(`karta.kal_krotko.${w.id}.${x.id}`)}: `));
      b.append(element('span', 'kal-przesuniecie__terminy liczby', etapy(w, x)));
      b.append(' ', element('span', 'kal-odnosnik__zob', t('karta.kal_zob_wpis')));
      b.addEventListener('click', () => przejdzDo(w.id));
      li.append(b);
      lista.append(li);
    }
  }
  box.append(lista);
  box.append(element('p', 'kal-ramka__uwaga', t('karta.kal_przesuniete_uwaga')));
  return box;
}

// ── Panel „Co się zmieni?” (D6.2b, decyzje Ani 11.12.2026): tylko najbliższy termin ──
// Duża data, jedno zdanie z tekstu wpisu (co podaje dokument), status i źródło tego terminu; pod spodem
// „i jeszcze N terminów ▸” – otwiera dużą kartę „zmiany” z całym kalendarzem (src/karta-duza.js, data-karta).
function najblizszy(wpisy, dzis) {
  const { najblizszy: n, pozostale } = najblizszyTermin(wpisy, dzis);
  const czesci = [element('p', 'kal-najblizszy__etykieta etykieta-mala', t('karta.kal_najblizszy'))];
  if (n) {
    const { wpis: w, termin: x } = n;
    czesci.push(element('p', 'kal-najblizszy__data liczby', formatTerminu(x)));
    czesci.push(element('p', 'kal-najblizszy__zdanie', pierwszeZdanie(t(w.tekst))));
    czesci.push(element('p', 'kal-najblizszy__status', null));
    czesci.at(-1).append(element('span', `kal-status kal-status--${w.status}`, t(`karta.kal_status.${w.status}`)));
    const z = w.zrodla.find((zr) => zr.id === x.zrodlo) ?? w.zrodla[0];
    if (z) czesci.push(linijkaZrodla({ ...z, miejsce: x.miejsce ?? z.miejsce }));
  } else {
    czesci.push(element('p', 'kal-najblizszy__zdanie', t('karta.kal_brak_najblizszego')));
  }
  const b = element('button', 'kal-najblizszy__wiecej');
  b.type = 'button';
  b.dataset.karta = 'zmiany';
  b.setAttribute('aria-haspopup', 'dialog');
  b.textContent = t('karta.kal_jeszcze', tn('karta.kal_jeszcze_terminy', pozostale));
  czesci.push(element('p', 'kal-najblizszy__wiersz'));
  czesci.at(-1).append(b);
  return czesci;
}

// ── Wejście ──────────────────────────────────────────────────────────────────

// Wołane z src/karta.js przy pierwszym otwarciu pytania „Co się zmieni?”. kontener – cały kalendarz (duża karta
// „zmiany”), panel – miejsce na najbliższy termin w panelu; okienka – funkcja zwracająca okienka C (albo null).
export async function pokazKalendarz(kontener, panel, okienka) {
  okienkaGetter = okienka;
  let dane = null;
  try {
    const odp = await fetch(`${import.meta.env.BASE_URL}data/kalendarz.json`);
    dane = odp.ok ? await odp.json() : null;
  } catch {
    dane = null;
  }
  if (!dane?.wpisy) {
    kontener.replaceChildren(element('p', 'brak-danych', t('karta.kal_brak')));
    panel.replaceChildren(element('p', 'brak-danych', t('karta.kal_brak')));
    return;
  }
  // Na stronę tylko wpisy z poziomem weryfikacji ≥ 1 (pilnuje też scripts/testy-kalendarz.mjs).
  const wpisy = dane.wpisy.filter((w) => w.poziom_weryfikacji >= 1);
  const wstep = element('div', 'kal-wstep');
  wstep.append(element('p', 'kal-wstep__tekst', t('karta.kal_wstep', data(dane.stan_na))), element('p', 'kal-wstep__podpis', t('slownik.objasnienie')));
  kontener.replaceChildren(wstep, ramkaPrzesuniec(wpisy), osCzasu(wpisy));
  panel.replaceChildren(...najblizszy(wpisy, dzisWarszawa()));
}
