// Testy logiki okienek GEM (D3, src/okienko-gem.js) na prawdziwym wyciągu public/data/zrodla-gem.geojson.
// Uruchomienie: node --test scripts/testy-okienko-gem.mjs. Stan danych: GEM, wydanie z września 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zbierzElektrownie } from '../src/liczniki.js';
import { zakresLat, wlascicieleBezPowtorzen, posortujFazy, wlascicieleFarmy } from '../src/okienko-gem.js';

const geo = JSON.parse(readFileSync(new URL('../public/data/zrodla-gem.geojson', import.meta.url), 'utf-8'));
const elektrownie = zbierzElektrownie(geo).features.map((f) => f.properties);
const elektrownia = (nazwa) => {
  const e = elektrownie.find((p) => p.nazwa === nazwa);
  assert.ok(e, `brak elektrowni „${nazwa}” w danych`);
  return { ...e, lata: JSON.parse(e.lata), wlasciciele: wlascicieleBezPowtorzen(JSON.parse(e.wlasciciele)) };
};
// Fazy farmy lądowej tak jak w okienku: działające i w budowie, jedna lokalizacja, rosnąco.
const fazyFarmy = (nazwa) => {
  const fazy = geo.features.map((f) => f.properties)
    .filter((p) => p.nazwa === nazwa && p.typ === 'wind' && p.technologia === 'Onshore' && ['operating', 'construction'].includes(p.status));
  assert.ok(fazy.length, `brak farmy „${nazwa}” w danych`);
  return posortujFazy(fazy);
};
const opisFazy = (faza) => (faza ? `faza ${faza}: ` : '');

test('zakres lat: jeden rok, zakres, brak', () => {
  assert.equal(zakresLat(['1942']), '1942');
  assert.equal(zakresLat(['1988', '1983', '2011', '1983']), '1983–2011');
  assert.equal(zakresLat([]), null);
  assert.equal(zakresLat(['', null]), null);
});

test('fazy rosnąco: bez fazy, 1, 2, 2a, 10, potem fazy z nazwą', () => {
  const wynik = posortujFazy(['10', '2', '(Łódź)', null, '2a', '1'].map((faza) => ({ faza }))).map((f) => f.faza);
  assert.deepEqual(wynik, [null, '1', '2', '2a', '10', '(Łódź)']);
});

test('Bełchatów: 12 bloków, lata 1983–2011, jeden właściciel dla wszystkich bloków, link GEM.wiki', () => {
  const e = elektrownia('Belchatow power station');
  assert.equal(e.bloki, 12);
  assert.equal(zakresLat(e.lata), '1983–2011');
  assert.deepEqual(e.wlasciciele, [{ wlasciciel: 'PGE Górnictwo i Energetyka Konwencjonalna SA [100%]', ile: 12, niepelny: false }]);
  assert.equal(e.gem_wiki, 'https://www.gem.wiki/Belchatow_power_station');
});

test('Bielsko-Biała: dwóch właścicieli, po 1 bloku', () => {
  const e = elektrownia('Bielsko-Biala power station');
  assert.deepEqual(e.wlasciciele.map((w) => [w.wlasciciel, w.ile]), [
    ['TAURON Cieplo SP zoo [100%]', 1],
    ['TAURON Wytwarzanie SA [100%]', 1],
  ]);
});

test('Rożnów: właściciel bez udziału w GEM – bez dopisku o pozostałych; Niedzica: brak właściciela', () => {
  assert.deepEqual(elektrownia('Rożnów hydroelectric plant').wlasciciele, [{ wlasciciel: 'Tauron Ekoenergia SP zoo', ile: 1, niepelny: false }]);
  assert.deepEqual(elektrownia('Niedzica hydroelectric plant').wlasciciele, [{ wlasciciel: null, ile: 1, niepelny: false }]);
});

test('Golice i Orla: „pozostali właściciele – brak danych” (znacznik z wyciągu); Piecki: bez dopisku', () => {
  assert.deepEqual(wlascicieleFarmy(fazyFarmy('Golice wind farm'), opisFazy).map((w) => w.niepelny), [true]);
  const orla = wlascicieleFarmy(fazyFarmy('Orla wind farm'), opisFazy);
  assert.equal(orla.length, 1, 'Orla: obie fazy mają tego samego właściciela – pokazany raz');
  assert.equal(orla[0].niepelny, true);
  assert.deepEqual(wlascicieleFarmy(fazyFarmy('Piecki wind farm'), opisFazy), [
    { wlasciciel: 'HSE Regenerativ GmbH [50%]; RWE AG [50%]', ile: 1, niepelny: false },
  ]);
});

test('Karścino i Korytnica: fazy z różnymi właścicielami – właściciel przy każdej fazie, rosnąco', () => {
  for (const nazwa of ['Karścino wind farm', 'Korytnica wind farm']) {
    const w = wlascicieleFarmy(fazyFarmy(nazwa), opisFazy);
    assert.deepEqual(w.map((x) => x.etykieta), ['faza 1: ', 'faza 2: '], nazwa);
  }
});
