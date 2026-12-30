// Formularz „Zamów Kartę lokalizacji” w dużej karcie „zamow” (decyzje Ani 30.12.2026, droga B).
// Wysyła JSON na /api/karta (ta sama domena – Worker cloudflare/formularz/worker.js); strona niczego nie zapisuje.
// Pułapki na roboty: ukryte pole „strona_www” i czas od otwarcia (t) – sprawdza je listonosz, nie przeglądarka.
// Gdy wysyłka się nie uda – komunikat z adresem kontaktowym (link mailto z tematem, jak dawniej „Zamów →”).
import { t, JEZYK } from './jezyk.js';
import { otworzKarte } from './karta-duza.js';

const ADRES_KONTAKT = ['kontakt', 'energysourcemap.com'].join('@');
let otwartoO = 0;

// Link mailto z tematem i krótkim szablonem (zapasowa droga, gdy formularz nie zadziała).
export function linkZamowienia(co) {
  return `mailto:${ADRES_KONTAKT}?subject=${encodeURIComponent(t('gdzie.karta_temat', co))}&body=${encodeURIComponent(t('gdzie.karta_tresc', co))}`;
}

// Dane do wysłania z pól formularza (bez niczego spoza formularza).
export function daneFormularza(form, teraz = Date.now(), otwarto = otwartoO) {
  const f = new FormData(form);
  const pole = (n) => String(f.get(n) ?? '');
  return {
    imie: pole('imie'), email: pole('email'), telefon: pole('telefon'), rodzaj: pole('rodzaj'),
    mw: pole('mw'), miejsce: pole('miejsce'), rok: pole('rok'), uwagi: pole('uwagi'),
    zgoda: f.get('zgoda') === 'on', strona_www: pole('strona_www'), jezyk: JEZYK, t: otwarto || teraz,
  };
}

// Otwiera kartę z formularzem; moc i miejsce z wyszukiwarki („30”, „Włocławek”) – tylko gdy pola są puste.
export function otworzZamowienie(skad, { mw = '', miejsce = '' } = {}) {
  const form = document.getElementById('zamow-form');
  if (!form) return;
  if (mw && !form.elements.mw.value) form.elements.mw.value = mw;
  if (miejsce && !form.elements.miejsce.value) form.elements.miejsce.value = miejsce;
  otwartoO = Date.now();
  otworzKarte('zamow', skad);
}

export function podlaczFormularz() {
  const form = document.getElementById('zamow-form');
  const status = document.getElementById('zamow-status');
  if (!form || !status) return;
  const przycisk = form.querySelector('.zamow__wyslij');
  const pokaz = (tekst, rodzaj) => {
    status.replaceChildren(tekst);
    status.className = `zamow__status${rodzaj ? ` zamow__status--${rodzaj}` : ''}`;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const dane = daneFormularza(form);
    przycisk.disabled = true;
    pokaz(t('zamow.wysylanie'));
    try {
      const odp = await fetch('/api/karta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(dane),
      });
      const json = await odp.json().catch(() => ({}));
      if (!odp.ok || !json.ok) throw new Error(json.blad || String(odp.status));
      form.reset();
      pokaz(t('zamow.ok'), 'ok');
    } catch {
      const co = [dane.mw && `${dane.mw} MW`, dane.miejsce].filter(Boolean).join(' · ');
      const a = document.createElement('a');
      a.href = linkZamowienia(co);
      a.textContent = ADRES_KONTAKT;
      const p = document.createElement('span');
      p.append(`${t('zamow.blad')} `, a, '.');
      pokaz(p, 'blad');
    } finally {
      przycisk.disabled = false;
    }
  });
}
