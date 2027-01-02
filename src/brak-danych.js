// D1 – puste stany mapy (plan zatwierdzony przez Anię 10.12.2026). Gdy plik warstwy się nie wczyta:
// 1. komunikat na mapie: jedno zdanie z listą warstw, role="status", zamyka go ✕ (albo odświeżenie strony),
//    nie znika sam, bez animacji; zamknięcie nie jest nigdzie zapamiętywane;
// 2. pola tej warstwy (legenda i zakładka SKĄD – to samo data-warstwa) – odznaczone, zablokowane i z dopiskiem
//    „brak danych”, widocznym także w trybie spokojnym (bez „więcej ▸”). Układ legendy bez zmian.
// Okienko PSE i Karta Polski mają własne komunikaty – tu ich nie ma.
import { t, LOCALE } from './jezyk.js';

// Warstwa → nazwa w komunikacie: nazwy z legendy; cztery rodzaje elektrowni jednym słowem; obrys Polski osobno.
// Kolejność w zdaniu = kolejność w legendzie.
const NAZWY = [
  ['moce', 'leg.moce'],
  ['linie', 'leg.linie'],
  ['morskie', 'leg.morskie'],
  ['ladowe', 'leg.ladowe'],
  ['pv', 'leg.pv'],
  ['wegiel', 'mapa.brak_elektrownie'],
  ['gaz', 'mapa.brak_elektrownie'],
  ['woda', 'mapa.brak_elektrownie'],
  ['pompowa', 'mapa.brak_elektrownie'],
  ['kontur', 'mapa.brak_kontur'],
];

const malaLitera = (s) => s.charAt(0).toLocaleLowerCase(LOCALE) + s.slice(1);

export function utworzBrakDanych() {
  const pole = document.getElementById('mapa-brak');
  const tekst = document.getElementById('mapa-brak-tekst');
  document.getElementById('mapa-brak-zamknij').addEventListener('click', () => {
    pole.hidden = true;
  });
  const brakujace = new Set();

  function wylaczPola(warstwa) {
    for (const p of document.querySelectorAll(`input[type="checkbox"][data-warstwa="${warstwa}"]`)) {
      p.checked = false;
      p.disabled = true;
      const wiersz = p.closest('li');
      if (!wiersz || wiersz.classList.contains('warstwa--brak')) continue;
      wiersz.classList.add('warstwa--brak');
      const dopisek = document.createElement('span');
      dopisek.className = 'warstwa__brak';
      dopisek.textContent = t('wspolne.brak_danych');
      wiersz.querySelector('strong')?.after(' ', dopisek);
    }
  }

  // zglos('linie') albo zglos('wegiel', 'gaz', …) – warstwy jak w data-warstwa legendy; 'kontur' – obrys Polski.
  function zglos(...warstwy) {
    for (const w of warstwy) {
      brakujace.add(w);
      if (w !== 'kontur') wylaczPola(w);
    }
    const klucze = [...new Set(NAZWY.filter(([w]) => brakujace.has(w)).map(([, k]) => k))];
    pole.hidden = false;
    tekst.textContent = t('mapa.brak', klucze.map((k) => malaLitera(t(k))).join(', '));
  }

  return { zglos };
}
