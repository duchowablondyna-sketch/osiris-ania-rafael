// Narzędzia zakładki „Gdzie” (decyzje Ani 27.11.2026): w jednym miejscu – tam, gdzie pole „Ile MW potrzebujesz?”
// (kolejność E1/C1 bez zmian) – pole MW i pole „Szukaj stacji po nazwie”; pod nimi podsumowanie podzielone na
// operatorów (wariant 2: lista, operator pod operatorem). Od D6.2c (decyzje Ani 11.12.2026, wariant A) sekcje PSE,
// PGE i Energi stoją w dużej karcie „siec”: pozycja z wynikiem otwiera kartę od razu przy sekcji swojego operatora
// (po zamknięciu fokus wraca na tę pozycję), a linijka filtra u góry karty mówi, jaki filtr działa (bez filtra ukryta).
// Sekcje filtrują swoje listy same (zastosuj(filtr)).
//
// Kolejny operator (np. Stoen) dołącza jednym wywołaniem: narzedzia.dodaj({ klucz, nazwa, cel, zastosuj }), gdzie
//   nazwa – klucz słownika z nazwą operatora (gdzie.operator.…),
//   cel – id elementu w karcie, przy którym karta się otwiera (albo funkcja zwracająca id),
//   zastosuj(filtr) – filtruje listę operatora i zwraca { gotowe, rok, razem, pasujace, etykiety?, dokladne }
//   (dla grup – gotowe: zastosujFiltrGrup z src/osd-wspolne.js).
// Mocy nie dodajemy – ani między operatorami, ani między grupami (zdanie pod podsumowaniem).
import { t, tn } from './jezyk.js';
import { czytajMw, doPorownania, wierszOperatora } from './wyszukiwarka-mocy.js';
import { otworzKarte } from './karta-duza.js';

// Karta lokalizacji – zamówienie mailem (tracer bullet, decyzje Ani 30.12.2026): link „Zamów →” pod podsumowaniem
// otwiera program pocztowy z adresem kontaktowym SOURCE, tematem z filtra („30 MW · Włocławek”) i krótkim
// szablonem. Nic nie wysyłamy ze strony i niczego nie zapisujemy. Adres składany z części (jak encje w „O nas”).
const ADRES_KONTAKT = ['kontakt', 'energysourcemap.com'].join('@');
export function linkZamowienia(mwTekst, nazwa) {
  const co = [mwTekst, nazwa].filter(Boolean).join(' · ').replace(/\u00a0/g, ' '); // „30 MW · Włocławek” (MW już w formatMw)
  return `mailto:${ADRES_KONTAKT}?subject=${encodeURIComponent(t('gdzie.karta_temat', co))}&body=${encodeURIComponent(t('gdzie.karta_tresc', co))}`;
}

export function narzedziaGdzie({ formatMw }) {
  const el = (id) => document.getElementById(id);
  const blok = el('szukaj-mw');
  const poleMw = el('szukaj-mw-pole');
  const poleNazwa = el('gdzie-nazwa');
  const wyczysc = el('gdzie-nazwa-wyczysc');
  const wynik = el('gdzie-wynik');
  const naglowek = el('gdzie-naglowek');
  const lista = el('gdzie-podsumowanie');
  const filtrKarty = el('karta-siec-filtr');
  const zamow = el('gdzie-zamow');
  const operatorzy = [];

  // Jedna pozycja podsumowania: tekst ze słownika; z wynikiem – przycisk otwierający kartę „siec” przy sekcji
  // operatora, ze złotą strzałką ▸ (jak inne rzeczy, które się otwierają).
  function pozycja(op, w, filtr) {
    const li = document.createElement('li');
    li.dataset.operator = op.klucz;
    const nazwa = t(op.nazwa);
    const r = wierszOperatora(w, filtr);
    if (r.rodzaj === 'brak-danych' || r.rodzaj === 'brak') {
      li.textContent = t(r.rodzaj === 'brak' ? 'gdzie.brak' : 'gdzie.brak_danych', nazwa);
      return li;
    }
    const tekst =
      r.rodzaj === 'liczba'
        ? t('gdzie.liczba', nazwa, r.n, r.razem, t(`gdzie.jednostka.${op.jednostka}`))
        : t(`gdzie.lista.${op.jednostka}`, nazwa, r.n, r.etykiety.join(', '));
    const przycisk = document.createElement('button');
    przycisk.type = 'button';
    przycisk.className = 'gdzie__do-sekcji';
    przycisk.setAttribute('aria-haspopup', 'dialog');
    przycisk.append(`${tekst} `);
    const strzalka = document.createElement('span');
    strzalka.className = 'gdzie__strzalka';
    strzalka.setAttribute('aria-hidden', 'true');
    strzalka.textContent = '▸';
    const czytnik = document.createElement('span');
    czytnik.className = 'tylko-czytnik';
    czytnik.textContent = ` – ${t('gdzie.do_listy')}`;
    przycisk.append(strzalka, czytnik);
    przycisk.addEventListener('click', () =>
      otworzKarte('siec', przycisk, { cel: typeof op.cel === 'function' ? op.cel() : op.cel }),
    );
    li.append(przycisk);
    // Ta sama nazwa stacji w kilku grupach – mogą to być różne miejsca (to samo zdanie co dotąd przy PGE).
    for (const d of r.dokladne ?? []) {
      const p = document.createElement('span');
      p.className = 'gdzie__dopisek';
      p.textContent = t('gdzie.dokladne', d.nazwa, tn('liczba.grupa_w', d.grup));
      li.append(p);
    }
    return li;
  }

  function odswiez() {
    const mw = czytajMw(poleMw.value);
    const nazwa = poleNazwa.value.trim();
    const filtr = { mw, nazwa };
    const wyniki = operatorzy.map((op) => ({ op, w: op.zastosuj(filtr) }));
    if (wyniki.some(({ w }) => w.gotowe)) blok.hidden = false;
    wyczysc.hidden = !nazwa;
    const dzialaMw = mw.stan === 'ok';
    const dzialaNazwa = Boolean(doPorownania(nazwa));
    wynik.hidden = !dzialaMw && !dzialaNazwa;
    // Linijka filtra w karcie: tylko działające części („co najmniej 150 MW”, „„kutno””); bez filtra ukryta.
    const czesci = [];
    if (dzialaMw) czesci.push(t('gdzie.filtr_mw', formatMw(mw.mw)));
    if (dzialaNazwa) czesci.push(t('gdzie.filtr_nazwa', nazwa));
    filtrKarty.hidden = !czesci.length;
    filtrKarty.textContent = czesci.length ? t('gdzie.filtr', czesci.join(' · ')) : '';
    if (wynik.hidden) {
      lista.replaceChildren();
      return;
    }
    // Rok filtra od każdego operatora (PSE podaje go w zdaniu jako tekst „2031”, OSD – jako liczbę) – porównujemy jako liczby.
    const lata = [...new Set(wyniki.filter(({ w }) => w.gotowe && w.rok).map(({ w }) => Number(w.rok)))];
    const rok = lata.length === 1 ? lata[0] : '–';
    naglowek.textContent = dzialaMw && dzialaNazwa
      ? t('gdzie.naglowek_oba', rok, formatMw(mw.mw), nazwa)
      : dzialaMw
        ? t('gdzie.naglowek_mw', rok, formatMw(mw.mw))
        : t('gdzie.naglowek_nazwa', nazwa);
    lista.replaceChildren(...wyniki.map(({ op, w }) => pozycja(op, w, { mw: dzialaMw, nazwa: dzialaNazwa })));
    if (zamow) zamow.href = linkZamowienia(dzialaMw ? formatMw(mw.mw) : '', dzialaNazwa ? nazwa : '');
  }

  poleMw.addEventListener('input', odswiez);
  poleNazwa.addEventListener('input', odswiez);
  wyczysc.addEventListener('click', () => {
    poleNazwa.value = '';
    odswiez();
    poleNazwa.focus();
  });

  return {
    dodaj(op) {
      operatorzy.push(op);
    },
    odswiez,
  };
}
