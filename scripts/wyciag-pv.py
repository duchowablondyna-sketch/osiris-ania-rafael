#!/usr/bin/env python3
"""Jednorazowy wyciąg farm fotowoltaicznych z Global Integrated Power Tracker (Global Energy Monitor) dla Polski.

Etap F1, decyzje Ani 2.01.2027. Uruchomienie (surowy plik GEM zostaje POZA repo – podajemy tylko jego ścieżkę):
    python3 scripts/wyciag-pv.py "/ścieżka/Global Integrated Power September 2026 V2.xlsx"

Co robi:
- czyta arkusz „Power facilities” funkcjami ze scripts/wyciag-gem.py (bez dodatkowych pakietów),
- zostawia tylko Polskę, typ „utility-scale solar”, status „operating”,
- pomija wiersze z oznaczeniem TransitionZero („TZ:”) – według arkusza About są na licencji CC BY-NC 4.0,
- zapisuje do public/data/farmy-pv.geojson tylko farmy od 10 MW (jeden punkt = jeden wpis GEM),
- liczbę i moc WSZYSTKICH działających farm (GEM: od 1 MW) zapisuje w polu „wszystkie_dzialajace” – dla licznika,
- właściciela nie zapisuje (decyzja Ani 2.01.2027).
"""
import json
import runpy
import sys
from pathlib import Path

sys.dont_write_bytecode = True
GEM = runpy.run_path(str(Path(__file__).with_name('wyciag-gem.py')), run_name='wyciag_gem')

WYNIK = 'public/data/farmy-pv.geojson'
PROG_MW = 10
# Kolumna w pliku GEM → nazwa pola w naszym wyciągu
POLA = {
    'Plant / Project name': 'nazwa',
    'Capacity (MW)': 'moc_mw',
    'Capacity rating (solar only)': 'rodzaj_mocy',
    'Start year': 'rok_uruchomienia',
    'Location accuracy': 'dokladnosc_lokalizacji',
    'GEM location ID': 'gem_location_id',
    'GEM unit/phase ID': 'gem_unit_id',
    'GEM.Wiki URL': 'gem_wiki',
}
RODZAJE_MOCY = {'MWp/dc', 'MWac', 'unknown'}


def main():
    if len(sys.argv) != 2:
        sys.exit('Podaj ścieżkę do pliku GEM: python3 scripts/wyciag-pv.py "/ścieżka/plik.xlsx"')
    wiersze = GEM['wiersze_arkusza'](sys.argv[1], GEM['ARKUSZ'])
    idx = {nazwa: i for i, nazwa in next(wiersze).items()}
    liczba = GEM['liczba']

    pominiete_tz = ile = 0
    suma = 0.0
    lokalizacje = set()
    cechy = []
    for w in wiersze:
        if w.get(idx['Country/area']) != 'Poland' or w.get(idx['Type']) != 'utility-scale solar':
            continue
        if GEM['TZ'].search(w.get(idx['Other IDs (unit/phase)']) or ''):
            pominiete_tz += 1
            continue
        if w.get(idx['Status']) != 'operating':
            continue
        wl = {nowa: w.get(idx[stara]) for stara, nowa in POLA.items()}
        wl['moc_mw'] = liczba(wl['moc_mw'])
        lat, lon = liczba(w.get(idx['Latitude'])), liczba(w.get(idx['Longitude']))
        # Nic nie zgadujemy: brak mocy, współrzędnych albo nowy rodzaj mocy zatrzymuje wyciąg.
        if wl['moc_mw'] is None or lat is None or lon is None or wl['rodzaj_mocy'] not in RODZAJE_MOCY:
            sys.exit(f'STOP – niepełny albo nieznany wpis: {wl}. Plik NIE został zapisany.')
        # Jeden wpis = jedna farma. Gdyby nowe wydanie miało kilka faz w jednej lokalizacji, trzeba je zsumować.
        if wl['gem_location_id'] in lokalizacje:
            sys.exit(f'STOP – kilka faz w lokalizacji {wl["gem_location_id"]}. Plik NIE został zapisany.')
        lokalizacje.add(wl['gem_location_id'])
        ile += 1
        suma += wl['moc_mw']
        if wl['moc_mw'] < PROG_MW:
            continue
        cechy.append({
            'type': 'Feature',
            'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]},
            'properties': wl,
        })

    geojson = {
        'type': 'FeatureCollection',
        'atrybucja': 'Global Energy Monitor, Global Integrated Power Tracker, September 2026 release',
        'licencja': 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); zmodyfikowane: wyciąg',
        'przetworzenie': 'tylko Polska, fotowoltaika, status operating, od 10 MW; bez wierszy z oznaczeniem TransitionZero (TZ:, CC BY-NC 4.0); tylko wybrane pola, bez właściciela',
        'dane': '2026-02',
        'prog_mw': PROG_MW,
        'wszystkie_dzialajace': {'farmy': ile, 'moc_mw': round(suma, 1)},
        'features': cechy,
    }
    with open(WYNIK, 'w', encoding='utf-8') as f:
        json.dump(geojson, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Działające farmy PV (GEM, od 1 MW): {ile}, {suma:.1f} MW; pominięte TZ: {pominiete_tz}')
    print(f'Zapisane do {WYNIK}: {len(cechy)} farm od {PROG_MW} MW, {sum(c["properties"]["moc_mw"] for c in cechy):.1f} MW')


if __name__ == '__main__':
    main()
