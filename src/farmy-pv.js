// Farmy fotowoltaiczne (etap F1, decyzje Ani 2.01.2027): tylko działające, od 10 MW, z Global Energy Monitor
// (public/data/farmy-pv.geojson ze scripts/wyciag-pv.py). Miejsce z GEM, bez obrysów z OpenStreetMap; bez właściciela.
// Farmy o identycznych współrzędnych = jeden znaczek i lista farm w okienku (GEM tak je podaje – nie przesuwamy ich).
// Część bez DOM (łączenie, licznik) – testy w Node: scripts/testy-pv.mjs.
import { t, tn, LOCALE } from './jezyk.js';
import { formatMocy } from './liczniki.js';
import { budujOkienkoGem, budujOkienkoGrupyGem } from './okienko-gem.js';

// Jeden obiekt = jedno miejsce; farmy w miejscu alfabetycznie. Lista jako JSON – MapLibre i tak zamienia tablice na napisy.
export function polaczFarmyPv(geo) {
  const miejsca = new Map();
  for (const f of geo.features) {
    const klucz = f.geometry.coordinates.join(',');
    if (!miejsca.has(klucz)) miejsca.set(klucz, { geometry: f.geometry, farmy: [] });
    miejsca.get(klucz).farmy.push(f.properties);
  }
  return {
    type: 'FeatureCollection',
    features: [...miejsca.values()].map(({ geometry, farmy }) => ({
      type: 'Feature',
      geometry,
      properties: { ile: farmy.length, farmy: JSON.stringify(farmy.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))) },
    })),
  };
}

// Liczby do licznika i do „?”. Druga suma (wszystkie działające farmy w GEM, od 1 MW) – z nagłówka pliku.
export function podsumujPv(geo) {
  const p = geo.features.map((f) => f.properties);
  const rodzaj = (r) => p.filter((x) => x.rodzaj_mocy === r).length;
  return {
    farmy: p.length,
    mocMw: p.reduce((suma, x) => suma + x.moc_mw, 0),
    wszystkieMw: geo.wszystkie_dzialajace.moc_mw,
    mwp: rodzaj('MWp/dc'),
    mwac: rodzaj('MWac'),
    nieznane: rodzaj('unknown'),
  };
}

// Twarda spacja przed jednostką – „8,9 GW” nie łamie się między wierszami (telefon).
const mocBezLamania = (mw, locale) => formatMocy(mw, locale).replace(' ', '\u00a0');
export const licznikPv = (s, locale = LOCALE) => [tn('liczba.farma', s.farmy), mocBezLamania(s.mocMw, locale), mocBezLamania(s.wszystkieMw, locale)];

const mocFarmy = (f) => t(`pv.moc.${f.rodzaj_mocy}`, f.moc_mw.toLocaleString(LOCALE));

// Okienko: jedna farma – jak inne okienka GEM (bez właściciela); kilka – lista z mocą i linkiem przy każdej.
export function trescOkienkaPv(wlasciwosci, zrodlo) {
  const farmy = JSON.parse(wlasciwosci.farmy);
  const [f] = farmy;
  if (farmy.length === 1) {
    const co = [t('pv.rodzaj'), mocFarmy(f), t('elektrownia.moc_zainstalowana')];
    if (f.rok_uruchomienia) co.push(t('gem.uruchomienie', f.rok_uruchomienia));
    return budujOkienkoGem({ nazwa: f.nazwa, co, wlasciciele: null, dokladnosc: f.dokladnosc_lokalizacji, wiki: f.gem_wiki, zrodlo });
  }
  return budujOkienkoGrupyGem({
    tytul: tn('liczba.farma_pv', farmy.length),
    podtytul: t('pv.te_same_wspolrzedne'),
    co: [t('elektrownia.moc_zainstalowana')],
    farmy: farmy.map((x) => ({
      nazwa: x.nazwa,
      opis: [mocFarmy(x), x.rok_uruchomienia && t('gem.uruchomienie', x.rok_uruchomienia)].filter(Boolean).join(', '),
      wiki: x.gem_wiki,
    })),
    // „dokładna” tylko wtedy, gdy GEM podaje tak przy każdej farmie z listy.
    dokladnosc: farmy.every((x) => x.dokladnosc_lokalizacji === 'exact') ? 'exact' : 'approximate',
    zrodlo,
  });
}

// „?” przy liczniku: to samo wyjaśnienie, które stoi w „Co oznaczają znaczki” (jedno źródło tekstu).
function trescPytajnika(zrodlo) {
  const wyjasnienie = document.getElementById('pv-niepewnosc')?.textContent.trim();
  if (!wyjasnienie) return null;
  const el = document.createElement('div');
  el.className = 'okienko-pytajnik';
  const tytul = document.createElement('strong');
  tytul.textContent = t('karta.pytajnik_tytul');
  const tekst = document.createElement('p');
  tekst.textContent = wyjasnienie;
  el.append(tytul, tekst, zrodlo);
  return el;
}

// Warstwa, licznik, okienko i „?”. Wołana w src/main.js po elektrowniach, a przed farmami wiatrowymi (te są na wierzchu).
// zrodlo: funkcja zwracająca nową linijkę „ŹRÓDŁO GEM · dane: luty 2026”.
export function dodajFarmyPv(map, { okienka, znaczekSdf, ustawLicznik, brakDanych, zrodlo, kolor, kolorObwodki, bokZnaczka }) {
  map.addImage('znaczek-trojkat', znaczekSdf('trojkat'), { sdf: true });
  map.addSource('farmy-pv', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'farmy-pv',
    type: 'symbol',
    source: 'farmy-pv',
    layout: {
      'icon-image': 'znaczek-trojkat',
      // Stała wielkość (jak farmy wiatrowe), nie według mocy: 5 px przy całej kuli, 10 px przy Polsce, 20 px z bliska.
      'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 5 / bokZnaczka, 5, 10 / bokZnaczka, 9, 20 / bokZnaczka],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
    paint: { 'icon-color': kolor, 'icon-halo-color': kolorObwodki, 'icon-halo-width': 1 },
  });

  const pytajnik = document.getElementById('pv-pytajnik');
  fetch(`${import.meta.env.BASE_URL}data/farmy-pv.geojson`)
    .then((odp) => (odp.ok ? odp.json() : null))
    .then((geo) => {
      if (!geo?.features) throw new Error('brak pliku');
      const s = podsumujPv(geo);
      map.getSource('farmy-pv').setData(polaczFarmyPv(geo));
      ustawLicznik('pv', t('licznik.pv', ...licznikPv(s)));
      document.getElementById('pv-niepewnosc').textContent = t('pv.niepewnosc', s.farmy, s.mwp, s.mwac, s.nieznane);
      pytajnik.hidden = false;
    })
    .catch(() => {
      ustawLicznik('pv', t('wspolne.brak_danych'), true);
      brakDanych.zglos('pv');
    });

  okienka.podlacz(pytajnik, () => trescPytajnika(zrodlo()));
  okienka.dodaj({
    id: 'farmy-pv',
    warstwy: ['farmy-pv'],
    tresc: (obiekty) => ({ el: trescOkienkaPv(obiekty[0].properties, zrodlo()), lngLat: obiekty[0].geometry.coordinates }),
  });
}
