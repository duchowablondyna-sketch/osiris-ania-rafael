// Kalkulator kosztu energii po cenie RCE w zakładce „Gdzie” (E2, PR 2; decyzje Ani 3.12.2026):
// zawsze otwarta ramka pod „Ile MW potrzebujesz?” (zmiana decyzji Ani 3.12.2026 po podglądzie: bez zwijania).
// Ceny (public/data/rce-historia.json, ok. 30–36 KB po kompresji) pobieramy dopiero przy pierwszym użyciu – fokus
// w polu MW albo zmiana któregoś pola – raz na wizytę. Wynik, zastrzeżenia i źródło – dopiero po poprawnej liczbie MW.
// Obliczenia: src/kalkulator-rce-licz.js.
// Wpisywanie MW – te same zasady co w E1 (czytajMw: „1,5” tak, „1.500” i GW – komunikat zamiast zgadywania).
import { t, liczba, formatDoby, JEZYK } from './jezyk.js';
import { czytajMw } from './wyszukiwarka-mocy.js';
import { policz, trzyCyfry, datyPobrania, CALA_DOBA } from './kalkulator-rce-licz.js';

// Komunikaty pola MW – te same co w E1 (szukaj.blad_…).
const BLEDY_MW = {
  zero: 'szukaj.blad_zero',
  'nie-liczba': 'szukaj.blad_liczba',
  kropka: 'szukaj.blad_kropka',
  przecinek: 'szukaj.blad_przecinek',
  jednostka: 'szukaj.blad_jednostka',
};

// Data pobrania (ISO) → doba w Polsce, zapisana wg języka strony.
const dobaPobrania = (iso) =>
  formatDoby(new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }));

// Plik cen pobierany raz na wizytę – wspólny dla kalkulatora i karty „Ile kosztuje? · Skąd to wiemy” (D6.2, meta.metoda).
let historiaRce = null;
export function wczytajHistorieRce() {
  historiaRce ??= fetch(`${import.meta.env.BASE_URL}data/rce-historia.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((h) => {
      if (!h?.doby || !h?.meta) throw new Error('rce-historia.json bez doby/meta');
      return h;
    });
  return historiaRce;
}

export function kalkulatorRce() {
  const el = (id) => document.getElementById(id);
  if (!el('kalkulator')) return;
  const formularz = el('kalkulator-formularz');
  const poleMw = el('kalkulator-mw');
  const od = el('kalkulator-od');
  const doGodz = el('kalkulator-do');
  const status = el('kalkulator-status');
  const wynik = el('kalkulator-wynik');
  const zrodlo = el('kalkulator-zrodlo');

  // Godziny „od” 0–23 i „do” 1–24; na start 8–16 (tylko podpowiedź – liczy się, gdy wybrano „od – do”).
  for (let h = 0; h < 24; h++) od.add(new Option(`${h}:00`, String(h), false, h === 8));
  for (let h = 1; h <= 24; h++) doGodz.add(new Option(`${h}:00`, String(h), false, h === 16));

  let historia = null; // null – jeszcze nie wczytane; false – błąd
  let wczytywanie = null;

  const ustawStatus = (tekst, blad = false) => {
    status.textContent = tekst;
    status.classList.toggle('szukaj-mw__status--blad', blad);
  };

  function wczytaj() {
    wczytywanie ??= wczytajHistorieRce()
      .then((h) => {
        historia = h;
      })
      .catch((e) => {
        console.warn('Kalkulator RCE: nie wczytano cen –', e.message);
        historia = false;
      })
      .then(odswiez);
    return wczytywanie;
  }

  const wybrane = (nazwa) => formularz.querySelector(`input[name="${nazwa}"]:checked`)?.value;

  // Jedna pozycja listy godzin: „13:00–14:00 · 210,55 zł/MWh” (+ „w wybranych godzinach”).
  function pozycjaGodziny(p) {
    const li = document.createElement('li');
    li.append(t('kalk.godzina', p.godz, p.godz + 1, liczba(p.srednia, 2)));
    if (p.wybrana) {
      li.classList.add('kalkulator__wybrana');
      const s = document.createElement('span');
      s.className = 'kalkulator__znacznik';
      s.textContent = ` · ${t('kalk.wybrana')}`;
      li.append(s);
    }
    return li;
  }

  function odswiez() {
    // Najpierw wpis MW: pusty – nic poza polami; niejasny – komunikat jak w E1 (bez zgadywania).
    const mw = czytajMw(poleMw.value);
    if (mw.stan !== 'ok') {
      ustawStatus(mw.stan === 'pusty' ? '' : t(BLEDY_MW[mw.stan]), mw.stan !== 'pusty');
      wynik.hidden = true;
      return;
    }
    if (historia === null) {
      ustawStatus(t('kalk.wczytywanie'));
      wynik.hidden = true;
      return;
    }
    if (historia === false) {
      ustawStatus(t('kalk.blad_pliku'), true);
      wynik.hidden = true;
      return;
    }
    const godziny = wybrane('kalk-godziny') === 'od-do' ? { od: Number(od.value), do: Number(doGodz.value) } : CALA_DOBA;
    const w = policz({ historia, mw: mw.mw, godziny, dni: wybrane('kalk-dni'), rodzajOkresu: wybrane('kalk-okres') });
    if (w.blad) {
      ustawStatus(t(w.blad === 'godziny' ? 'kalk.blad_godziny' : w.blad === 'brak-godzin' ? 'kalk.blad_brak_godzin' : 'kalk.blad_pliku'), true);
      wynik.hidden = true;
      return;
    }
    ustawStatus('');
    const k = trzyCyfry(w.koszt);
    el('kalkulator-koszt').textContent = t('kalk.kwota', liczba(k.liczba), k.rzad);
    el('kalkulator-zakres').textContent = t(
      'kalk.zakres',
      liczba(Math.round(w.energiaMwh * 10) / 10),
      liczba(mw.mw),
      liczba(w.godzin),
      formatDoby(w.okres.od),
      formatDoby(w.okres.do),
    );
    const brak = el('kalkulator-brakujace');
    brak.hidden = !w.brakujace.length;
    brak.textContent = w.brakujace.length
      ? t('kalk.brakujace', w.brakujace.map(formatDoby).join(', '), liczba(w.dobPoliczonych), liczba(w.dobWOkresie))
      : '';
    el('kalkulator-srednia').textContent = t('kalk.srednia', liczba(w.srednia, 2), liczba(w.srednia / 1000, 2));
    el('kalkulator-najtansze').replaceChildren(...w.najtansze.map(pozycjaGodziny));
    el('kalkulator-najdrozsze').replaceChildren(...w.najdrozsze.map(pozycjaGodziny));
    el('kalkulator-ujemne').textContent = t('kalk.ujemne', liczba(w.ujemne));
    // Źródło: data pobrania cen z tego okresu i zdanie PSE o przetworzeniu – dosłownie z pliku danych
    // (w wersji EN po polsku, z lang="pl", a za nim nasze tłumaczenie).
    const daty = datyPobrania(historia, w.okres);
    const pobrano = daty
      ? [...new Set([daty.od, daty.do].map(dobaPobrania))].join(' – ')
      : t('wspolne.brak_danych');
    const zdanie = document.createElement('span');
    zdanie.lang = 'pl';
    zdanie.textContent = historia.meta.przetworzenie?.tekst ?? '';
    zrodlo.replaceChildren(`${t('kalk.zrodlo_przed', pobrano)} `, zdanie, ` ${t('kalk.zrodlo_po')}`);
    if (JEZYK === 'pl') zdanie.removeAttribute('lang');
    wynik.hidden = false;
  }

  // Pierwsze użycie: fokus w polu MW albo zmiana któregoś pola → pobranie cen (raz; wczytaj() pamięta obietnicę).
  poleMw.addEventListener('focus', wczytaj);
  // Zmiana „od”/„do” wybiera „od – do” (nikt nie zmienia godzin, chcąc liczyć całą dobę).
  for (const lista of [od, doGodz]) {
    lista.addEventListener('change', () => {
      formularz.querySelector('input[name="kalk-godziny"][value="od-do"]').checked = true;
    });
  }
  formularz.addEventListener('input', () => (wczytaj(), odswiez()));
  formularz.addEventListener('change', () => (wczytaj(), odswiez()));
  formularz.addEventListener('submit', (e) => e.preventDefault());
}
