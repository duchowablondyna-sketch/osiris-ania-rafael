// Testy farm fotowoltaicznych (etap F1, decyzje Ani 2.01.2027): wyciąg public/data/farmy-pv.geojson ze
// scripts/wyciag-pv.py i część bez DOM z src/farmy-pv.js. Uruchomienie: node --test scripts/testy-pv.mjs
// Liczby kontrolne: GEM, wydanie z września 2026 (dane o słońcu: luty 2026) – zmieniać dopiero po przeczytaniu nowego pliku.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ustawJezyk, t } from '../src/jezyk.js';
import { polaczFarmyPv, podsumujPv, licznikPv } from '../src/farmy-pv.js';
import pl from '../src/teksty/pl.js';
import en from '../src/teksty/en.js';

const czytaj = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url), 'utf-8'));
const geo = czytaj('farmy-pv.geojson');
const farmy = geo.features.map((f) => f.properties);
const POLA = ['nazwa', 'moc_mw', 'rodzaj_mocy', 'rok_uruchomienia', 'dokladnosc_lokalizacji', 'gem_location_id', 'gem_unit_id', 'gem_wiki'];
const suma = (lista) => Math.round(lista.reduce((s, x) => s + x.moc_mw, 0) * 10) / 10;

test('wyciąg PV: 98 farm, 2 690,5 MW, każda od 10 MW; wszystkie działające w GEM: 4742, 8 896,6 MW', () => {
  assert.equal(farmy.length, 98);
  assert.equal(suma(farmy), 2690.5);
  assert.equal(geo.prog_mw, 10);
  for (const f of farmy) assert.ok(f.moc_mw >= 10, `${f.nazwa}: ${f.moc_mw} MW`);
  assert.deepEqual(geo.wszystkie_dzialajace, { farmy: 4742, moc_mw: 8896.6 });
});

test('wyciąg PV: tylko wybrane pola (bez właściciela), bez „TZ:”, bez powtórzonych wpisów, CC BY 4.0', () => {
  for (const f of farmy) assert.deepEqual(Object.keys(f), POLA, f.nazwa);
  assert.ok(!JSON.stringify(geo.features).includes('TZ:'));
  assert.equal(new Set(farmy.map((f) => f.gem_unit_id)).size, 98);
  assert.match(geo.licencja, /^CC BY 4\.0 /);
  assert.equal(geo.atrybucja, czytaj('zrodla-gem.geojson').atrybucja, 'to samo wydanie GEM co reszta mapy');
  for (const f of farmy) assert.match(f.gem_wiki, /^https:\/\/www\.gem\.wiki\//, f.nazwa);
});

// Punkt w wielokącie (promień w prawo) – kontur Polski z Natural Earth; bez pakietów.
function wPolsce([x, y]) {
  const g = (czytaj('polska-kontur.geojson').features?.[0] ?? czytaj('polska-kontur.geojson')).geometry;
  const wielokaty = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return wielokaty.some(([obrys]) => {
    let w = false;
    for (let i = 0, j = obrys.length - 1; i < obrys.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [obrys[i], obrys[j]];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) w = !w;
    }
    return w;
  });
}
test('wyciąg PV: wszystkie współrzędne leżą w Polsce', () => {
  for (const f of geo.features) assert.ok(wPolsce(f.geometry.coordinates), `${f.properties.nazwa}: ${f.geometry.coordinates}`);
});

test('te same współrzędne = jeden znaczek: 82 znaczki, 10 grup, razem 26 farm; nic nie ginie', () => {
  const miejsca = polaczFarmyPv(geo).features.map((f) => f.properties);
  const grupy = miejsca.filter((m) => m.ile > 1);
  assert.deepEqual([miejsca.length, grupy.length, grupy.reduce((s, m) => s + m.ile, 0)], [82, 10, 26]);
  assert.equal(suma(miejsca.flatMap((m) => JSON.parse(m.farmy))), 2690.5);
  const kotun = grupy.find((m) => m.farmy.includes('Kotuń Pilski solar project I'));
  assert.deepEqual(JSON.parse(kotun.farmy).map((f) => f.nazwa), ['I', 'II', 'III', 'IV', 'V'].map((n) => `Kotuń Pilski solar project ${n}`));
});

test('rodzaj mocy: 16 MWp, 2 MWac, 80 bez podanego rodzaju; każdy ma tekst PL i EN', () => {
  const s = podsumujPv(geo);
  assert.deepEqual([s.mwp, s.mwac, s.nieznane], [16, 2, 80]);
  for (const r of new Set(farmy.map((f) => f.rodzaj_mocy))) for (const slownik of [pl, en]) assert.ok(`pv.moc.${r}` in slownik, r);
});

test('licznik PL i EN: obie liczby, „od 1 MW” przy sumie wszystkich farm', () => {
  const s = podsumujPv(geo);
  try {
    ustawJezyk('pl');
    assert.equal(t('licznik.pv', ...licznikPv(s, 'pl-PL')), '98 farm od 10\u00a0MW · 2,7\u00a0GW (wszystkie działające farmy PV od 1\u00a0MW w GEM: 8,9\u00a0GW)');
    ustawJezyk('en');
    assert.equal(t('licznik.pv', ...licznikPv(s, 'en-GB')), '98 farms of 10\u00a0MW and above · 2.7\u00a0GW (all operating solar farms of 1\u00a0MW and above in GEM: 8.9\u00a0GW)');
  } finally {
    ustawJezyk('pl');
  }
});

test('teksty PV (PL i EN): przed MW i GW zawsze twarda spacja', () => {
  for (const slownik of [pl, en]) {
    for (const [k, w] of Object.entries(slownik)) {
      if (!/^(pv\.|stopka\.pv|leg\.pv|licznik\.pv)/.test(k)) continue;
      const tekst = typeof w === 'function' ? w(...Array(w.length).fill('1')) : w;
      assert.doesNotMatch(tekst, /\d [MG]W/, k);
    }
  }
});

test('stopka: liczba przybliżonych lokalizacji zgodna z danymi (78 z 98)', () => {
  const przyblizone = farmy.filter((f) => f.dokladnosc_lokalizacji === 'approximate').length;
  assert.equal(przyblizone, 78);
  assert.ok(pl['stopka.pv_znaczki'].includes(`${przyblizone} z ${farmy.length}`));
  assert.ok(en['stopka.pv_znaczki'].includes(`${przyblizone} of the ${farmy.length}`));
});
