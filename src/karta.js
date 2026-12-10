// Karta Polski – panel B na /mapa/ (lewy dolny róg). Napisy liczy src/karta-teksty.js; tu tylko wstawiamy je na stronę,
// obsługujemy zakładki i pilnujemy wysokości panelu. Dane: public/data/karta.json (scripts/karta/pobierz.mjs)
// i rce.json (ten sam plik co w okienku PSE – przekazywany z src/main.js, bez drugiego pobrania).
import { tekstyKarty, formatCzasu, CO2_SKALA_MAX, PROG_STARYCH_H } from './karta-teksty.js';
import { wiecejPonizej, wysokoscPrzycisku } from './wiecej-ponizej.js';
import { TELEFON } from './zwijanie.js';
import { t, liczba } from './jezyk.js';
import { oznaczTerminy, objasnienie, terminRce } from './terminy.js';

const $ = (id) => document.getElementById(id);

function ustaw(id, tekst, brak = false) {
  const e = $(id);
  e.textContent = tekst;
  e.classList.toggle('brak-danych', brak);
}

// „?” przy pasku „wiatr, słońce i inne OZE” – przycisk z okienkiem C (zasada: każdy „?” na stronie jest klikalny).
// Jeden stały element: panel przebudowuje paski co minutę, a podpięcie okienka (okienka.podlacz) zostaje na przycisku.
const pytajnikOze = document.createElement('button');
pytajnikOze.type = 'button';
pytajnikOze.className = 'karta__moc-pytajnik';
pytajnikOze.textContent = '?';
pytajnikOze.setAttribute('aria-label', t('karta.pytajnik_aria'));
pytajnikOze.setAttribute('aria-haspopup', 'dialog');

// Treść okienka „?”: nagłówek + to samo wyjaśnienie co w liście pod paskami (czytane ze strony – jedno źródło tekstu)
// + linijka źródła z tekstyMocy() (ta sama co pod paskami).
function trescPytajnika() {
  const m = ostatnie?.moc;
  const wyjasnienie = $('karta-moce-niepewnosc')?.textContent.trim();
  if (!m?.ok || !wyjasnienie) return null;
  const el = document.createElement('div');
  el.className = 'okienko-pytajnik';
  const tytul = document.createElement('strong');
  tytul.textContent = t('karta.pytajnik_tytul');
  const tekst = document.createElement('p');
  tekst.textContent = wyjasnienie;
  const zrodlo = document.createElement('p');
  zrodlo.className = 'zrodlo';
  const etykieta = document.createElement('span');
  etykieta.className = 'zrodlo__etykieta';
  etykieta.textContent = t('wspolne.zrodlo');
  zrodlo.append(etykieta, ` ${m.zrodlo}`);
  el.append(tytul, tekst, zrodlo); // okienko C przykleja linijkę źródła do dołu
  return el;
}

// Paski „Ile pracuje z tego, co mamy”: szary tor = moc zainstalowana, kolorowy pasek = produkcja teraz.
// Wszystkie liczby i napisy z tekstyMocy() (src/karta-teksty.js). Tor jest tylko dla oka – liczby stoją w tekście obok.
function pokazMoce(m) {
  const lista = $('karta-moce-lista');
  if (!m.ok) {
    ustaw('karta-moce-podpis', m.tekst, true);
    lista.replaceChildren();
    return;
  }
  ustaw('karta-moce-podpis', m.podpis);
  $('karta-moce-zrodlo').textContent = m.zrodlo;
  lista.replaceChildren(
    ...m.paski.map((p) => {
      const li = document.createElement('li');
      li.className = `karta__moc karta__moc--${p.klucz}` + (p.niepewny ? ' karta__moc--niepewny' : '') + (p.ponad ? ' karta__moc--ponad' : '');
      const wiersz = document.createElement('div');
      wiersz.className = 'karta__moc-wiersz';
      const nazwa = document.createElement('span');
      nazwa.textContent = p.nazwa;
      const liczba = document.createElement('span');
      liczba.className = 'liczby';
      liczba.textContent = p.tekst;
      if (p.niepewny) liczba.append(' ', pytajnikOze); // ten sam przycisk przy każdym odświeżeniu – okienko C zostaje podpięte
      wiersz.append(nazwa, liczba);
      const tor = document.createElement('div');
      tor.className = 'karta__moc-tor';
      tor.setAttribute('aria-hidden', 'true');
      const produkcja = document.createElement('span');
      produkcja.className = 'karta__moc-produkcja';
      produkcja.style.width = `${(p.udzial * 100).toFixed(2)}%`;
      tor.append(produkcja);
      li.append(wiersz, tor);
      if (p.dopisek) {
        const d = document.createElement('p');
        d.className = 'karta__moc-dopisek';
        d.textContent = `▸ ${p.dopisek}`;
        li.append(d);
      }
      return li;
    }),
  );
}

const pokazTekst = (id, tekst) => {
  $(id).textContent = tekst ?? '';
  $(id).hidden = !tekst;
};

// D1 – łagodniejszy znak (decyzja Ani 10.12.2026, wariant Z2 – sam tekst, szaro, bez znaku): dane „nie najnowsze”
// i „stare” (ponad PROG_STARYCH_H h). Prawdziwy brak danych o miksie zostaje z pomarańczowym ⚠.
// Po „stan na …”: „ · ponad 6 h temu” (stare) albo „ · dane nie są najnowsze” (powód od PSE).
function dopiszStare(el, k) {
  if (!k.plakietka) return;
  el.append(' · ', k.plakietkaRodzaj === 'stare' ? t('karta.skrot_godzin_temu', PROG_STARYCH_H) : t('karta.skrot_nie_najnowsze'));
}
// Plakietka (panel i okienko Polski): brak danych – ⚠ i pomarańcz jak dotąd; nie najnowsze / stare – sam szary tekst.
function wypelnijPlakietke(p, znak, tekst, k) {
  const lagodna = Boolean(k.plakietka) && k.plakietkaRodzaj !== 'brak';
  p.classList.toggle('karta__plakietka--stare', lagodna);
  znak.hidden = lagodna;
  tekst.textContent = lagodna ? (k.plakietkaKrotka ?? k.plakietka) : (k.plakietka ?? '');
}

// Etap C2 (P1): zwinięta Karta (komputer) i kafelki 2×2 (telefon) – te same napisy z tekstyKarty(). Wolna moc – src/moce.js.
function pokazSkrot(k) {
  const c = k.ok ? k.skrotCzesci : null;
  const stan = c ? c.stan : null;
  pokazTekst('skrot-produkcja', c ? c.produkcja : k.skrot);
  pokazTekst('skrot-bohater', c?.bohater);
  pokazTekst('skrot-drugi', c?.drugi);
  pokazTekst('skrot-rce', c?.rce);
  pokazTekst('skrot-stan', stan);
  if (stan) dopiszStare($('skrot-stan'), k);
  pokazTekst('skrot-wniosek', k.wnioski?.krotki);
  $('kafel-bohater').textContent = k.ok ? k.kafle.bohater : '–';
  $('kafel-drugi').textContent = k.ok ? k.kafle.drugi : '–';
  $('kafel-rce').textContent = k.kafle?.rce ?? '–';
  $('kafel-stan').textContent = stan ?? k.skrot;
  if (stan) dopiszStare($('kafel-stan'), k);
  pokazTekst('kafel-wniosek', k.wnioski?.krotki);
}

// Kawałek zwiniętej Karty albo kafelek → Karta otwarta na zakładce z data-zakladka (P1, Etap C2).
function otwieraniePoZakladce() {
  const karta = $('karta');
  const naZakladce = (z) => document.getElementById(`zakladka-${z}`)?.click();
  karta.querySelector('.karta__naglowek').addEventListener('click', (e) => {
    const z = e.target.closest('[data-zakladka]')?.dataset.zakladka;
    if (z && !karta.open) setTimeout(() => naZakladce(z)); // po przełączeniu <details>
  });
  for (const kafel of document.querySelectorAll('#kafelki-polski [data-zakladka]')) {
    kafel.setAttribute('aria-label', t('karta.kafel_aria', kafel.textContent.trim()));
    kafel.addEventListener('click', () => {
      karta.open = true;
      naZakladce(kafel.dataset.zakladka);
    });
  }
}

// Objaśnienia F1 w Karcie (Etap C2): GW, OZE, kWh w pełniejszym wniosku; RCE przy cenie; saldo, KOBiZE, IPCC w Metodologii.
// Teksty tylko ze słownika (slownik.*); RCE – część PSE ze źródłem i zdanie OSIRIS z podpisem „objaśnienie OSIRIS”.
let okienkaKarty = null;
function oznaczKarte() {
  if (!okienkaKarty) return;
  const termin = (slowo, klucz) => ({ slowo, tytul: t(`${klucz}_termin`), czesci: objasnienie(klucz) });
  oznaczTerminy($('karta-wniosek'), [termin('GW', 'slownik.mw'), termin(t('slownik.oze_w_zdaniu'), 'slownik.oze'), termin('kWh', 'slownik.mwh')], okienkaKarty);
}
function oznaczStaleTerminy() {
  const termin = (slowo, klucz) => ({ slowo, tytul: t(`${klucz}_termin`), czesci: objasnienie(klucz) });
  oznaczTerminy(
    $('karta-cena-etykieta'),
    [terminRce()],
    okienkaKarty,
  );
  oznaczTerminy(
    document.querySelector('#karta-ile .karta__metodologia ul'),
    [termin(t('slownik.saldo_w_zdaniu'), 'slownik.saldo'), termin('KOBiZE', 'slownik.kobize'), termin('IPCC', 'slownik.ipcc')],
    okienkaKarty,
  );
}

// Ostatnie napisy panelu – z nich (i tylko z nich) powstaje okienko Polski.
let ostatnie = null;

function pokaz(karta, rce) {
  const k = tekstyKarty(karta, rce, Date.now());
  ostatnie = k;

  $('karta-plakietka').hidden = !k.plakietka;
  wypelnijPlakietke($('karta-plakietka'), $('karta-plakietka-znak'), $('karta-plakietka-tekst'), k);
  pokazSkrot(k);
  $('karta-skrot').classList.toggle('brak-danych', k.plakietkaRodzaj === 'brak');

  ustaw('karta-cena', k.cena.wartosc, !k.cena.ok);
  $('karta-cena-kwh').textContent = k.cena.kwh ?? '';
  $('karta-cena-opis').textContent = k.cena.opis;
  ustaw('karta-zrodlo', k.pobrano ? t('karta.zrodlo_pobrano', k.pobrano) : t('karta.zrodlo_brak'), !k.pobrano);
  pokazMoce(k.moc);

  const procent = $('karta-procent');
  // Bez danych o miksie – podpis i pasek znikają (bez pustej przerwy w panelu).
  for (const id of ['karta-podpis', 'karta-pasek', 'karta-legenda-paska']) $(id).hidden = !k.ok;
  procent.disabled = !k.ok; // bez danych nie ma czego pokazać w okienku
  if (!k.ok) {
    procent.textContent = '';
    procent.className = 'karta__procent liczby';
    procent.removeAttribute('aria-label');
    ustaw('karta-zdanie', t('karta.brak_miksu'), true);
    for (const id of ['karta-wniosek', 'karta-zapotrzebowanie', 'karta-wiatr-slonce']) pokazTekst(id, null);
    $('karta-podpis').textContent = '';
    $('karta-pasek').replaceChildren();
    $('karta-legenda-paska').replaceChildren();
    for (const id of ['karta-co2', 'karta-wymiana']) ustaw(id, t('wspolne.brak_danych_pse'), true);
    for (const id of ['karta-co2-opis', 'karta-wymiana-opis']) $(id).textContent = '';
    $('karta-co2-dokladnie').textContent = t('wspolne.brak_danych');
    $('karta-sprawdzian').textContent = t('wspolne.brak_danych');
    return;
  }

  procent.textContent = k.bohater.procent;
  procent.className = `karta__procent liczby karta__procent--${k.bohater.grupa}`;
  procent.setAttribute('aria-label', t('karta.procent_aria', k.bohater.procent, k.bohater.krotko));
  ustaw('karta-zdanie', k.bohater.zdanie);
  $('karta-podpis').textContent = k.podpis;
  // Etap C2: pełniejszy wniosek i „Ile pracuje” – zapotrzebowanie PSE, wiatr i słońce (bez danych – ukryte).
  pokazTekst('karta-wniosek', k.wnioski?.pelny);
  pokazTekst('karta-zapotrzebowanie', k.zapotrzebowanie?.linijka);
  pokazTekst('karta-wiatr-slonce', k.zapotrzebowanie?.wiatrSlonce);
  oznaczKarte();

  // Pasek: szerokość odcinka = udział; kolory jak na mapie (zmienne CSS, zmieniają się z Dzień/Noc).
  // Dla czytnika ekranu i bez kolorów – legenda pod paskiem z nazwami i procentami.
  $('karta-pasek').replaceChildren(
    ...k.pasek.map((p) => {
      const s = document.createElement('span');
      s.className = `karta__odcinek karta__odcinek--${p.grupa}`;
      s.style.width = `${(p.udzial * 100).toFixed(2)}%`;
      return s;
    }),
  );
  $('karta-legenda-paska').replaceChildren(
    ...k.pasek.map((p) => {
      const li = document.createElement('li');
      const kolor = document.createElement('span');
      kolor.className = `karta__kolor karta__odcinek--${p.grupa}`;
      kolor.setAttribute('aria-hidden', 'true');
      const liczba = document.createElement('span');
      liczba.className = 'liczby';
      liczba.textContent = p.tekst;
      li.append(kolor, `${p.nazwa} `, liczba);
      return li;
    }),
  );

  ustaw('karta-co2', k.co2.wartosc);
  $('karta-co2-opis').textContent = k.co2.opis;
  ustaw('karta-wymiana', k.wymiana.wartosc);
  $('karta-wymiana-opis').textContent = k.wymiana.opis;
  $('karta-co2-dokladnie').textContent = k.metodologia.co2;
  $('karta-sprawdzian').textContent = k.metodologia.sprawdzian ?? t('wspolne.brak_danych');
}

// Kalendarz energetyki („Co się zmieni”): moduł i dane dopiero przy pierwszym otwarciu zakładki (Etap K3).
let kalendarz = null;
function otworzKalendarz() {
  kalendarz ??= import('./kalendarz.js').then((m) => m.pokazKalendarz($('karta-kalendarz'), () => okienkaKarty));
}

// Zakładki (wzorzec WAI-ARIA „Tabs”): kliknięcie albo strzałki ←/→, Home, End; aktywna zakładka ma tabindex 0.
function zakladki() {
  const lista = [...document.querySelectorAll('.karta [role="tab"]')];
  function wybierz(zakladka, fokus = false) {
    for (const z of lista) {
      const wybrana = z === zakladka;
      z.setAttribute('aria-selected', String(wybrana));
      z.tabIndex = wybrana ? 0 : -1;
      $(z.getAttribute('aria-controls')).hidden = !wybrana;
    }
    if (zakladka.id === 'zakladka-zmiany') otworzKalendarz();
    if (fokus) zakladka.focus();
  }
  for (const z of lista) {
    z.addEventListener('click', () => wybierz(z));
    z.addEventListener('keydown', (e) => {
      const i = lista.indexOf(z);
      const cel = { ArrowRight: lista[(i + 1) % lista.length], ArrowLeft: lista[(i - 1 + lista.length) % lista.length], Home: lista[0], End: lista.at(-1) }[e.key];
      if (!cel) return;
      e.preventDefault();
      wybierz(cel, true);
    });
  }
}

// Wysokość: rozwinięty panel kończy się 12 px pod okienkiem PSE (nie zasłania „Odtwórz dobę”).
// Nagłówek i zakładki stoją na stałe u góry; przewija się tylko treść zakładki (zmienna --karta-tresc-max).
// Wcześniej przewijał się cały panel i zakładki wjeżdżały pod półprzezroczysty nagłówek „Karta Polski” (23.11.2026).
// Okienko PSE zmienia wysokość (dane, odtwarzanie doby) – stąd obserwator rozmiaru zamiast jednego pomiaru.
const NAJMNIEJ_PX = 160;
function pilnujWysokosci() {
  const karta = $('karta');
  const okno = document.querySelector('.wskaznik');
  const main = karta.parentElement;
  const naglowek = karta.querySelector('.karta__naglowek');
  const zakladki = karta.querySelector('.karta__zakladki');
  const dopasuj = () => {
    const gora = okno ? okno.offsetTop + okno.offsetHeight + 12 : 16;
    const dol = parseFloat(getComputedStyle(karta).bottom) || 0; // odstęp od dołu z CSS (nad „← OSIRIS”)
    // Telefon: rozwinięta Karta to panel od dołu, najwyżej 70% wysokości ekranu (src/style.css).
    const panel = TELEFON.matches ? Math.round(window.innerHeight * 0.7) : Math.max(NAJMNIEJ_PX, main.clientHeight - gora - dol);
    const ramka = karta.offsetHeight - karta.clientHeight; // górna + dolna krawędź panelu
    // Stałe części panelu + miejsce na „↓ więcej poniżej” pod treścią (src/wiecej-ponizej.js).
    const stale = naglowek.offsetHeight + zakladki.offsetHeight + ramka + wysokoscPrzycisku();
    karta.style.setProperty('--karta-tresc-max', `${Math.max(60, panel - stale)}px`);
  };
  const obserwator = new ResizeObserver(dopasuj);
  obserwator.observe(main);
  if (okno) obserwator.observe(okno);
  obserwator.observe(naglowek);
  dopasuj();
}

// ── Okienko Polski (wzór C, src/okienko.js): po najechaniu na dużą liczbę „XX%” albo Tabem; kliknięcie przypina. ──
// Wszystkie liczby z tekstyKarty() (te same co w panelu) – tu nic się nie liczy, tylko wstawia napisy.
const SVG = 'http://www.w3.org/2000/svg';
const PROMIEN = 100 / (2 * Math.PI); // obwód 100 – długość kawałka = procent

function element(tag, klasa, tekst) {
  const e = document.createElement(tag);
  if (klasa) e.className = klasa;
  if (tekst !== undefined) e.textContent = tekst;
  return e;
}

// Pierścień: kawałki po kolei od godziny 12, zgodnie z ruchem wskazówek; reszta prądu – szary tor. W środku „razem”.
function pierscien(o) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 42 42');
  svg.setAttribute('class', 'okienko-polski__pierscien');
  svg.setAttribute('aria-hidden', 'true');
  const kolo = (klasa) => {
    const c = document.createElementNS(SVG, 'circle');
    c.setAttribute('cx', '21');
    c.setAttribute('cy', '21');
    c.setAttribute('r', String(PROMIEN));
    c.setAttribute('class', klasa);
    return c;
  };
  svg.append(kolo('okienko-polski__tor'));
  let start = 0;
  for (const k of o.kawalki) {
    const dl = k.udzial * 100;
    // Mała przerwa po każdym kawałku (podobne odcienie zieleni się nie zlewają); bardzo małe kawałki zostają widoczne.
    const kreska = Math.max(0, dl - Math.min(0.6, dl / 3));
    const c = kolo(`okienko-polski__luk okienko-polski__kolor--${k.grupa}`);
    c.setAttribute('stroke-dasharray', `${kreska.toFixed(3)} ${(100 - kreska).toFixed(3)}`);
    c.setAttribute('stroke-dashoffset', (25 - start).toFixed(3)); // 25 = przesunięcie na godzinę 12
    svg.append(c);
    start += dl;
  }
  const napis = document.createElementNS(SVG, 'text');
  napis.setAttribute('x', '21');
  napis.setAttribute('y', '21');
  napis.setAttribute('class', 'okienko-polski__srodek');
  napis.textContent = o.razem;
  svg.append(napis);
  return svg;
}

function trescOkienka(k, wiecej) {
  if (!k?.ok) return null;
  const o = k.okienko;
  const el = element('div', `okienko-polski okienko-polski--${k.bohater.grupa}`);
  el.append(element('strong', '', o.naglowek), element('div', 'okienko-polski__stan', o.stan));
  if (k.plakietka) {
    const p = element('p', 'karta__plakietka okienko-polski__plakietka');
    const znak = element('span', 'karta__plakietka-znak', '⚠');
    znak.setAttribute('aria-hidden', 'true');
    const tekst = element('span');
    p.append(znak, ' ', tekst);
    wypelnijPlakietke(p, znak, tekst, k);
    el.append(p);
  }

  // Pierścień + lista kawałków (lista jest dla czytnika ekranu i bez kolorów; pierścień tylko dla oka).
  const miks = element('div', 'okienko-polski__miks');
  const lista = element('ul', 'okienko-polski__lista');
  lista.setAttribute('aria-label', o.naglowek);
  for (const k of o.kawalki) {
    const li = element('li');
    const kolor = element('span', `karta__kolor okienko-polski__kolor--${k.grupa}`);
    kolor.setAttribute('aria-hidden', 'true');
    li.append(kolor, element('span', 'okienko-polski__nazwa', k.nazwa), element('span', 'liczby', k.tekst));
    lista.append(li);
  }
  const razem = element('li', 'okienko-polski__razem');
  razem.append(element('span', 'okienko-polski__nazwa', t('okienko_polski.razem')), element('span', 'liczby', o.razem));
  lista.append(razem);
  miks.append(pierscien(o), lista);
  el.append(miks);

  // Pasek CO2 0–1500 g/kWh z kropką „tu jesteśmy”.
  const co2 = element('div', 'okienko-polski__co2');
  const tytul = element('div', 'okienko-polski__co2-tytul');
  tytul.innerHTML = t('okienko_polski.co2_tytul'); // stały tekst ze słownika (z <sub>), bez danych
  const skala = element('div', 'okienko-polski__skala');
  skala.setAttribute('aria-hidden', 'true');
  const kropka = element('span', 'okienko-polski__kropka');
  kropka.style.left = `${(o.co2.polozenie * 100).toFixed(2)}%`;
  skala.append(kropka);
  const krance = element('div', 'okienko-polski__krance liczby');
  krance.setAttribute('aria-hidden', 'true');
  // Ta sama jednostka co w zdaniu „tu jesteśmy” (g CO₂eq/kWh – decyzja Ani 23.11.2026).
  krance.append(element('span', '', '0'), element('span', '', `${liczba(CO2_SKALA_MAX)} g CO₂eq/kWh`));
  co2.append(tytul, skala, krance, element('div', 'okienko-polski__tu', o.co2.tekst));
  el.append(co2);

  el.append(element('div', 'okienko-polski__zdanie', o.zdanie));
  const przycisk = element('button', 'okienko-polski__wiecej', t('okienko_polski.wiecej'));
  przycisk.type = 'button';
  przycisk.setAttribute('aria-label', t('okienko_polski.wiecej_aria'));
  przycisk.addEventListener('click', wiecej);
  el.append(przycisk);

  const zrodlo = element('p', 'zrodlo');
  zrodlo.append(element('span', 'zrodlo__etykieta', t('wspolne.zrodlo')), k.pobrano ? t('karta.zrodlo_pobrano', k.pobrano) : 'PSE');
  el.append(zrodlo); // okienko C przykleja linijkę źródła do dołu
  return el;
}

// Wołane z src/main.js po wczytaniu mapy (wtedy powstają okienka).
export function podlaczOkienkoPolski(okienka) {
  okienkaKarty = okienka;
  oznaczStaleTerminy();
  oznaczKarte();
  // „Więcej”: okienko się zamyka, w zakładce ILE I JAK CZYSTO rozwija się Metodologia, fokus na jej nagłówek.
  const wiecej = () => {
    okienka.zamknij();
    document.getElementById('zakladka-ile').click();
    const metodologia = document.querySelector('#karta-ile .karta__metodologia');
    metodologia.open = true;
    metodologia.querySelector('summary').focus();
  };
  okienka.podlacz($('karta-procent'), () => trescOkienka(ostatnie, wiecej));
  okienka.podlacz(pytajnikOze, trescPytajnika); // „?” przy pasku OZE → „Dlaczego znak zapytania?”
}

// rceGotowe: obietnica z obiektem rce.json albo null (src/main.js).
export function uruchomKarte(rceGotowe) {
  zakladki();
  otwieraniePoZakladce();
  pilnujWysokosci();
  // Każda zakładka, która się nie mieści: zanikanie u dołu i „↓ więcej poniżej” (jak w okienku C).
  for (const tresc of document.querySelectorAll('.karta__tresc')) wiecejPonizej(tresc);
  // Cloudflare Pages na brakujący plik odpowiada stroną HTML (kod 200) – wtedy .json() rzuca błąd i mamy „brak danych”.
  const kartaGotowa = fetch(`${import.meta.env.BASE_URL}data/karta.json`, { cache: 'no-store' })
    .then((odp) => (odp.ok ? odp.json() : null))
    .catch(() => null);
  return Promise.all([kartaGotowa, rceGotowe.catch(() => null)]).then(([karta, rce]) => {
    pokaz(karta, rce);
    // Stopka „Źródła i licencje”: data pobrania albo – przy prawdziwym braku – „brak danych”.
    const pobrano = $('karta-pobrano');
    if (pobrano) pobrano.textContent = karta?.kwadrans && karta.czas_pobrania ? formatCzasu(karta.czas_pobrania) : t('wspolne.brak_danych');
    // Co minutę: nowy kwadrans ceny i sprawdzenie wieku danych (plakietka po 6 h).
    setInterval(() => pokaz(karta, rce), 60_000);
    return karta;
  });
}
