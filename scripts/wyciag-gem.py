#!/usr/bin/env python3
"""Jednorazowy wyciąg z Global Integrated Power Tracker (Global Energy Monitor) dla Polski.

Uruchomienie (surowy plik GEM zostaje POZA repo – podajemy tylko jego ścieżkę):
    python3 scripts/wyciag-gem.py "/ścieżka/Global Integrated Power September 2026 V2.xlsx"

Co robi:
- czyta arkusz „Power facilities” bez dodatkowych pakietów (xlsx to archiwum ZIP z plikami XML),
- zostawia tylko Polskę,
- pomija fotowoltaikę (typ „utility-scale solar”),
- pomija wiersze z oznaczeniem TransitionZero („TZ:” w kolumnie „Other IDs (unit/phase)”) dowolnego typu –
  według arkusza About są na licencji CC BY-NC 4.0, a reszta GEM na CC BY 4.0,
- zapisuje tylko potrzebne pola do public/data/zrodla-gem.geojson (jeden punkt = jedna faza/blok),
- właściciel (kolumna „Owner(s)”, D2 – decyzje Ani 10.12.2026): dosłownie jak w GEM, z udziałami w nawiasach;
  „unknown” i spółka cywilna („s.c.”/„SC”) – puste pole (jak osoba prywatna); gdy pominięto tylko część
  właścicieli – dodatkowe pole wlasciciel_niepelny: true (D3); nazwa bez formy spółki spoza listy
  sprawdzonych zatrzymuje wyciąg – najpierw ręczne sprawdzenie, czy to nie osoba prywatna.
"""
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

WYNIK = 'public/data/zrodla-gem.geojson'
ARKUSZ = 'Power facilities'
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'

# Kolumna w pliku GEM → nazwa pola w naszym wyciągu
POLA = {
    'Type': 'typ',
    'Technology': 'technologia',
    'Fuel (combustion only)': 'paliwo',
    'Plant / Project name': 'nazwa',
    'Unit / Phase name': 'faza',
    'Capacity (MW)': 'moc_mw',
    'Status': 'status',
    'Start year': 'rok_uruchomienia',
    'Location accuracy': 'dokladnosc_lokalizacji',
    'GEM location ID': 'gem_location_id',
    'GEM unit/phase ID': 'gem_unit_id',
    'GEM.Wiki URL': 'gem_wiki',
    'Owner(s)': 'wlasciciel',
}
TZ = re.compile(r'\bTZ:')

# Właściciel – prywatność (D2). Część z formą spółki albo słowem typowym dla firmy/instytucji przechodzi bez zmian.
FORMA_FIRMY = re.compile(
    r'\b(S\.?A\.?|sp\.?\s*z\s*o\.?\s*o\.?|sp\.?\s*k\.?|S\.?K\.?A\.?|sp\.?\s*j\.?|GmbH|AG|SE|Ltd|LLC|Inc|A/S|AS|AB|B\.?V\.?|N\.?V\.?|'
    r'S\.?r\.?l\.?|Oy|Kft|plc|LP|Spółka|spółka|Group|Grupa|Holding|Fund|Partners|Energ\w*|Power|Wind|Wiatr\w*|Elektr\w*|Ciepł\w*|'
    r'Fundusz|Gmina|Miasto|Skarb|PGE|Tauron|Enea|Energa|Orlen|PKN|ZE|Zakład\w*|Przedsiębiorstwo|Kopalnia|Huta|Spółdzielnia|'
    r'Agencja|Investments?|Capital|Renewables?|Development|Projekt\w*|Solar|Hydro|KGHM|Synthos|Azoty|Polska|Poland|Polish)\b',
    re.IGNORECASE,
)
# Nazwy bez formy spółki sprawdzone ręcznie 10.12.2026 (wydanie GEM z września 2026): firmy, fundusze, konsorcja – nie osoby.
SPRAWDZONE_BEZ_FORMY = {
    'CVC DIF', 'Enerco', 'Enern', 'Equinor ASA', 'ERG SpA', 'Fortum Oyj', 'IKEA', 'Mirova', 'Novenergia',
    'OW Ocean Winds', 'Stora Enso Oyj', 'Taalerii SolarWind II', 'Windflower', 'ZAK-PKE Consortium',
}
BRAK_WLASCICIELA = {'unknown', '--', ''}
SPOLKA_CYWILNA = re.compile(r'\bs\.?\s?c\.?$', re.IGNORECASE)
UDZIAL = re.compile(r'\s*\[[^\]]*\]\s*$')


def wlasciciel(tekst, licznik, nieznane):
    """Pole „Owner(s)” → (napis dosłownie albo None, czy część pominięta). Pomija „unknown” i spółki cywilne;
    nieznane nazwy bez formy – do listy. Drugi element True tylko, gdy coś pominięto, a ktoś został."""
    if tekst is None:
        return None, False
    czesci = [c.strip() for c in str(tekst).split(';')]
    zostaja = []
    for c in czesci:
        nazwa = UDZIAL.sub('', c).strip()
        if nazwa.lower() in BRAK_WLASCICIELA:
            licznik['unknown'] += 1
            continue
        if SPOLKA_CYWILNA.search(nazwa):
            licznik['spolka_cywilna'] += 1
            continue
        if not FORMA_FIRMY.search(nazwa) and nazwa not in SPRAWDZONE_BEZ_FORMY:
            nieznane.add(nazwa)
        zostaja.append(c)
    if not zostaja:
        return None, False
    if len(zostaja) == len(czesci):
        return str(tekst), False
    return '; '.join(zostaja), True


def numer_kolumny(ref):
    n = 0
    for znak in re.match(r'[A-Z]+', ref).group():
        n = n * 26 + ord(znak) - 64
    return n - 1


def wiersze_arkusza(sciezka, nazwa_arkusza):
    z = zipfile.ZipFile(sciezka)
    wb = ET.fromstring(z.read('xl/workbook.xml'))
    rels = ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
    cele = {r.get('Id'): r.get('Target') for r in rels}
    cel = next(cele[s.get(R + 'id')] for s in wb.find(M + 'sheets') if s.get('name') == nazwa_arkusza)
    wspolne = []
    for _, e in ET.iterparse(z.open('xl/sharedStrings.xml')):
        if e.tag == M + 'si':
            wspolne.append(''.join(t.text or '' for t in e.iter(M + 't')))
            e.clear()
    for _, e in ET.iterparse(z.open('xl/' + cel.lstrip('/').removeprefix('xl/'))):
        if e.tag != M + 'row':
            continue
        w = {}
        for c in e.findall(M + 'c'):
            v = c.find(M + 'v')
            if c.get('t') == 's' and v is not None:
                w[numer_kolumny(c.get('r'))] = wspolne[int(v.text)]
            elif c.get('t') == 'inlineStr':
                w[numer_kolumny(c.get('r'))] = ''.join(t.text or '' for t in c.iter(M + 't'))
            elif v is not None:
                w[numer_kolumny(c.get('r'))] = v.text
        e.clear()
        yield w


def liczba(tekst):
    try:
        return float(tekst)
    except (TypeError, ValueError):
        return None


def main():
    if len(sys.argv) != 2:
        sys.exit('Podaj ścieżkę do pliku GEM: python3 scripts/wyciag-gem.py "/ścieżka/plik.xlsx"')
    wiersze = wiersze_arkusza(sys.argv[1], ARKUSZ)
    pierwszy = next(wiersze)
    naglowek = [pierwszy.get(i) for i in range(max(pierwszy) + 1)]
    idx = {k: naglowek.index(k) for k in [*POLA, 'Country/area', 'Latitude', 'Longitude', 'Other IDs (unit/phase)']}

    polska = pominiete_pv = pominiete_tz = tz_poza_pv = bez_wspolrzednych = 0
    cechy = []
    licznik_wl = {'unknown': 0, 'spolka_cywilna': 0}
    nieznane = set()
    for w in wiersze:
        if w.get(idx['Country/area']) != 'Poland':
            continue
        polska += 1
        jest_tz = bool(TZ.search(w.get(idx['Other IDs (unit/phase)']) or ''))
        jest_pv = w.get(idx['Type']) == 'utility-scale solar'
        if jest_tz:
            pominiete_tz += 1
            if not jest_pv:
                tz_poza_pv += 1
        if jest_pv:
            pominiete_pv += 1
        if jest_tz or jest_pv:
            continue
        lat, lon = liczba(w.get(idx['Latitude'])), liczba(w.get(idx['Longitude']))
        if lat is None or lon is None:
            bez_wspolrzednych += 1
            continue
        wl = {nowa: w.get(idx[stara]) for stara, nowa in POLA.items()}
        wl['moc_mw'] = liczba(wl['moc_mw'])
        wl['wlasciciel'], niepelny = wlasciciel(wl['wlasciciel'], licznik_wl, nieznane)
        if niepelny:
            # D3 (decyzja Ani 10.12.2026): okienko pokaże „pozostali właściciele – brak danych”. Pole tylko przy True.
            wl['wlasciciel_niepelny'] = True
        if wl['faza'] in ('--', ''):
            wl['faza'] = None
        cechy.append({
            'type': 'Feature',
            'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]},
            'properties': wl,
        })

    if nieznane:
        sys.exit(
            'STOP – właściciele bez formy spółki, jeszcze niesprawdzeni (czy to nie osoba prywatna?):\n  '
            + '\n  '.join(sorted(nieznane))
            + '\nPo sprawdzeniu: firma → dopisz do SPRAWDZONE_BEZ_FORMY; osoba → reguła pustego pola. Plik NIE został zapisany.'
        )
    geojson = {
        'type': 'FeatureCollection',
        'atrybucja': 'Global Energy Monitor, Global Integrated Power Tracker, September 2026 release',
        'licencja': 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); zmodyfikowane: wyciąg',
        'przetworzenie': 'tylko Polska; bez fotowoltaiki; bez wierszy z oznaczeniem TransitionZero (TZ:, CC BY-NC 4.0); tylko wybrane pola',
        'features': cechy,
    }
    with open(WYNIK, 'w', encoding='utf-8') as f:
        json.dump(geojson, f, ensure_ascii=False, separators=(',', ':'))

    lad = [c['properties'] for c in cechy if c['properties']['typ'] == 'wind' and c['properties']['technologia'] == 'Onshore']
    dzialajace = [p for p in lad if p['status'] == 'operating']
    print(f'Wiersze dla Polski: {polska}')
    print(f'Pominięte: fotowoltaika {pominiete_pv}, z oznaczeniem TZ {pominiete_tz} (w tym poza fotowoltaiką: {tz_poza_pv}), bez współrzędnych {bez_wspolrzednych}')
    print(f'Zapisane do {WYNIK}: {len(cechy)} punktów')
    z_wl = sum(1 for c in cechy if c['properties']['wlasciciel'])
    niepelne = sum(1 for c in cechy if c['properties'].get('wlasciciel_niepelny'))
    print(f'Właściciel: {z_wl} z {len(cechy)} punktów; pominięte części: unknown {licznik_wl["unknown"]}, spółka cywilna {licznik_wl["spolka_cywilna"]}; niepełny: {niepelne}')
    print(f'Wiatr lądowy: {len(lad)} wierszy, działające {len(dzialajace)}, suma mocy działających {sum(p["moc_mw"] or 0 for p in dzialajace):.1f} MW')


if __name__ == '__main__':
    main()
