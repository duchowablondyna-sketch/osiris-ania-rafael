// Słownik EN – te same klucze co src/teksty/pl.js (test: node --test scripts/testy-jezyki.mjs).
// Angielski brytyjski (en-GB) – tak jak format dat i liczb (23 Nov 2026, 8.3 GW).
//
// Słowniczek zaakceptowany przez Anię 23.11.2026 – trzymać się go w e2 i e3:
//   Serce danych o polskim prądzie      → The heart of Poland's power data
//   wolna moc dla odbiorców             → available connection capacity for large consumers
//   moc przyłączeniowa                  → connection capacity
//   OSD                                 → DSO (distribution system operator)
//   KSE                                 → Polish power system (KSE)
//   RCE                                 → RCE (market price of electricity, set by PSE for every 15 min)
//   ślad CO2                            → life-cycle carbon footprint (od Etapu C2, 25.11.2026; wcześniej carbon intensity); w Metodologii i wyjaśnieniach dokładnie:
//                                         life-cycle carbon intensity (g CO₂eq/kWh), SOURCE estimate based on IPCC
//   szacunek SOURCE                     → SOURCE estimate
//   moc zainstalowana                   → installed capacity
//   produkcja                           → generation
//   OZE                                 → renewables
//   węgiel kamienny / brunatny          → hard coal / lignite
//   gaz i inne                          → gas and other
//   wymiana z zagranicą                 → scheduled cross-border exchange (import / export) – PLANOWA, nie zmierzona
//   linie najwyższych napięć 220/400 kV → extra-high-voltage lines (220/400 kV)
//   stacja                              → substation
//   rozdzielnia                         → switchyard (część stacji, np. „rozdzielnia 110 kV tej stacji”; decyzja Ani 23.11.2026)
//   lądowa / morska farma wiatrowa      → onshore / offshore wind farm
//   ograniczenia wiatru przez PSE       → wind curtailment by PSE
//   odtwarzanie doby                    → replay the day
//   Prąd nocą (Dzień / Noc)             → Power at night (Day / Night)
//   stan na … · PSE opublikowało …      → as of … · published by PSE at …
//   plakietka starych danych            → Data older than 6 h
//   poziom weryfikacji                  → verification level
//   źródło · pobrano                    → source · retrieved
//   zł/MWh                              → PLN/MWh
//   CZAS WARSZAWA                       → WARSAW TIME
//   Wkrótce                             → Coming soon
//   SKĄD / GDZIE / ILE I JAK CZYSTO / CO SIĘ ZMIENI → WHERE FROM / WHERE TO CONNECT / HOW MUCH & HOW CLEAN / WHAT'S NEXT
//   Karta Polski                        → Poland at a glance
//   sprawdzono przez Robota OSIRIS      → od 26.11.2026 na stronie „sprawdzono automatycznie” → „checked automatically”
//                                         (robot na GitHubie nadal „Robot OSIRIS”; nazwa na stronie: SOURCE – decyzja Ani 26.11.2026)
//   kafelek śladu CO2                   → Life-cycle carbon intensity: approx. N g CO₂eq/kWh · SOURCE estimate
//   kupuje / sprzedaje (wymiana)        → importing / exporting
//   decyzja zasadnicza                  → decision-in-principle (Etap A1, decyzja Ani 18.12.2026)
// Nazwy instytucji bez tłumaczenia (PSE, KOBiZE, GEM, OSM, EMODnet, NASA GIBS); krótkie wyjaśnienie po angielsku
// przy pierwszym użyciu, np. „PSE (Poland's transmission system operator)”.
// Cytaty z PSE: nasze tłumaczenie, pod nim mniejszym drukiem oryginał po polsku (tłumaczenia: src/teksty/cytaty-pse.js).

import { FORMATY_TERMINOW, JEDNOSTKI } from '../kalendarz-format.js';

export default {
  // ── <head> ──
  'meta.tytul': 'SOURCE – Energy in Poland',
  'meta.opis':
    'See in one place where Poland gets its electricity and what it costs. Power plants, wind farms, extra-high-voltage lines, wind generation and the energy price – from official, public sources.',
  'meta.og_tytul': 'SOURCE – Energy in Poland',
  'meta.og_opis':
    'Where Poland gets its electricity and what it costs – power plants, wind farms, the extra-high-voltage grid, wind and the energy price. From official, public sources, with a date next to every number.',
  'meta.og_obraz_alt':
    'SOURCE: the title “Energy in Poland” and a line about the data sources next to a night-time globe with Poland marked',
  'meta.og_locale': 'en_GB',
  // Obrazek do udostępniania (zrzut strony tytułowej w tym języku – sposób w ZRODLA.md).
  'meta.og_obraz': 'https://energysourcemap.com/og-obraz-source-en.png',

  // ── Wspólne ──
  'wspolne.jezyki_etykieta': 'Language',
  'wspolne.brak_danych': 'no data',
  'mapa.brak': (lista) => `Part of the map failed to load: ${lista}. Reload the page.`,
  'mapa.brak_zamknij': 'Close message',
  'mapa.brak_elektrownie': 'Power plants',
  'mapa.brak_kontur': 'Outline of Poland',
  'wspolne.wiecej_ponizej': '↓ more below',

  // ── Strona tytułowa ──
  'tytulowa.globus_opis': 'Rotating globe with a night-time image of the Earth (NASA), Poland marked with a gold dot',
  'tytulowa.zrodla_i_licencje': 'SOURCES AND LICENCES',
  'tytulowa.opis_przycisk': 'ABOUT',
  'tytulowa.opis':
    'See in one place where Poland gets its electricity and what it costs. Power plants, onshore and Baltic offshore wind farms, extra-high-voltage lines, wind generation and the energy price hour by hour. Everything from official, public sources, with a date next to every number. For boards and investors who ask: where and how can we get more power?',
  'tytulowa.czas_warszawa': 'WARSAW TIME',
  // Duży napis (wersja 3, decyzja Ani 23.11.2026) – zwykła pisownia; wielkie litery robi CSS.
  // <br class="tytul__lamanie"> – łamanie tylko na telefonie („ELECTRICITY” / „IN POLAND”, decyzja Ani 23.11.2026);
  // na komputerze CSS go ukrywa, spacja przed nim zostaje.
  'tytulowa.nazwa': 'Energy <br class="tytul__lamanie" />in Poland',
  'tytulowa.haslo': "THE HEART OF POLAND'S POWER DATA.",
  'tytulowa.otworz_mape': 'OPEN MAP →',
  'tytulowa.wegiel_nazwa': 'COAL POWER PLANTS',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Elektrownie działające: węgiel, gaz i olej, woda”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'tytulowa.wegiel_zrodlo': 'GEM · data: July 2026 · operating',
  'tytulowa.ladowe_nazwa': 'ONSHORE WIND FARMS',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Global Energy Monitor: lądowe farmy wiatrowe”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'tytulowa.ladowe_zrodlo': 'GEM · data: February 2026 · 10 MW and above, operating',
  'tytulowa.baltyk_nazwa': 'BALTIC OFFSHORE PROJECTS',
  'tytulowa.baltyk_zrodlo': 'EMODnet · likely duplicates excluded',
  'tytulowa.pse_tekst': 'PSE DATA · USUALLY REFRESHED EVERY 4 H',
  'tytulowa.pse_pobranie_czeka': 'last retrieved: …',
  'tytulowa.pse_pobranie': (kiedy) => `last retrieved: ${kiedy}`,
  'tytulowa.brak_danych_pse': 'no PSE data',
  'tytulowa.tlo_nasa': 'Background: NASA Black Marble 2016 (GIBS)',

  // ══ Mapa (/en/map/) – e2 ══
  // ── Wspólne ──
  'wspolne.wczytywanie': 'loading…',
  'wspolne.zrodlo': 'Source',
  'wspolne.brak_danych_pse': 'no PSE data',
  'wspolne.po_polsku': '(in Polish)',
  'zrodlo.pobrano': (data) => `retrieved: ${data}`,
  'zrodlo.dane': (data) => `data: ${data}`,
  'zrodlo.stan': (data) => `as of ${data}`,
  'jednostka.zl_mwh': 'PLN/MWh',
  'cytat.oryginal': (tekst) => `PSE original, in Polish: „${tekst}”`,
  'cytat.bez_tlumaczenia': 'PSE wording, not yet translated',

  // ── <head>, mapa, przyciski ──
  'mapa.meta.tytul': 'Map · SOURCE – Energy in Poland',
  'mapa.meta.opis':
    "Map of Poland's power sources: power plants, onshore and Baltic offshore wind farms, extra-high-voltage lines, available connection capacity for large consumers on the PSE grid, wind generation and the energy price – from official, public sources.",
  'mapa.meta.og_opis': 'Where Poland gets its electricity and what it costs – from official, public sources, with a date next to every number.',
  'mapa.aria_mapa': 'Map of Poland',
  'mapa.przybliz': 'Zoom in',
  'mapa.oddal': 'Zoom out',
  'mapa.atrybucja': 'Show or hide source credits',
  'mapa.tlo_aria': 'Map background',
  'mapa.dzien': 'Day',
  'mapa.noc': 'Night',
  'mapa.noc_opis':
    'Night lights (2016 image) approximate activity and lighting – mainly street and building lights – not a measurement of electricity use.',
  'mapa.powrot_aria': 'SOURCE – home page',

  // ── Okienko PSE ──
  'mapa.wiatr_etykieta': 'Wind generation (latest available quarter-hour):',
  'mapa.wiatr_stan': (doba, okres) => `as of: ${doba}, ${okres}`,
  'mapa.pse_tytul': 'Wind, solar and electricity price',
  'mapa.pse_skrot_wiatr': (mw) => `Wind ${mw}`,
  'mapa.pse_skrot_slonce': (pv) => `Solar ${pv}`,
  'mapa.pse_skrot_stan': (kiedy) => `as of ${kiedy} · PSE`,
  'mapa.slonce_etykieta': 'Solar generation (same quarter-hour):',
  'mapa.slonce_noc': 'Solar panels don’t work between sunset and sunrise – 0 MW is the time of day, not a breakdown.',
  'mapa.slonce_brak': 'no data',
  'mapa.slonce_dachy': 'PSE says the data cover sources both in and outside the balancing market. It does not say whether or how it counts rooftop panels.',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Moc paneli fotowoltaicznych prosumentów (ARE i URE)”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'mapa.slonce_prosumenci':
    'Installed capacity of prosumer photovoltaic panels: 13,735 MW – end of September 2026 (<a href="https://www.are.waw.pl/badania-statystyczne/energetyka-w-liczbach" target="_blank" rel="noopener">ARE</a>, preliminary data). Official annual report: 13,089 MW – end of 2025 (<a href="https://www.ure.gov.pl/download/3/20600/RaportPrezesaUREart6auOZE.pdf" target="_blank" rel="noopener">URE, report of 25 Mar 2026</a>).',
  'mapa.pse_skrot_brak': 'Wind: no PSE data',
  'mapa.ograniczenie_etykieta': 'Latest wind curtailment in the PSE report:',
  'mapa.ograniczenie': (doba, mwh, kwadranse) =>
    `Latest wind curtailment in the PSE report: ${doba} – approx.\u00a0${mwh}\u00a0MWh${kwadranse ? ` (${kwadranse})` : ''}`,
  'mapa.ograniczenie_kwadranse': { one: 'quarter-hour', other: 'quarter-hours' },
  'mapa.ograniczenie_brak': 'Latest wind curtailment in the PSE report: no PSE data',
  'mapa.rce_etykieta': 'Electricity price (RCE):',
  'mapa.cena_biezaca': 'Electricity price (RCE) today:',
  'mapa.cena_brak_dzis': 'Electricity price (RCE): no data for today',
  'mapa.cena_brak_pse': 'Electricity price (RCE): no PSE data',
  'mapa.cena_kwadrans': (cena, okres) => `Electricity price (RCE): ${cena} PLN/MWh, ${okres}`,
  'mapa.rce_wniosek': (tanioOkres, tanioCena, drogoOkres, drogoCena) =>
    `Today's cheapest quarter-hour: ${tanioOkres} (${tanioCena}\u00a0PLN/MWh), most expensive: ${drogoOkres} (${drogoCena}\u00a0PLN/MWh).`,
  'mapa.rce_wniosek_razy': (x) => `The most expensive quarter-hour of the day costs ${x} times as much as the cheapest.`,
  'mapa.rce_remis': (okres, inne) => `${okres} and ${inne}`,
  'mapa.rce_inne': { one: 'other', other: 'others' },
  // Pierwsze PSE na mapie – krótkie wyjaśnienie, kim jest PSE.
  'mapa.pse_pobrano': (kiedy) => `PSE (Poland's transmission system operator) · retrieved: ${kiedy}`,
  'mapa.pse_braki': (lista) => ` · no data: ${lista}`,
  'mapa.brak_wiatr': 'wind',
  'mapa.brak_cena': 'price',
  'wykres.wiatr_opis': (doba) => `Wind generation ${doba}, every 15 minutes, in MW`,
  'wykres.wiatr_slonce_opis': (doba) => `Wind and solar generation ${doba}, every 15 minutes, in MW`,
  'wykres.linia_wiatr': 'wind',
  'wykres.linia_slonce': 'solar',
  'wykres.cena_opis': (doba) => `RCE electricity price ${doba}, every 15 minutes, in PLN/MWh`,
  'wykres.biezaca_doba': 'today',
  'wykres.w_dobie': (doba) => `on ${doba}`,
  'wykres.maks': (x) => `max ${x}`,
  'wykres.maks_linie': (lista) => `max: ${lista}`,
  'wykres.min': (x) => `min ${x}`,
  'wykres.teraz': 'now',
  'odtw.start': '▶ Replay the day',
  'odtw.wroc': 'Back to now',
  'odtw.pauza': '❚❚ Pause',
  'odtw.wznow': '▶ Resume',
  'odtw.data': (doba) => `Day replay: ${doba}`,
  'odtw.wiatr_etykieta': 'Wind generation:',
  'odtw.slonce_etykieta': 'Solar generation:',
  'odtw.kwadrans': (okres) => `quarter-hour ${okres}`,
  'odtw.ogl_start': (doba) => `Replaying ${doba}, 1 second is 1 hour.`,
  'odtw.ogl_pauza': (godzina) => `Paused at ${godzina}.`,
  'odtw.ogl_wznow': 'Replay resumed.',
  'odtw.ogl_teraz': 'Showing current data.',
  'odtw.ogl_koniec': 'End of the day replay. Showing current data.',
  'odtw.brak': 'Day replay: no complete data',

  // ── Legenda ──
  'leg.tytul': 'What the markers mean',
  'leg.zrodla': 'Sources: GEM · OpenStreetMap · EMODnet · PSE',
  'leg.wiecej': 'more',
  'leg.mniej': 'less',
  'leg.moce': 'Available connection capacity for large consumers (PSE)',
  'leg.moce_opis': '– extra-high-voltage grid (220/400 kV), for the largest consumers; hexagon: planned substation with available capacity;',
  'leg.moce_kolo': 'circle: approximate location;',
  'leg.moce_pusty': (data) =>
    `empty hexagon: according to the PSE list${data ? ` of ${data}` : ''}, applications for this substation's 220/400 kV switchyards were not being processed`,
  'leg.moce_110':
    "note “110 kV – not processed”: the PSE list includes only this substation's 110 kV switchyard; it says nothing about its 220/400 kV switchyards",
  'leg.linie': 'Extra-high-voltage lines',
  'leg.linie_opis': '– 220 and 400 kV (thicker line: 400 kV); click a line on the map to see details',
  'leg.morskie': 'Offshore wind farms',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Porównanie z listą MKiŚ”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'leg.morskie_opis': '– empty circle: not in the MKiŚ list (Polish Ministry of Climate and Environment, as of January 2024) – details on click',
  'leg.morskie_duplikaty': (ile) => `· ${ile} – visible when zoomed in`,
  'leg.ladowe': 'Onshore wind farms of 10 MW and above',
  'leg.ladowe_opis': '– filled dot: operating; ring with a dot: under construction',
  'leg.pv': 'Solar farms of 10\u00a0MW and above',
  'leg.pv_opis': '– operating only; farms with the same coordinates in GEM share one marker.',
  'leg.wegiel': 'Coal power plants',
  'leg.gaz': 'Gas and oil power plants',
  'leg.woda': 'Hydropower plants',
  'leg.pompowa': 'Pumped-storage power plants',
  'leg.kwadrat': '– square: plant that burns fuel',
  'leg.pompowa_opis': '– energy storage: they pump water uphill when power is plentiful and give it back when it runs short',
  'leg.elektrownie_uwaga': 'Power plants: operating and large ones only (thresholds in “Sources and licences”)',
  'leg.rozmiar': 'Marker size = installed capacity, not current generation',
  'leg.skala_1000': '1,000 MW',
  'leg.skala_5000': '5,000 MW',
  'leg.wzorce': 'Size examples: 100 MW – small square, 1,000 MW – medium, 5,000 MW – large.',
  'liczba.elektrownia': { one: 'power plant', other: 'power plants' },
  'liczba.farma_dziala': { one: 'farm operating', other: 'farms operating' },
  'liczba.farma': { one: 'farm', other: 'farms' },
  'liczba.farma_pv': { one: 'solar farm', other: 'solar farms' },
  'liczba.duplikat': { one: 'possible duplicate', other: 'possible duplicates' },
  'liczba.planowana': { one: 'planned', other: 'planned' },
  'liczba.odcinek': { one: 'segment', other: 'segments' },
  'liczba.blok': { one: 'unit', other: 'units' },
  'liczba.stacja': { one: 'substation', other: 'substations' },
  'liczba.stacja_ma': { one: 'substation has', other: 'substations have' },
  'liczba.stacja_planowana': { one: 'planned substation', other: 'planned substations' },
  'liczba.grupa': { one: 'group', other: 'groups' },
  'liczba.grupa_w': { one: 'group', other: 'groups' },
  'licznik.ladowe': (farmy, moc, wBudowie) => `${farmy} · ${moc} · ${wBudowie} under construction`,
  'licznik.pv': (farmy, moc, wszystkie) => `${farmy} of 10\u00a0MW and above · ${moc} (all operating solar farms of 1\u00a0MW and above in GEM: ${wszystkie})`,
  'licznik.linie': (odcinki, data) => `${odcinki} · OSM ${data}`,
  'licznik.morskie': (ile, czesci) => `${ile} · ${czesci}`,
  'licznik.w_rozruchu': (n) => `${n} commissioning`,
  'licznik.w_budowie': (n) => `${n} under construction`,

  // ── Okienka elektrowni, farm i linii ──
  'elektrownia.wegiel': 'coal power plant',
  'elektrownia.gaz': 'gas or oil power plant',
  'elektrownia.woda': 'hydropower plant',
  'elektrownia.pompowa': 'pumped-storage power plant (energy storage)',
  'elektrownia.pompowa_opis': 'pumps water uphill when power is plentiful and gives it back when it runs short – it is storage, not a source of energy',
  'elektrownia.rodzaj_wegla': (lista) => `type: ${lista}`,
  'elektrownia.paliwo': (lista) => `fuel: ${lista}`,
  'elektrownia.typ': (lista) => `type: ${lista}`,
  'elektrownia.moc': (moc, bloki) => `capacity: ${moc} MW (${bloki} in the data)`,
  'elektrownia.moc_zainstalowana': 'installed capacity – not current generation',
  'lokalizacja.dokladna': 'location: exact',
  'lokalizacja.przyblizona': 'location: approximate (e.g. nearest town)',
  'gem.paliwo.coal: bituminous': 'hard coal',
  'gem.paliwo.coal: lignite': 'lignite',
  'gem.paliwo.coal: unknown': 'coal (type unknown)',
  'gem.paliwo.fossil gas: natural gas': 'natural gas',
  'gem.paliwo.industrial by-product: coke oven gas': 'coke oven gas',
  'gem.paliwo.fossil liquids: heavy fuel oil': 'heavy fuel oil',
  'gem.paliwo.fossil liquids: fuel oil': 'fuel oil',
  'gem.technologia.run-of-river': 'run-of-river',
  'gem.technologia.conventional storage': 'reservoir',
  'gem.technologia.pumped storage': 'pumped storage',
  'farmy.faza': (faza) => `phase ${faza}: `,
  'farmy.lad.operating': 'operating',
  'farmy.lad.construction': 'under construction – not producing yet, or only partly',
  'farmy.moc_brak': 'capacity: no data',
  'farmy.uruchomienie': (rok) => `, commissioned: ${rok}`,
  // GEM pop-ups (D3): owner verbatim from GEM, names not translated.
  'gem.nazwa_wg': 'name as in GEM',
  'gem.nazwy_wg': 'names as in GEM',
  'pv.rodzaj': 'solar farm (operating)',
  'pv.moc.MWp/dc': (moc) => `capacity: ${moc}\u00a0MWp (panel capacity)`,
  'pv.moc.MWac': (moc) => `capacity: ${moc}\u00a0MWac (capacity delivered to the grid)`,
  'pv.moc.unknown': (moc) => `capacity: ${moc}\u00a0MW (GEM does not say whether MWp or MWac)`,
  'pv.te_same_wspolrzedne': 'the same coordinates in GEM',
  'pv.pytajnik_aria': 'Why is the total capacity of solar farms approximate?',
  'pv.niepewnosc': (farmy, mwp, mwac, nieznane) =>
    `The total is approximate because it mixes different measures: panel capacity (MWp) and capacity delivered to the grid (MWac). Of the ${farmy} farms of 10\u00a0MW and above, GEM gives MWp for ${mwp}, MWac for ${mwac}, and for ${nieznane} it does not state the type. Rooftop panels are not included.`,
  'gem.wlasciciel': (nazwa) => `owner: ${nazwa}`,
  'gem.wlasciciele': 'owners:',
  'gem.wlasciciel_brak': 'owner: not given in GEM',
  'gem.wlasciciel_brak_krotko': 'not given in GEM',
  'gem.wlasciciel_ile': (ile) => `– ${ile}`,
  'gem.wlasciciel_niepelny': 'other owners – no data',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Global Energy Monitor: lądowe farmy wiatrowe”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'gem.wlasciciel_podpis': 'according to GEM (09/2026 edition)',
  'gem.uruchomienie': (lata) => `commissioned: ${lata}`,
  'gem.uruchomienie_bloki': (lata, bloki) => `commissioned: ${lata} (${bloki})`,
  'gem.sekcja.co': 'What it is',
  'gem.sekcja.czyje': 'Owner and since when',
  'farmy.morskie.Planned': 'planned',
  'farmy.morskie.Construction': 'under construction',
  'farmy.morskie.Production': 'operating',
  'farmy.status': (status) => `status: ${status}`,
  'farmy.moc': (moc) => `capacity: ${moc}`,
  'farmy.weryfikacja': (opis) => `verification: ${opis}`,
  'farmy.weryfikacja.na_liscie': 'on the MKiŚ list',
  'farmy.weryfikacja.brak_na_liscie': 'not on the MKiŚ list',
  'farmy.weryfikacja.duplikat': 'likely duplicate: ',
  'farmy.weryfikacja.opis_baltyk1': 'on the MKiŚ list, part of the MFW Bałtyk I project',
  'farmy.weryfikacja.opis_baltic_east': 'on the MKiŚ list as Orlen Neptun 46.E.1 (company Orlen Neptun VIII)',
  'farmy.zrodlo_mkis': 'MKiŚ',
  'farmy.pokaz.duplikat': 'possible duplicate: ',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Porównanie z listą MKiŚ”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'farmy.pokaz.brak': 'not in the MKiŚ list (as of January 2024) – to be checked',
  'farmy.rozruch': 'commissioning – some turbines generating',
  'farmy.aukcja_ure': (data) => `won the URE auction on ${data}`,
  'farmy.aukcja_ure_baltyk1': (data, moc) => `won the URE auction on ${data} (whole MFW Bałtyk I project: ${moc})`,
  'farmy.moc_baltic_east': (pozwolenie, aukcja) => `capacity: ${pozwolenie} (max. under the location permit) · in the URE auction: ${aukcja}`,
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Uzupełnienie statusu: Baltic Power”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'farmy.korekta.baltic_power':
    'status per Northland Power (Q3 2026 report, 12 Nov 2026): all 76 turbines installed, over 70% generating power, ' +
    'commissioning continues in Q4 2026. First power to the grid: 10 Jul 2026 (ORLEN, Northland Power). ' +
    'Per balticpower.pl (7 Oct 2026) no generation licence yet, before commercial operation. ' +
    'In EMODnet data (10 Jul 2026) and GEM (February 2026): under construction.',
  'linie.podpowiedz': 'click – line details',
  'linie.bez_nazwy': 'Line with no name in OpenStreetMap',
  'linie.napiecie': (kv) => `extra-high-voltage line: ${kv} kV`,
  'okienko.zamknij': 'Close',

  // ── D6.1: „4 questions” menu and panel (src/panele.js). Questions shown in CAPITALS on screen (CSS). ──
  'menu.aria': 'Questions',
  'menu.skad': 'Where does power come from?',
  'menu.cena': 'What does it cost?',
  'menu.siec': 'Where can I connect?',
  'menu.zmiany': "What's changing?",
  'panel.zamknij': 'Close panel',
  'panel.wiatr_slonce': 'Wind and solar now',
  // D6.2c: line in “Where can I connect?” – opens the large card with PSE, PGE and Energa capacity; dates from the data files.
  'panel.wolna_moc': 'Available connection capacity · PSE, PGE, Energa',
  'panel.wolna_moc_stan': 'as of:',
  'panel.wiemy': 'How we know ▸',
  // D6.2 – large reading card (src/karta-duza.js).
  'karta_duza.zamknij': 'Close',
  'karta_duza.mniej': 'Smaller text',
  'karta_duza.wiecej': 'Larger text',
  'karta_duza.skala': (p) => `text in the card: ${p}%`,
  'karta_duza.skala_aria': 'Text size in the card',
  'karta_duza.reset': 'Reset text size',
  'karta_duza.zrodla': 'Sources',
  'karta_duza.tytul.skad': 'Where does power come from? · How we know',
  'karta_duza.tytul.cena': 'What does it cost? · How we know',
  // D6.2b: cards opened from the “Wind and solar now” line and from “and N more deadlines ▸”.
  'karta_duza.tytul.wiatr': 'Where does power come from? · Wind and solar now',
  'karta_duza.tytul.zmiany': "What's changing? · Calendar",
  'karta_duza.tytul.siec': 'Where can I connect? · Available connection capacity',
  'karta_duza.tytul.zamow': 'Where to connect? · Order a site card',
  'karta_duza.zrodla_zamow': 'We prepare the site card from the same public sources as the map – the list and licences are in the “Sources and licences” footer.',
  'karta_duza.zrodla_kalendarz': 'The source of each deadline is given with the entry.',
  'karta_duza.metoda_rce': 'How average prices are calculated',

  // ── Poland at a glance: nagłówek, zakładki, WHERE FROM ──
  'karta.tytul': 'Poland at a glance',
  'karta.zakladka_skad': 'Where from',
  'karta.zakladka_gdzie': 'Where to connect',
  'karta.zakladka_ile': 'How much & how clean',
  'karta.zakladka_zmiany': "What's next",
  'karta.skad_wstep': 'Power sources on the map – choose what to show:',
  'karta.prog_bloki_30': 'on the map · units of 30 MW and above (GEM)',
  'karta.prog_bloki_20': 'on the map · units of 20 MW and above (GEM)',
  'karta.prog_30': 'on the map · 30 MW and above (GEM)',
  'karta.skad_uwaga': 'Marker size = installed capacity, not current generation. All markers are explained under “What the markers mean” above.',

  // ── WHERE TO CONNECT ──
  'moce.tytul': 'Available connection capacity for large consumers · PSE 220/400 kV',
  'moce.wazne':
    'Extra-high-voltage grid (220/400 kV) – for the largest consumers, such as factories and data centres.',
  'moce.osd_wstep':
    'Consumers connect either to the PSE grid or to the networks of distribution system operators (DSOs). SOURCE shows PGE and Energa data for now; the other operators – via the links:',
  'moce.osd_aria': 'Distribution system operators’ pages with available capacity information',
  'moce.osd.stoen': 'Stoen Operator (Warsaw)',
  'moce.osd.pge': 'PGE Dystrybucja (mainly east and centre)',
  'moce.osd.energa': 'Energa-Operator (mainly north)',
  'moce.osd.enea': 'Enea Operator (mainly west)',
  'moce.osd.tauron': 'TAURON Dystrybucja (mainly south)',
  'moce.lista1': 'Substations for new consumers',
  'moce.lista2': 'Substations built mainly for the grid and new generators – according to PSE they can also supply consumers',
  'moce.szacunek':
    'Using capacity at one substation may reduce it at neighbouring ones – so we do not add up their capacities.',
  'moce.zrodla_etykieta': 'Capacity for new generators:',
  'moce.stan_etykieta': 'as of:',
  'moce.zrodla_zero': 'PSE: 0 MW for new generators on the extra-high-voltage grid – across Poland (2026 and 2031)',
  'moce.zrodla': (a, b) => `PSE: ${a} (2026) and ${b} (2031) for new generators on the extra-high-voltage grid – across Poland`,
  'moce.zrodla_brak': 'Capacity for new generators: no data',
  'moce.zrodla_dotyczy': 'This applies to new power plants, not to electricity consumers.',
  'slownik.kv_termin': 'kV',
  'slownik.kv': 'voltage – the “pressure” in the grid: 400 and 220 kV are the motorways of electricity, 110 kV the main roads',
  'slownik.rozdzielnia_termin': 'switchyard',
  'slownik.rozdzielnia': 'the part of a substation working at one voltage level (e.g. 110 kV), from which power branches out along lines – like a motorway junction',
  'slownik.rozdzielnia_w_zdaniu': 'switchyard',
  'slownik.aria': (termin) => `What does “${termin}” mean? – explanation`,
  'slownik.objasnienie': 'SOURCE explanation',
  'slownik.mw_termin': 'MW, GW',
  'slownik.mw': 'megawatt – a measure of power, i.e. how much electricity flows at a given moment; 1 GW = 1,000 MW',
  'slownik.mwh_termin': 'MWh, kWh',
  'slownik.mwh': 'megawatt-hour – an amount of energy: 1 MW for one hour; 1 MWh = 1,000 kWh. Electricity bills use kWh',
  'slownik.saldo_termin': 'balance',
  'slownik.saldo_w_zdaniu': 'balances',
  'slownik.saldo': 'the difference between scheduled power flowing into Poland and flowing out; plus – Poland imports, minus – exports',
  'slownik.oze_termin': 'renewables',
  'slownik.oze_w_zdaniu': 'renewables',
  'slownik.oze': 'renewable energy sources – in SOURCE: wind, solar, hydro, biomass and biogas (excluding waste)',
  'slownik.kobize_termin': 'KOBiZE',
  'slownik.kobize': "Poland's National Centre for Emissions Balancing and Management (KOBiZE), part of the Institute of Environmental Protection – National Research Institute; publishes, among others, emission factors for electricity",
  'slownik.ipcc_termin': 'IPCC',
  'slownik.ipcc': 'Intergovernmental Panel on Climate Change (IPCC); its AR5 report (2014) gives typical life-cycle carbon footprints of power sources',
  'slownik.osd_termin': 'DSO',
  'slownik.osd_w_zdaniu': 'DSOs',
  'slownik.osd':
    'distribution system operator – a company that manages the lower-voltage electricity network (110 kV and below) in its region; this is where smaller businesses apply for a connection',
  'slownik.rce_termin': 'RCE',
  'slownik.rce': 'Market price of electricity for the imbalance settlement period – published by PSE.',
  'slownik.rce_zrodlo': 'source: PSE (pse.pl, OIRE section)',
  'slownik.rce_osiris': "This is a wholesale price, not the price on a company's invoice.",
  // Names of the PSE report and its columns – PSE's own English wording (raporty.pse.pl, EN version, read 25.11.2026).
  'slownik.ograniczenie_termin': 'wind curtailment',
  'slownik.ograniczenie_pse':
    'PSE report “Non-market redispatch of RES resources”. For wind generation units it gives two columns, in MW: “Balancing of Polish Power System” and “System constraints management”.',
  'slownik.ograniczenie_zrodlo': 'source: PSE (raporty.pse.pl → Polish Power System Operation → Polish Power System Operation Schedule)',
  'slownik.ograniczenie_osiris':
    'PSE does not say whether this is an order or the reduction actually made. SOURCE converted it to MWh from the power in MW that PSE gives for each quarter-hour (MW × ¼ hour).',
  'slownik.mw_mwh_termin': 'MW and MWh',
  'slownik.mw_mwh': 'MW is power at a given moment – like a car’s speed; MWh is the amount of energy over time – like the distance driven: 1 MW for one hour = 1 MWh.',
  'moce.szacunek_analogia': 'Like car parks on a single access road: the more cars enter one, the harder it is to reach the other.',
  'moce.wniosek_b': (dataMocy, mocIstniejacych, stacjePlanowane, zZastrzezeniami, dataWykazu, bez, rok) =>
    `For a large consumer: according to PSE (as of ${dataMocy}), existing substations have ${mocIstniejacych} – only the ${stacjePlanowane} have available capacity. ` +
    `For ${zZastrzezeniami} of them, the PSE list of ${dataWykazu} states that applications for some switchyards were not being processed; for ${bez}, it lists no such restriction. ` +
    `This is the operator's estimate for ${rok}, not a guarantee of connection.`,
  'moce.lok_okolica': (rejon, miejsce, km) =>
    `Approximate location – PSE gives only »${rejon}«; SOURCE chose the centre of the circle (${miejsce}, radius ${km} km).`,
  'moce.lok_osm': (nazwa) => `Location: planned substation in OpenStreetMap (“${nazwa}”) – uncertain match.`,
  'moce.lok_brak': "Not on the map – PSE gives no town, or it can't be identified without guessing.",
  'moce.w_tym_miejscu': (stacje) => `${stacje} at this location`,
  'moce.moc': (mw) => `available connection capacity for large consumers: ${mw} (year 2031)`,
  'moce.tabela2': 'substation built mainly for the grid and new generators – according to PSE it can also supply consumers',
  'moce.uwaga_pusty': (data, napiecia, ile) =>
    `Note: according to the PSE list of ${data}, applications for this substation's ${napiecia} switchyard${ile > 1 ? 's' : ''} were not being processed.`,
  'moce.uwaga_110': (data) =>
    `Note: according to the PSE list of ${data}, applications for this substation's 110 kV switchyard were not being processed; the list says nothing about its 220/400 kV switchyards.`,
  'moce.lista_pse': (tytul, rozdzielnie) => `PSE list: “${tytul}”; switchyards in the list: ${rozdzielnie}.`,
  'moce.daty_rozne': (wykaz, moce, sprawdzone) =>
    `The dates differ: the switchyard list is as of ${wykaz}, the capacities as of ${moce}. PSE has not published a newer list (checked ${sprawdzone}).`,
  'moce.wykaz_brak': "PSE switchyard list (substations where applications are not processed): no data – we don't know whether applications are being processed.",
  'moce.kazda_osobno': "Each substation has its own capacity – we don't add them up.",
  'moce.siec_nn': 'Extra-high-voltage grid (220/400 kV) – for the largest consumers.',
  'moce.szacunek_okienko': (data) =>
    `Operator's estimate (PSE), as of ${data}. Planned substation, capacity given for 2031. Using capacity at one substation may reduce capacity at neighbouring ones. This is not a guarantee of connection.`,
  'moce.zrodlo_wykaz': 'PSE – switchyard list',
  'moce.zrodlo_osm': 'OpenStreetMap (location)',
  'moce.podpis_przyblizona': 'approximate location',
  'moce.lok_krotko.okolica': 'approximate location',
  'moce.lok_krotko.stacja-osm': 'uncertain match (OSM)',
  'moce.lok_krotko.brak': 'not on the map',
  'moce.wstrzymane_pusty': (napiecia) => ` · ${napiecia} – not processed`,
  'moce.wstrzymane_110': ' · 110 kV – not processed',
  'moce.podsumowanie': (ile, pelne, napiecia, tylko110, dataWykazu, dataMocy) =>
    `${ile} capacity for consumers. According to the PSE list of ${dataWykazu}, at ${pelne} of them applications for the ${napiecia} switchyard were not being processed; ` +
    `for ${tylko110} more, the list covers only the 110 kV switchyard (capacities as of ${dataMocy}).`,
  'moce.podsumowanie_bez_wykazu': (ile) => `${ile} capacity for consumers. PSE switchyard list (where applications are not processed): no data.`,
  'moce.sprawdzono_robot': (data) => `checked automatically: ${data}`,
  'moce.sprawdzono': (data) => `checked: ${data} (date the data was accepted)`,
  'moce.stan': (data, sprawdzono) => `as of: ${data} · ${sprawdzono}`,
  'moce.licznik': (planowane, naMapie, stan, wykaz) => `${planowane} · ${naMapie} on the map · as of ${stan} · ${wykaz}`,
  'moce.licznik_wykaz': (pelne, napiecia, tylko110, data) =>
    `at ${pelne}, applications are not being processed (${napiecia}); at ${tylko110} – only 110 kV (list as of ${data})`,
  'moce.licznik_wykaz_brak': 'switchyard list: no data',
  'moce.brak': 'PSE available capacity: no data',

  // E1 – search above the substation list (WHERE TO CONNECT).
  'szukaj.etykieta': 'How many MW do you need?',
  'szukaj.podpowiedz': 'e.g. 300',
  'szukaj.opis':
    'We’ll show PSE substations and operators’ groups of substations with at least this much available connection capacity for 2031 – each one separately.',
  'szukaj.pasuje': (n, razem) => `Matching: ${n} of ${razem} substations`,
  'szukaj.wszystkie': 'Show all substations',
  'szukaj.blad_zero': 'Enter a number greater than 0 (in\u00a0MW).',
  'szukaj.blad_liczba': 'Enter just the number of megawatts, e.g. 300.',
  'szukaj.blad_kropka': 'Enter the number without a full stop, e.g. 1500.',
  'szukaj.blad_przecinek': 'Enter the number without a comma, e.g. 1500.',
  'szukaj.blad_jednostka': 'Enter the capacity in\u00a0MW (1\u00a0GW = 1000\u00a0MW).',
  'szukaj.brak': (mw, data, rok, max) =>
    `According to PSE (as of ${data}), no planned substation has at least ${mw} of available capacity for large consumers for ${rok}. ` +
    `The most at a single substation: ${max}. We don't add up several substations – using capacity at one may reduce capacity at neighbouring ones.`,
  'szukaj.brak_osd': 'Connections to 110\u00a0kV and lower-voltage networks are handled by distribution system operators (DSOs) –',
  'szukaj.brak_osd_link': 'see the list of operators',
  'szukaj.co_dalej': 'Next step: application templates for connection conditions to the PSE grid –',
  'szukaj.co_dalej_link': 'PSE “Documents” page (in Polish)',
  'szukaj.co_dalej_sciezka': 'Application and contract templates → Applications for connection conditions to the transmission grid',
  'szukaj.moc': (rok, data) => `for ${rok} · as of ${data}`,

  // F2.1 – PGE Dystrybucja 110 kV groups (see pl.js).
  // ── “Where to connect” tools (src/gdzie-narzedzia.js) ──
  'gdzie.nazwa_etykieta': 'Search substations by name',
  'gdzie.nazwa_podpowiedz': 'e.g. Kutno',
  'gdzie.nazwa_opis': 'We search PSE substations and the distribution operators’ groups of substations – part of a name is enough.',
  'gdzie.nazwa_wyczysc': 'Clear',
  'gdzie.naglowek_mw': (rok, mw) => `Matching (${rok}, at least ${mw}):`,
  'gdzie.naglowek_nazwa': (tekst) => `Substations with “${tekst}” in the name:`,
  'gdzie.naglowek_oba': (rok, mw, tekst) => `Matching (${rok}, at least ${mw}, “${tekst}” in the name):`,
  'gdzie.lista_aria': 'Result by operator',
  'gdzie.operator.pse': 'PSE',
  'gdzie.operator.pge': 'PGE Dystrybucja',
  'gdzie.operator.energa': 'Energa-Operator',
  'gdzie.stacja_slowo': 'substation',
  'gdzie.jednostka.stacja': 'substations',
  'gdzie.jednostka.grupa': 'groups',
  'gdzie.liczba': (operator, n, razem, jednostka) => `${operator} – ${n} of ${razem} ${jednostka}`,
  'gdzie.lista.grupa': (operator, n, nazwy) => (n === 1 ? `${operator} – group ${nazwy}` : `${operator} – groups: ${nazwy}`),
  'gdzie.lista.stacja': (operator, n, nazwy) => (n === 1 ? `${operator} – substation ${nazwy}` : `${operator} – substations: ${nazwy}`),
  'gdzie.brak': (operator) => `${operator} – none`,
  'gdzie.brak_danych': (operator) => `${operator} – no data`,
  'gdzie.do_listy': 'opens the list in a card',
  // D6.2c: line at the top of the “Available connection capacity” card – which filter is on (only active parts; none – nothing).
  'gdzie.filtr': (czesci) => `Filter: ${czesci}`,
  'gdzie.filtr_mw': (mw) => `at least ${mw}`,
  'gdzie.filtr_nazwa': (tekst) => `“${tekst}”`,
  'gdzie.dokladne': (nazwa, grup) => `A substation named “${nazwa}” is in ${grup} – these may be different places with the same name.`,
  'gdzie.nie_sumujemy': 'Capacity is not added up across operators or groups.',
  'gdzie.karta_opis': 'Site card – 2 pages of facts about your chosen location, with sources and dates.',
  'gdzie.karta_zamow': 'Order →',
  'gdzie.karta_temat': (co) => (co ? `Site card – ${co}` : 'Site card'),
  'gdzie.karta_tresc': (co) =>
    `Hello,\n\nI would like a site card${co ? ` (${co})` : ''}.\n\nLocation or region: \nCapacity needed (MW): \nFrom (year): \nName and company: \n`,
  'zamow.wstep': 'A site card is 2 pages of facts about your chosen location: free capacity at substations, lines, power sources nearby, prices – always with source and date. Tell us what you are looking for and we will reply by e-mail.',
  'zamow.imie': 'Name / company',
  'zamow.email': 'E-mail',
  'zamow.telefon': 'Phone',
  'zamow.opcjonalnie': '(optional)',
  'zamow.rodzaj': 'Type of investment',
  'zamow.rodzaj_wybierz': 'Choose…',
  'zamow.rodzaj_zaklad': 'plant, manufacturing',
  'zamow.rodzaj_centrum': 'data centre',
  'zamow.rodzaj_magazyn': 'energy storage',
  'zamow.rodzaj_zrodlo': 'power source',
  'zamow.rodzaj_inne': 'other',
  'zamow.mw': 'Capacity needed (MW)',
  'zamow.miejsce': 'Location or region',
  'zamow.rok': 'From (year)',
  'zamow.uwagi': 'Notes',
  'zamow.zgoda': 'I agree to the SOURCE team (Anna Kołodziejczyk, Rafael Knuth) processing my data to reply to this enquiry.',
  'zamow.dane': 'Data goes by e-mail to the SOURCE team only and is used solely to reply. The website does not store it. We will delete it on request.',
  'zamow.wyslij': 'Send enquiry',
  'zamow.wysylanie': 'Sending…',
  'zamow.ok': 'Thank you! Your enquiry has been sent – we will reply by e-mail.',
  'zamow.blad': 'Sending failed. Please try again or write to',
  // ── Energy cost calculator at RCE (E2, PR 2) – see pl.js. Disclaimers are a SOURCE explanation, not a PSE quote.
  'kalk.tytul': 'What would the energy cost at the RCE price?',
  'kalk.mw_etykieta': 'Average power draw (MW)',
  'kalk.mw_podpowiedz': 'e.g. 5',
  'kalk.mw_opis': 'How much power the company draws on average in the selected hours. This is not the connection capacity from “How many MW do you need?”.',
  'kalk.godziny': 'Hours',
  'kalk.cala_doba': '24 hours',
  'kalk.od_do': 'from – to',
  'kalk.od': 'from',
  'kalk.do': 'to',
  'kalk.godziny_opis': 'If “from” is later than “to”, it is a night shift across midnight, e.g. from 22 to 6.',
  'kalk.dni': 'Days',
  'kalk.dni_wszystkie': 'all days',
  'kalk.dni_robocze': 'Monday–Friday (public holidays counted as ordinary days)',
  'kalk.okres': 'Period',
  'kalk.okres_30': 'last 30 days',
  'kalk.okres_12m': 'last 12 full months',
  'kalk.wczytywanie': 'Loading RCE prices…',
  'kalk.blad_pliku': 'Could not load RCE prices – please try again later.',
  'kalk.blad_godziny': 'Choose different “from” and “to” hours.',
  'kalk.blad_brak_godzin': 'There are no hours with prices in the selected period and days.',
  'kalk.kwota': (liczba, rzad) => `approx. PLN ${liczba}${{ tys: ' thousand', mln: ' million', mld: ' billion' }[rzad] ?? ''}`,
  'kalk.koszt': 'Energy cost at RCE:',
  'kalk.zakres': (mwh, mw, godzin, od, doDoby) => `${mwh} MWh (${mw} MW × ${godzin} h) · days ${od} – ${doDoby}`,
  'kalk.brakujace': (lista, policzone, razem) =>
    `No PSE prices in the file for: ${lista} – these days are not counted (result for ${policzone} of ${razem} days).`,
  'kalk.srednia': (cena, kwh) => `Average price in the selected hours: ${cena} PLN/MWh (${kwh} PLN/kWh)`,
  'kalk.najtansze': 'Cheapest hours of the day (on average):',
  'kalk.najdrozsze': 'Most expensive hours of the day (on average):',
  'kalk.godzina': (od, doGodz, cena) => `${od}:00–${doGodz}:00 · ${cena} PLN/MWh`,
  'kalk.wybrana': 'in the selected hours',
  'kalk.godziny_dopisek': 'Out of all 24 hours of the day, in the selected period and days.',
  'kalk.ujemne': (n) => `Quarter-hours with a negative price in the selected hours: ${n} (they lower the cost).`,
  'kalk.objasnienie':
    'SOURCE explanation: this is the energy cost at the wholesale RCE price, not an invoice amount. It excludes network charges (distribution, transmission), the capacity fee, RES and CHP fees, excise duty, VAT and the supplier’s margin. Past prices are not a forecast. RCE prices can be negative – they then lower the result. We assume a constant draw in all selected hours.',
  // Source line: the PSE processing sentence stays in Polish (from the data file, verbatim), with our translation after it.
  'kalk.zrodlo_przed': (pobrano) =>
    `RCE prices: PSE S.A., report “Rynkowa cena energii elektrycznej” (market price of electricity, raporty.pse.pl), data retrieved ${pobrano}.`,
  'kalk.zrodlo_po': '(The information has been processed in whole or in part.) Hourly averages and calculations: SOURCE.',
  'osd.tytul': 'Available connection capacity for consumers · PGE Dystrybucja 110\u00a0kV',
  'osd.stan': (data) => `as of ${data}`,
  'osd.liczba_grup_aria': 'Number of groups – explanation',
  'osd.liczba_grup_wyjasnienie': (n, wTekscie) => `${n} groups according to PGE's tables (the document's text says ${wTekscie}).`,
  'osd.pge': 'PGE:',
  'osd.cytat': (tekst) => `“${tekst}”`,
  'osd.cytat_podpis': (strony) => `source: PGE Dystrybucja, information on total available connection capacity, p.\u00a0${strony}`,
  'osd.objasnienie_grupy': 'One MW figure applies to the whole group of substations – we do not split it between substations or add groups together.',
  'osd.lista_tytul': 'Groups of 110\u00a0kV substations – in the order of the PGE table',
  'osd.wiersz_grupa': (nazwa, stacji) => `${nazwa} group · ${stacji}`,
  'osd.wiersz_mw': (rokA, a, rokB, b) => `${rokA}: ${a} · ${rokB}: ${b}`,
  'osd.pokaz_stacje': 'substations in the group',
  'osd.gwiazdka': (cytat) => `* PGE: ${cytat}`,
  'osd.szacunek': (cytat) => `Estimates – PGE: ${cytat}`,
  'osd.przetworzone': (data) => `Table read from the PDF and processed by SOURCE; downloaded ${data}. SOURCE is not affiliated with PGE Dystrybucja S.A.`,
  'osd.zrodlo_nazwa': 'PGE Dystrybucja',
  'osd.pasuje': (n, razem, rok) => `Matching: ${n} of ${razem} PGE groups for ${rok} (capacity shared by the whole group)`,
  'osd.brak': (data, mw, rok, max) =>
    `According to PGE data (as of ${data}), no group had ${mw} in ${rok}. The most in a single group: ${max} in ${rok}.`,
  'osd.brak_danych': 'PGE data: no data',
  'cytat.oryginal_pge': (tekst) => `PGE original, in Polish: „${tekst}”`,
  // ── F2.2 Energa in “Where to connect” (src/osd-energa.js) ──
  'osd.energa.tytul': 'Available connection capacity for consumers · Energa-Operator 110\u00a0kV',
  'osd.energa.grupy_wstep': 'Energa – groups of coherent nodes, i.e.',
  'osd.energa.cytat_podpis': (strony) =>
    `source: Energa-Operator, information on total available connection capacity for consumers, p. ${strony}`,
  'osd.energa.lista_tytul': 'Groups of 110 kV substations – in the order of the Energa table',
  'osd.energa.wiersz_grupa': (nazwa, stacji) => `${nazwa} group · ${stacji} (network model for 2026)`,
  'osd.energa.pytajnik_aria': (nazwa) => `${nazwa} group – year 2035 and notes`,
  'osd.energa.grupa_tytul': (nazwa) => `${nazwa} group`,
  'osd.energa.rok_docelowy': (rok, mw) => `${rok} (target year according to Energa): ${mw}`,
  'osd.energa.rok_docelowy_brak': (rok) => `${rok} (target year according to Energa): no separate value – Energa:`,
  'osd.energa.rok_docelowy_opis': (cytat) => `Target year – Energa: ${cytat}`,
  'osd.energa.uwaga.gwiazdka_bez_objasnienia': (stacje) => `Energa marked ${[].concat(stacje).join(' and ')} with an asterisk without explanation.`,
  'osd.energa.uwaga.kutno_bez_przecinka': (stacje) => `“${[].concat(stacje)[0]}” – no comma in the document; these may be two substations.`,
  'osd.energa.przeniesienie': (rok, nr, nazwa) => `from ${rok} in group ${nr} (${nazwa})`,
  'osd.energa.nowe_stacje': 'new substations in later years:',
  'osd.energa.szacunek': (cytat) => `Estimates – Energa: ${cytat}`,
  'osd.energa.inwestycje': (rokA, rokB) => `Capacity growth in ${rokA}–${rokB} – Energa: `,
  'osd.energa.czerwone': (cytat) => `* Energa: ${cytat}`,
  'osd.energa.zrodlo_nazwa': 'Energa-Operator',
  'osd.energa.przetworzone': (data) =>
    `Tables read from the PDF and processed by SOURCE; downloaded ${data}. SOURCE is not affiliated with Energa-Operator S.A.`,
  'osd.energa.pasuje': (n, razem, rok) => `Matching: ${n} of ${razem} Energa groups for ${rok} (capacity shared by the whole group)`,
  'osd.energa.brak': (data, mw, rok, max) =>
    `According to Energa data (as of ${data}), no group had ${mw} in ${rok}. The most in a single group: ${max} in ${rok}.`,
  'osd.energa.brak_danych': 'Energa data: no data',
  'cytat.oryginal_energa': (tekst) => `Energa original, in Polish: „${tekst}”`,
  'plan.linia': (miesiac, od, doRoku) =>
    `Draft PSE grid development plan (${miesiac}, not yet agreed with\u00a0URE) – substation construction task: ${od}–\u2060${doRoku} (start – completion of the task)`,
  'plan.krotko': (od, doRoku) => `Draft PSE plan – substation construction task: ${od}–\u2060${doRoku}`,
  'plan.krotko_aria': (stacja) => `${stacja} – PSE caveats and draft grid development plan`,
  'plan.skrot.1': '· delivery depends on consumers (PSE)',
  'plan.skrot.2': '· timing depends on a power plant, consumer facility or energy storage being built (PSE)',
  'plan.skrot.4': '· delivery depends on Port Polska being built (PSE)',
  'plan.skrot.6': '· schedule depends on the number, capacity and construction of generating units (PSE)',
  'plan.okienko_tytul': 'Draft PSE grid development plan',
  'plan.niepewne.POM':
    'Uncertain match: in the plan – extension of the existing 110\u00a0kV Pomorzany substation with a 220\u00a0kV switchyard; in the PSE capacity list – a planned substation.',
  'plan.przypis.1': 'PSE: whether and when the task goes ahead depends on whether electricity consumers appear and grow in this area.',
  'plan.przypis.2': 'PSE: the timing depends on whether and when a power plant, a consumer’s facility or an energy storage facility is built.',
  'plan.przypis.4': 'PSE: whether and when the task goes ahead depends on the construction of Port Polska infrastructure.',
  'plan.przypis.6': 'PSE: the schedule depends on the number of generating units, their capacity and their construction schedule.',
  'plan.cytat': (tekst) => `PSE original, in Polish: „${tekst}”`,
  'plan.zrodlo': (strony) => `source: PSE, draft grid development plan 2027–2036, p.\u00a0${strony}`,
  'slownik.zakonczenie_pse': 'The date the task is completed “in technical as well as financial and formal terms”.',
  'slownik.zakonczenie_osiris': 'This is not the day the substation starts operating.',
  'slownik.zakonczenie_linie': 'The lines that will bring electricity to the substation are separate tasks in the plan – sometimes with a later date.',
  'slownik.ure': 'Energy Regulatory Office (URE) – its President agrees PSE’s grid development plan.',

  // ── HOW MUCH & HOW CLEAN ──
  'karta.miks_aria': 'Generation mix in Poland',
  'karta.moce_tytul': 'How much of what we have is running',
  'karta.moce_aria': 'Current generation against installed capacity',
  'karta.uwaga_dostepna': 'Installed capacity is not available capacity: some units are under maintenance or in reserve.',
  'karta.uwaga_pogoda': 'Wind and solar run when the wind blows and the sun shines – a short bar means weather or time of day, not a breakdown.',
  'karta.pytajnik_znak': '“?” –',
  'karta.niepewnosc':
    "In its report PSE gives a single capacity for wind (onshore and offshore), solar and other renewables – with no breakdown. The report also does not say whether or how this capacity includes rooftop panels. Hydro is not included here.",
  'karta.uwaga_bez_paska': 'No bar: hydro, oil, waste and “other” – the PSE report gives no capacity for them that can be compared with generation.',
  'karta.uwaga_mapa': 'The map shows only larger power plants, so the capacity total on the map (“Where does power come from?”) is smaller.',
  'karta.raport_kse': 'PSE, KSE Report 2025 (Polish power system), Table 1.1',
  'karta.cena_rce': 'RCE price',
  'karta.slad_co2': 'Life-cycle carbon footprint',
  'karta.wymiana': 'Cross-border exchange (scheduled)',
  'karta.przetworzenie': 'processing and carbon intensity: SOURCE',
  'karta.pytajnik_aria': 'Why the question mark? – explanation',
  'karta.pytajnik_tytul': 'Why the question mark?',
  'karta.skrot_nie_najnowsze': 'data not the latest',
  'karta.skrot_godzin_temu': (godzin) => `over ${godzin}\u00a0h ago`,
  'karta.plakietka_stare_krotko': (godzin, stan) => `Showing the state as of ${stan} (over ${godzin}\u00a0h ago).`,
  'karta.zrodlo_pobrano': (kiedy) => `PSE · retrieved: ${kiedy}`,
  'karta.zrodlo_brak': 'PSE · no data',
  'karta.brak_miksu': 'no PSE data on the mix',
  'karta.procent_aria': (procent, krotko) => `${procent} ${krotko} – details`,
  'karta.grupa.kamienny': 'hard coal',
  'karta.grupa.brunatny': 'lignite',
  'karta.grupa.gaz_i_inne': 'gas and other',
  'karta.grupa.oze': 'renewables',
  'karta.oze.wiatr_lad': 'onshore wind',
  'karta.oze.wiatr_morze': 'offshore wind',
  'karta.oze.slonce': 'solar',
  'karta.oze.woda': 'hydro',
  'karta.oze.biomasa': 'biomass and other renewables',
  'karta.moc.gaz': 'natural gas',
  'karta.moc.oze': 'wind, solar and other renewables',
  'karta.moc_brak': 'no data on installed capacity',
  'karta.moc_tekst': (produkcja, moc) => `${produkcja} of ${moc} GW`,
  'karta.moc_ponad': (stan) => `more than the capacity in the PSE report (as of ${stan}) – new power plants may have been added since`,
  'karta.moc_podpis': (stan, stanMocy) => `generation: as of ${stan} · capacity across Poland: PSE, as of ${stanMocy}`,
  'karta.moc_zrodlo': (stanMocy) => `PSE, KSE Report 2025 (Polish power system), Table 1.1 · as of ${stanMocy}`,
  'karta.wymiana_zero': 'approx. 0\u00a0GW',
  'karta.wymiana_zero_opis': 'almost no exchange',
  'karta.wymiana_kupuje': (gw) => `importing approx. ${gw}\u00a0GW`,
  'karta.wymiana_sprzedaje': (gw) => `exporting approx. ${gw}\u00a0GW`,
  'karta.wymiana_planowo': 'scheduled',
  'karta.plakietka_brak_powod': (powod) => `No data on the mix: ${powod}.`,
  'karta.plakietka_brak': 'No PSE data on the mix.',
  'karta.plakietka_nie_najnowsze': (powod, stan) => `Data is not the latest: ${powod}. Showing the state as of ${stan}.`,
  'karta.plakietka_stare': (godzin, stan) => `Data older than ${godzin} hours. Showing the state as of ${stan}.`,
  'karta.powod.sprawdzian': 'new data failed the cross-check',
  'karta.powod.pobranie': 'new PSE data could not be retrieved',
  'karta.bohater_oze': "of Poland's electricity came from renewables",
  'karta.bohater_wegiel': "of Poland's electricity came from coal",
  'karta.krotko_oze': 'from renewables',
  'karta.krotko_wegiel': 'from coal',
  'karta.stan': (stan) => `as of ${stan}`,
  'karta.skrot': (co, stan) => `${co} · PSE, as of ${stan}`,
  'karta.skrot_produkcja': (gw) => `generation ${gw} GW`,
  'karta.skrot_oze': (p) => `renewables ${p}`,
  'karta.skrot_wegiel': (p) => `coal ${p}`,
  'karta.skrot_rce': (cena) => `RCE ${cena} PLN/MWh`,
  'karta.skrot_moce': (stacje, rok) => `PSE available capacity: ${stacje} (for\u00a0${rok})`,
  'karta.skrot_stan': (stan) => `PSE, as of ${stan}`,
  'karta.kafel_udzial': 'of generation',
  'karta.kafel_rce': 'RCE price',
  'karta.kafel_moce': (rok) => `PSE available capacity (for ${rok})`,
  'karta.kafel_aria': (co, pytanie) => `${co} – opens: ${pytanie}`,
  'karta.wniosek_krotki': (okres, wiekszosc, k1) =>
    wiekszosc ? `In the quarter-hour ${okres}, most of the electricity generated in Poland came ${k1}.` : `In the quarter-hour ${okres}, the largest share of the electricity generated in Poland came ${k1}.`,
  'karta.wn_produkcja': (okres, gw) => `In the quarter-hour ${okres} Poland generated ${gw} GW`,
  // najwiecej – tylko dla PL (ten sam zestaw argumentów co w pl.js); EN bez zmian (odbiór C2).
  'karta.wn_udzialy': (wiekszosc, k1, p1, k2, p2, najwiecej) => (wiekszosc ? ` – mostly ${k1} (${p1}), ${p2} ${k2}.` : ` – ${p1} ${k1}, ${p2} ${k2}.`),
  'karta.wn_kupuje': (gw) => ` According to PSE's schedule, it was importing approx. ${gw} GW.`,
  'karta.wn_sprzedaje': (gw) => ` According to PSE's schedule, it was exporting approx. ${gw} GW.`,
  'karta.wn_co2': (g) => ` SOURCE estimate for this quarter-hour: approx. ${g} g CO₂eq per kWh, over the power plants' whole life cycle.`,
  'karta.zapotrzebowanie': (zap, prod, wymiana) => `Demand (PSE): ${zap} GW · generation in Poland: ${prod} GW · exchange: ${wymiana}`,
  'karta.wiatr_slonce_z': (x, y, p) => `Wind and solar provided ${x} GW of the ${y} GW generated (${p}).`,
  'karta.cena_kwh': (x) => `= ${x} PLN/kWh`,
  'karta.opublikowalo': (kiedy) => ` · published by PSE at ${kiedy}`,
  'karta.podpis': (okres, stan) => `in the quarter-hour ${okres} · of generation in Poland · ${stan}`,
  'karta.co2_wartosc': (g) => `approx. ${g} g CO₂eq/kWh`,
  'karta.co2_opis': 'SOURCE estimate',
  'karta.co2_dokladnie': (x) => `${x} g CO₂eq/kWh`,
  'karta.sprawdzian': (kwadranse, mw) => `${kwadranse} matching quarter-hours, largest difference ${mw} MW`,
  'okienko_polski.naglowek': (krotko) => `Poland · power ${krotko}`,
  'okienko_polski.tu': (wartosc) => `we are here: ${wartosc} – SOURCE estimate based on IPCC`,
  'okienko_polski.zdanie': 'of generation in Poland · PSE data every 15 min',
  'okienko_polski.razem': '= total',
  'okienko_polski.co2_tytul': 'Life-cycle carbon footprint',
  'okienko_polski.wiecej': 'More',
  'okienko_polski.wiecej_aria': 'More – “How we know” (methodology)',

  // ── Methodology ──
  'met.tytul': 'Methodology',
  'met.skad':
    "<strong>Data source:</strong> PSE, report “his-gen-pal-sire” – electricity generation in Poland by fuel, every 15 minutes. PSE usually publishes it 30–45 minutes late, and the site retrieves data every 4 hours.",
  'met.sprawdzian':
    "<strong>Cross-check:</strong> at every retrieval, wind and solar from this report must match (within 1 MW) a second PSE report (“his-wlk-cal”). If they don't, the previous data stays, with a badge. Last time:",
  'met.udzialy':
    '<strong>Shares:</strong> calculated from generation in Poland. We leave out pumped-storage plants – they store energy, they are not a source. Waste is not counted as renewable.',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „IPCC AR5” i „Założenia OSIRIS: ślad CO2 paliw bez wartości w IPCC”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'met.co2':
    '<strong>Life-cycle carbon intensity (g CO₂eq/kWh), SOURCE estimate based on IPCC:</strong> generation from each fuel × typical life-cycle emissions ' +
    'of a power plant, in CO₂ equivalent (CO₂eq) – IPCC medians, AR5 report, 2014. For fuels IPCC doesn\'t cover ' +
    '(lignite, oil, coal-derived gas, waste, “other”, “other renewables”), we made our own assumptions based on factors from KOBiZE ' +
    '(Polish National Centre for Emissions Management). In the quarter-hour we checked (20 Nov 2026, 12:00–12:15), the extreme variants ' +
    'of these assumptions – excluding lignite – changed the result by less than 3%. Electricity bought abroad is not included. Exactly now:',
  'met.kobize':
    "<strong>KOBiZE's 553 kg CO<sub>2</sub>/MWh (2024)</strong> is a different measure: combustion emissions only, averaged over the whole year. We do not compare it directly with our estimate.",
  'met.wymiana':
    '<strong>Scheduled cross-border exchange:</strong> scheduled exchange according to PSE (sum of two balances: swm_p + swm_np), not measured. “Importing” – power flows into Poland, “exporting” – out of Poland.',

  // ── Stopka „Źródła i licencje” (src/czesci/stopka.html) – e3 ──
  // Linki, nazwy licencji i podpisy – w oryginale (te same co w PL); streszczenie CC BY 4.0 po angielsku (deed.en, decyzja Ani 23.11.2026).
  // Wyjaśnienia instytucji przy pierwszym użyciu: PSE, EMODnet, MKiŚ, GEM, OSM, KOBiZE (GIBS – w podpisie NASA).
  'stopka.tytul':
    'Sources and licences',
  'stopka.kontur':
    'Outline of Poland: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> (public domain), data simplified to the outline of a single country.',
  'stopka.wiatr':
    'Wind and solar generation: PSE S.A. (Poland\'s transmission system operator), <a href="https://raporty.pse.pl/" target="_blank" rel="noopener">raporty.pse.pl</a>, data retrieved <span id="wiatr-pobrano">loading…</span>, processed.',
  'stopka.ograniczenia':
    'Wind curtailment: PSE S.A., report “Nierynkowe redysponowanie źródeł OZE” (non-market redispatch of renewable sources), same retrieval time, processed (sum of quarter-hours ÷ 4, assuming the values are in MW).',
  'stopka.rce':
    'Electricity price (RCE): PSE S.A., <a href="https://raporty.pse.pl/report/rce-pln" target="_blank" rel="noopener">report “Rynkowa cena energii elektrycznej”</a> (market price of electricity), data retrieved <span id="rce-pobrano">loading…</span>, processed.',
  'stopka.odtworzenie':
    'Day replay: PSE S.A., reports his-wlk-cal and rce-pln, day <span id="odtw-zrodlo-doba">loading…</span>, processed.',
  'stopka.kalkulator':
    'Energy cost calculator (“What does it cost?”): PSE S.A., <a href="https://raporty.pse.pl/report/rce-pln" target="_blank" rel="noopener">report “Rynkowa cena energii elektrycznej”</a> (market price of electricity), hourly RCE averages for the days shown with the result, retrieval date – with the result. <span lang="pl">Informacja została przetworzona w całości lub w części.</span> (The information has been processed in whole or in part.)',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Moc paneli fotowoltaicznych prosumentów (ARE i URE)”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.prosumenci':
    'Installed capacity of prosumer photovoltaic panels: Agencja Rynku Energii S.A. (ARE, Energy Market Agency), <a href="https://www.are.waw.pl/badania-statystyczne/energetyka-w-liczbach" target="_blank" rel="noopener">“Energetyka w liczbach”</a> (energy in numbers), chart “Prosumenci energii odnawialnej” (renewable energy prosumers), installed capacity, end of September 2026, preliminary data, read 27 Nov 2026; President of URE (Energy Regulatory Office), <a href="https://www.ure.gov.pl/download/3/20600/RaportPrezesaUREart6auOZE.pdf" target="_blank" rel="noopener">report on micro-installations for 2025</a> (Art. 6a of the Renewable Energy Sources Act, 25 Mar 2026), Table 3. Rounded to 1 MW.',
  'stopka.karta':
    'Poland at a glance (fuel mix, scheduled cross-border exchange): PSE S.A., reports his-gen-pal-sire and his-wlk-cal, data retrieved <span id="karta-pobrano">loading…</span>, processed (shares, cross-check; life-cycle carbon intensity in g CO₂eq/kWh – SOURCE estimate based on IPCC AR5 and factors from KOBiZE (Polish National Centre for Emissions Management), method in the “Methodology” panel).',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „EMODnet: morskie farmy wiatrowe” i „Porównanie z listą MKiŚ”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.morskie':
    'Offshore wind farms: <a href="https://emodnet.ec.europa.eu/en/" target="_blank" rel="noopener">EMODnet</a> (European Marine Observation and Data Network) Human Activities, Wind Farms (data creator: CETMAR, as of 10 Jul 2026), <a href="https://creativecommons.org/licenses/by/4.0/deed.en" target="_blank" rel="noopener">CC BY 4.0</a>; only farms in Polish marine areas were selected; compared with the <a href="https://www.gov.pl/web/morska-energetyka-wiatrowa/obecnie-realizowane-projekty-w-polsce" target="_blank" rel="noopener">project list of MKiŚ</a> (Polish Ministry of Climate and Environment) (as of January 2024) – empty dots: likely duplicate or not on the list.',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Uzupełnienie statusu: Baltic Power” i „Aukcja URE dla morskich farm wiatrowych”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.baltic':
    'Baltic Power status per <a href="https://northlandpower.com/northland-power-reports-third-quarter-2026-results-value-accretive-growth-updates-and-reaffirms-2026-guidance/" target="_blank" rel="noopener">Northland Power</a> (Q3 2026 report, 12 Nov 2026) and <a href="https://balticpower.pl/" target="_blank" rel="noopener">balticpower.pl</a> (7 Oct 2026). ' +
    'Results of the first offshore wind auction: <a href="https://www.ure.gov.pl/pl/urzad/informacje-ogolne/aktualnosci/13009,Offshore-Pierwsza-aukcja-dla-morskich-farm-wiatrowych-rozstrzygnieta.html" target="_blank" rel="noopener">URE</a> (Poland\'s energy regulator; announcement of 18 Dec 2025).',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Global Energy Monitor: lądowe farmy wiatrowe” (wydanie – także w zrodla-gem.geojson → atrybucja); zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.ladowe':
    'Onshore wind farms (green): Global Energy Monitor (GEM), <a href="https://globalenergymonitor.org/projects/global-integrated-power-tracker/" target="_blank" rel="noopener">Global Integrated Power Tracker</a>, September 2026 release (wind data from the Global Wind Power Tracker, February 2026), <a href="https://creativecommons.org/licenses/by/4.0/deed.en" target="_blank" rel="noopener">CC BY 4.0</a>, modified (extract).',
  'stopka.ladowe_tylko':
    'Only onshore wind farms of 10 MW and above – smaller farms and single turbines are not shown.',
  'stopka.ladowe_znaczki':
    'Filled dot: operating; ring with a dot: under construction; planned farms are not shown. About half of the locations are approximate.',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Farmy fotowoltaiczne od 10 MW”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.pv':
    'Solar farms: Global Energy Monitor (GEM), <a href="https://globalenergymonitor.org/projects/global-integrated-power-tracker/" target="_blank" rel="noopener">Global Integrated Power Tracker</a>, September 2026 release (solar data from the Global Solar Power Tracker, February 2026), <a href="https://creativecommons.org/licenses/by/4.0/deed.en" target="_blank" rel="noopener">CC BY 4.0</a>, modified (extract).',
  'stopka.pv_tylko':
    'Only operating solar farms of 10\u00a0MW and above – smaller farms and rooftop panels are not shown.',
  'stopka.pv_znaczki':
    'The location of 78 of the 98 farms is approximate. The total capacity mixes panel capacity (MWp) and capacity delivered to the grid (MWac).',
  'stopka.elektrownie':
    'Power plants (squares, circles, diamonds): the same GEM extract, CC BY 4.0, modified (units summed per power plant); operating only.',
  'stopka.progi':
    'GEM thresholds: coal – units of 30 MW and above; gas and oil – 20 MW and above in the EU; hydro (including pumped storage) – 30 MW and above, 10 MW for some countries.',
  // Data ręczna – źródło i data sprawdzenia: ZRODLA.md → „Elektrownie działające: węgiel, gaz i olej, woda”; zmieniać razem z wpisem i w obu słownikach (test PL = EN: scripts/testy-daty-stopki.mjs).
  'stopka.dane':
    'Data: coal – July 2026, gas and oil – August 2026, hydro – March 2026. Marker size = installed capacity, not current generation.',
  'stopka.tlo_dzien':
    'Daytime background: Blue Marble (August 2004), MODIS / NASA Earth Observatory.',
  'stopka.tlo_noc':
    'Night-time background: Black Marble (2016), Suomi NPP / VIIRS, NASA Earth Observatory.',
  'stopka.tla':
    'Backgrounds processed so the data is easier to see: daytime darkened and desaturated, night-time desaturated and dimmed by 30%.',
  // S1 (decyzja Ani 11.12.2026): daty „stan na” i „pobrano” w 4 wpisach stopki (moce, wykaz, PGE, Energa) wstawia przy budowaniu
  // scripts/jezyki.mjs z plików public/data/ – znacznik {{@dane:plik:pole}}. Bez dat wpisanych ręcznie (test: scripts/testy-daty-stopki.mjs).
  'stopka.moce':
    'Available connection capacity for large consumers (hexagons, circles) and the sentence on capacity for new generators: PSE S.A., <a href="https://www.pse.pl/obszary-dzialalnosci/krajowy-system-elektroenergetyczny/informacja-o-dostepnosci-mocy-przylaczeniowej" target="_blank" rel="noopener">“Informacja o dostępności mocy przyłączeniowej do sieci przesyłowej”</a> (information on available connection capacity in the transmission grid), as of {{@dane:moce-pse:stan_na}}, document retrieved {{@dane:moce-pse:zrodlo.pobrano}}, processed (extract of the tables; we do not add up substation capacities). The operator\'s estimate, not a guarantee of connection.',
  'stopka.wykaz':
    'Substations where applications were not being processed according to the list (empty hexagon – the list covers the 220/400 kV switchyard; if only 110 kV – filled hexagon and a note in the pop-up): PSE S.A., <a href="https://www.pse.pl/dane-systemowe/praca-kse/informacje-ogolne/wykaz-obiektow-planowanych-do-przylaczenia" target="_blank" rel="noopener">“Wykaz rozdzielni na stacjach bez możliwości przyłączenia nowych obiektów”</a> (list of switchyards at substations where new facilities cannot be connected), as of {{@dane:rozdzielnie-pse:stan_na}} (older than the capacities – as of {{@dane:moce-pse:stan_na}}), file retrieved {{@dane:rozdzielnie-pse:zrodlo.pobrano}}, processed (extract of lists 2 and 3).',
  'stopka.miejsca':
    'Substation locations: OpenStreetMap (OSM), ODbL – planned substations from OSM, or 20 km circles around the town named by PSE (approximate location, chosen by SOURCE).',
  'stopka.osd_pge':
    'Groups of 110\u00a0kV substations with available capacity for consumers (“Where can I connect?”): PGE Dystrybucja S.A., <a href="https://pgedystrybucja.pl/przylaczenia/procedury-przylaczeniowe/informacja-o-lacznej-dostepnej-mocy-przylaczeniowej" target="_blank" rel="noopener">information on total available connection capacity – Q3 2026 (in Polish)</a>, as of {{@dane:osd-pge:zrodlo.stan_na}}, file retrieved {{@dane:osd-pge:zrodlo.pobrano}}, processed (reading of the consumer capacity table; we do not add up group capacities). Estimates according to PGE. SOURCE is not affiliated with PGE Dystrybucja S.A.',
  'stopka.osd_energa':
    'Groups of 110\u00a0kV Energa-Operator substations with available capacity for consumers (“Where can I connect?”): Energa-Operator S.A., <a href="https://energa-operator.pl/przylaczenie-do-sieci/informacje-o-stanie-przylaczen" target="_blank" rel="noopener">information on total available connection capacity for consumers (voltage above 1\u00a0kV, in Polish)</a>, as of {{@dane:osd-energa:zrodlo.stan_na}}, file retrieved {{@dane:osd-energa:zrodlo.pobrano}}, processed (reading of tables 2.1 and 2.3; we do not add up group capacities). Estimates according to Energa. SOURCE is not affiliated with Energa-Operator S.A.',
  'stopka.linie':
    'Extra-high-voltage lines: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener">ODbL</a> (this credit is also always visible on the map, bottom right).',
  'stopka.czcionki':
    'Fonts: Inter, JetBrains Mono and Outfit (logo), SIL Open Font License 1.1 (<a href="/licencje/OFL-Inter.txt" target="_blank" rel="noopener">Inter licence</a>, <a href="/licencje/OFL-JetBrains-Mono.txt" target="_blank" rel="noopener">JetBrains Mono licence</a>, <a href="/licencje/OFL-Outfit.txt" target="_blank" rel="noopener">Outfit licence</a>); the font files are hosted on our server.',
  // ── About page (/en/about/) ──
  'onas.meta.tytul': 'About · SOURCE – Energy in Poland',
  'onas.meta.opis': 'Who is behind SOURCE and how it was built: data from public sources, built with AI under the control of people and rules.',
  'onas.logo_aria': 'SOURCE – home page',
  'onas.tytul': 'About',
  'onas.projekt_tytul': 'About the project',
  'onas.projekt':
    'SOURCE shows in one place where Poland gets its electricity, what it costs and where new investments can connect to the grid. ' +
    'All data comes from public sources – including PSE (Poland\'s transmission system operator), URE, OpenStreetMap and EMODnet – with the source and date next to every number.',
  'onas.kto_tytul': 'Who is behind it',
  'onas.anna':
    '<strong>Anna Kołodziejczyk</strong> – creator and host of “Anna Kołodziejczyk | AI Revolution”, conversations with people shaping artificial intelligence. ' +
    'She sets the direction and design of SOURCE and decides what goes live.',
  'onas.rafael':
    '<strong>Rafael Knuth</strong> – consultant and trainer. He helps business and technology teams build with AI in a way that lasts – ' +
    'using shared engineering principles and rules that apply equally to humans and AI agents. Project mentor.',
  'onas.jak_tytul': 'How we built it',
  'onas.jak':
    'AI writes fast – so people and rules decide what goes live. SOURCE was built in a few weeks with AI (Claude Code). ' +
    'Every change is reviewed and checked before it is published. ' +
    'A robot checks weekly whether PSE has published a new document on available connection capacity; electricity data is refreshed every 4 hours. ' +
    'The code is public <a href="https://github.com/duchowablondyna-sketch/osiris-ania-rafael" target="_blank" rel="noopener noreferrer">on GitHub<span class="tylko-czytnik"> (opens in a new tab)</span></a>.',
  'onas.czym_tytul': 'What SOURCE is not',
  'onas.czym':
    'It is not an official service of PSE or grid operators. Our own calculations (e.g. carbon intensity) are labelled “SOURCE estimate”. ' +
    'Available connection capacity is the operator\'s estimate, not a guarantee of connection.',
  'onas.kontakt_tytul': 'Contact',
  'onas.linkedin_anna': 'Anna Kołodziejczyk on LinkedIn',
  'onas.linkedin_rafael': 'Rafael Knuth on LinkedIn',
  'onas.nowa_karta': '(opens in a new tab)',
  'onas.dol_aria': 'More',
  'onas.strona_glowna': 'Home',
  'onas.mapa': 'Map',
  'onas.zrodla_info': 'Sources and licences for all data – in the map footer.',
  // 404 page (SEO, 1.01.2027).
  'blad404.tytul': 'Page not found',
  'blad404.opis': 'There is nothing at this address. The link may be old or contain a typo.',
  // ── Privacy policy page (/en/privacy/) – same keys as pl.js (Ania's decisions 1.01.2027). ──
  'prywatnosc.meta.tytul': 'Privacy policy · SOURCE – energy in Poland',
  'prywatnosc.meta.opis': 'What data SOURCE collects, why, and how long we keep it. No cookies and no analytics.',
  'prywatnosc.tytul': 'Privacy policy',
  'prywatnosc.wersja': 'Version of 1 January 2027',
  'prywatnosc.wstep':
    'A plain-language account of what happens to your data on energysourcemap.com. We only collect what you send us yourself.',
  'prywatnosc.kto_tytul': 'Who is responsible for your data',
  'prywatnosc.kto':
    'The data controllers are the creators of SOURCE: Anna Kołodziejczyk and Rafael Knuth. For anything about your data, write to',
  'prywatnosc.formularz_tytul': 'The “Order a site card” form',
  'prywatnosc.formularz_dane':
    '<strong>What data:</strong> your name or company name, e-mail, phone number (if you give it), type of investment, capacity needed, ' +
    'place or region, year, notes, and the language of the page you send the request from.',
  'prywatnosc.formularz_cel':
    '<strong>Why and on what basis:</strong> to answer your request and prepare a site card. ' +
    'The basis is your consent, which you tick in the form (Article 6(1)(a) GDPR). Giving the data is voluntary, ' +
    'but without a name or company name, an e-mail address and consent we cannot reply.',
  'prywatnosc.formularz_droga':
    '<strong>How it works:</strong> the website does not store form data in any database. The form sends it as a single e-mail ' +
    'to the SOURCE team – via a Cloudflare server – and the e-mail goes to our Gmail inbox.',
  'prywatnosc.formularz_czas':
    '<strong>How long:</strong> 12\u00a0months from our last contact with you. We will delete the data sooner if you withdraw consent ' +
    'or ask us to delete it. If we start working together, the retention rules will be set out in the contract.',
  'prywatnosc.poczta_tytul': 'E-mails to kontakt@energysourcemap.com',
  'prywatnosc.poczta':
    'When you e-mail us, we receive your address and the message. We keep them to reply and continue the conversation ' +
    '(our legitimate interest – Article 6(1)(f) GDPR), for 12\u00a0months from our last contact.',
  'prywatnosc.komu_tytul': 'Who we share data with',
  'prywatnosc.komu':
    'We do not sell data or use it for advertising. We use the services of two companies that technically transmit or store data:',
  'prywatnosc.komu_cloudflare':
    '<strong>Cloudflare</strong> – hosts the website and transmits form data and e-mails sent to kontakt@energysourcemap.com;',
  'prywatnosc.komu_google': '<strong>Google</strong> – the Gmail inbox where requests and e-mails arrive.',
  'prywatnosc.komu_usa':
    'These companies may also process data outside the European Economic Area, including in the USA. Such transfers are protected ' +
    'by mechanisms provided for in the GDPR, for example standard contractual clauses or the EU-US Data Privacy Framework.',
  'prywatnosc.strona_tytul': 'Visiting the website',
  'prywatnosc.strona_bez':
    'The website does not use cookies, analytics tools or advertising. We do not track what you do on the website.',
  'prywatnosc.strona_serwer':
    'For the website to load, Cloudflare servers technically see your device’s IP address and browser type. ' +
    'We do not turn this into statistics or profiles. Fonts are served from our own server.',
  'prywatnosc.strona_nasa':
    'Your browser downloads the satellite images on the map directly from a NASA server (gibs.earthdata.nasa.gov), so NASA sees your device’s IP address.',
  'prywatnosc.strona_pamiec':
    'The website saves only two things in your browser’s storage: the text size you chose in the large cards and which window ' +
    'on the map was open (until you close the browser tab). This information never leaves your device; you can delete it ' +
    'in your browser settings.',
  'prywatnosc.prawa_tytul': 'Your rights',
  'prywatnosc.prawa': 'Just e-mail the address above. You have the right to:',
  'prywatnosc.prawa_dostep': 'find out what data we hold about you, get a copy and correct it;',
  'prywatnosc.prawa_usuniecie': 'ask for your data to be deleted, for its processing to be restricted, or for it to be transferred to someone else;',
  'prywatnosc.prawa_zgoda':
    'withdraw your consent at any time – this does not affect the lawfulness of processing before the withdrawal;',
  'prywatnosc.prawa_sprzeciw': 'object to the processing of data from e-mails you sent us;',
  'prywatnosc.prawa_skarga':
    'lodge a complaint with the President of the Polish Personal Data Protection Office (<a href="https://uodo.gov.pl" target="_blank" rel="noopener noreferrer">uodo.gov.pl<span class="tylko-czytnik"> (opens in a new tab)</span></a>).',
  'prywatnosc.profilowanie': 'We do not make automated decisions and do not carry out profiling.',
  'prywatnosc.zmiany_tytul': 'Changes',
  'prywatnosc.zmiany': 'If we change this policy, the new version will appear on this page with a new date.',
  'onas.prywatnosc': 'Privacy policy',
  'zamow.polityka': 'Privacy policy',
  'stopka.prywatnosc': 'Privacy policy: what data SOURCE collects and how long we keep it – ',
  'stopka.prywatnosc_link': 'read',
  'stopka.o_nas': 'About',
  'stopka.prawa': '© 2026 Anna Kołodziejczyk, Rafael Knuth. All rights reserved.',

  // Energy calendar – v1 (Ania's decisions, 3.12.2026). One sentence per entry in public/data/kalendarz.json (key kal.<id>).
  // A plan is not a certainty: "the document says…", past tense for past dates, no advice. Not shown on the page yet (view – PR K3).
  'kal.offshore-aukcje':
    'The offshore wind act lists auctions in 2027 (up to 4\u00a0GW), 2029 (up to 2\u00a0GW) and 2031 (up to 2\u00a0GW). ' +
    'The act states that the provisions on these years apply after a positive European Commission decision. The document does not say whether such a decision has been issued.',
  'kal.aukcje-oze-koniec':
    'The renewables act gives 31 December 2027 as the last date for settling auctions (condition: a positive European Commission decision). The document does not say whether such a decision was made. ' +
    'The government set auction volumes only up to 2027.',
  'kal.rynek-mocy-uzupelniajace':
    "According to the energy regulator's report, coal units above the emission limit may join capacity market top-up auctions up to delivery year 2028 at the latest.",
  'kal.oplata-kogeneracyjna-2027': 'The regulation sets the CHP charge at PLN\u00a03.41/MWh from 1 January 2027.',
  'kal.oplaty-2027':
    'The energy regulator published the 2027 rates of the renewables charge and the capacity charge. The renewables charge is PLN 6.40/MWh. The capacity charge for consumers not billed at a flat rate is PLN 0.1925–0.2141/kWh net, depending on the quarter. ' +
    'It applies to electricity drawn on working days during 15 consecutive hours from 7:00 (the last one starts at 21:00).',
  'kal.energochlonni-ustawa':
    'The act on support for businesses in energy-intensive sectors takes effect on 1 January 2027. Support is paid after European Commission approval, until the end of 2030 at the latest, with a PLN 800 million cap in 2027.',
  'kal.ej1-umowa-epc': 'The 2026 nuclear programme sets the signing of the construction contract for the end of 2026. The 2020 programme gave 2022.',
  'kal.ej1-budowa-blok1':
    'The 2026 nuclear programme gives the start of construction (first nuclear concrete) in 2028 and the start of commercial operation of unit 1 in 2036. ' +
    'The 2020 programme gave the start of construction in 2026 and the commissioning of the first unit in 2033.',
  'kal.baltica-2': 'In May 2026 the Ministry of Energy said the Baltica 2 offshore farm (1.5\u00a0GW) is planned to start in 2027.',
  'kal.ostroleka-c':
    'In April 2026 Energa said the Ostrołęka gas unit is to reach its capacity-market operating milestone by Q1 2027 at the latest. ' +
    'In December 2025 it reported missing the earlier deadline.',
  'kal.rybnik-bloki-5-8':
    'In a reply dated 23 July 2026, the Ministry of Energy gave 2026–2027 as the years for shutting down coal units 5–8 at the Rybnik power plant. ' +
    'In December 2024 the ministry said two units were to run until the end of June 2026 and two more also in 2027. ' +
    'The plant was originally due to close at the end of 2023.',

  // ── Energy calendar – view in the "What's next" tab (Stage K3, src/kalendarz.js). ──
  'karta.kal_wstep': (stan) => `As of ${stan}. Dates in documents are plans, not certainties – each entry says what the document states.`,
  'karta.kal_brak': 'Could not load the calendar.',
  // D6.2b – “What's changing?” panel: next deadline and the way to the full calendar (large card).
  'karta.kal_najblizszy': 'Next deadline',
  'karta.kal_jeszcze': (ile) => `and ${ile} ▸`,
  'karta.kal_jeszcze_terminy': { one: 'more deadline', other: 'more deadlines' },
  'karta.kal_brak_najblizszego': 'All deadlines in the calendar have passed.',
  // Zapis terminów kalendarza i jednostki (M2c, 11.12.2026): wzory w src/kalendarz-format.js – tu tylko wskazania
  // (jedno źródło dla strony i serwera MCP). Zmiana słowa – w tamtym pliku.
  'karta.kal_rok': FORMATY_TERMINOW.en.rok,
  'karta.kal_kwartal': FORMATY_TERMINOW.en.kwartal,
  'karta.kal_polrocze': FORMATY_TERMINOW.en.polrocze,
  'karta.kal_miesiac': FORMATY_TERMINOW.en.miesiac,
  'karta.kal_dzien': FORMATY_TERMINOW.en.dzien,
  'karta.kal_zakres': FORMATY_TERMINOW.en.zakres,
  'karta.kal_zakres_lat': FORMATY_TERMINOW.en.zakres_lat,
  'karta.kal_nie_pozniej_rok': FORMATY_TERMINOW.en.nie_pozniej_rok,
  'karta.kal_nie_pozniej': FORMATY_TERMINOW.en.nie_pozniej,
  'karta.kal_koniec': FORMATY_TERMINOW.en.koniec,
  'karta.kal_okolo': FORMATY_TERMINOW.en.okolo,
  'karta.kal_przelom': FORMATY_TERMINOW.en.przelom,
  'karta.kal_wstepnie': FORMATY_TERMINOW.en.wstepnie,
  'karta.kal_ilosc.gw': JEDNOSTKI.en.gw,
  'karta.kal_ilosc.zl_mwh': JEDNOSTKI.en.zl_mwh,
  'karta.kal_ilosc.zl_kwh_netto': JEDNOSTKI.en.zl_kwh_netto,
  'karta.kal_ilosc.mln_zl': JEDNOSTKI.en.mln_zl,
  'karta.kal_warunek_ke': 'subject to EC decision',
  'karta.kal_minal': 'deadline passed',
  'karta.kal_omowienie': 'summary of the act, not the act itself',
  'karta.kal_status.zapowiedz': 'document: announced',
  'karta.kal_status.projekt': 'document: draft',
  'karta.kal_status.przyjety': 'document: adopted',
  'karta.kal_status.obowiazujacy': 'document: in force',
  'karta.kal_sprawdzone': '✓ checked against the original',
  'karta.kal_sprawdzone_tytul': 'Checked against the original',
  'karta.kal_sprawdzone_opis':
    'A member of the SOURCE team compared this part with the original document, using page screenshots (verification level 3 in our source list).',
  'karta.kal_przesuniecie': 'Date moved:',
  'karta.kal_przesuniecie_co': (co) => `Date moved (${co}):`,
  'karta.kal_przesuniete_tytul': 'Dates that have moved',
  'karta.kal_przesuniete_uwaga': 'Only moves where both the old and the new date come from a dated document with a page reference.',
  'karta.kal_zob': (rok) => `details under ${rok} ↑`,
  'karta.kal_zob_wpis': 'details ↓',
  'karta.kal_tytul.offshore-aukcje': 'Offshore wind auctions',
  'karta.kal_tytul.aukcje-oze-koniec': 'End of the current renewables auction system',
  'karta.kal_tytul.rynek-mocy-uzupelniajace': 'Capacity market: top-up auctions for units above the emission limit',
  'karta.kal_tytul.oplata-kogeneracyjna-2027': 'CHP charge for 2027',
  'karta.kal_tytul.oplaty-2027': 'Capacity charge and renewables charge for 2027',
  'karta.kal_tytul.energochlonni-ustawa': 'Support for energy-intensive industry',
  'karta.kal_tytul.ej1-umowa-epc': 'First nuclear power plant: construction contract',
  'karta.kal_tytul.ej1-budowa-blok1': 'First nuclear power plant: construction and unit 1',
  'karta.kal_tytul.baltica-2': 'Baltica 2 offshore wind farm',
  'karta.kal_tytul.ostroleka-c': 'Ostrołęka C gas unit',
  'karta.kal_tytul.rybnik-bloki-5-8': 'Rybnik power plant: shutdown of coal units 5–8',
  'karta.kal_t.offshore-aukcje.aukcja-2027': 'auction, capacity limit',
  'karta.kal_t.offshore-aukcje.aukcja-2029': 'auction, capacity limit',
  'karta.kal_t.offshore-aukcje.aukcja-2031': 'auction, capacity limit',
  'karta.kal_t.aukcje-oze-koniec.rozstrzygniecie-aukcji': 'last day to settle an auction that gives support',
  'karta.kal_t.aukcje-oze-koniec.ostatni-rok-ilosci': 'last year with set auction volumes',
  'karta.kal_t.rynek-mocy-uzupelniajace.ostatni-rok-dostaw': 'last delivery year in top-up auctions (per the regulator)',
  'karta.kal_t.oplata-kogeneracyjna-2027.wejscie-w-zycie': 'rate applies from',
  'karta.kal_t.oplaty-2027.oplata-mocowa-q1': 'capacity charge',
  'karta.kal_t.oplaty-2027.oplata-mocowa-q2': 'capacity charge',
  'karta.kal_t.oplaty-2027.oplata-mocowa-q3': 'capacity charge',
  'karta.kal_t.oplaty-2027.oplata-mocowa-q4': 'capacity charge',
  'karta.kal_t.oplaty-2027.godziny-oplaty-mocowej': 'capacity charge: 15 hours on working days, from 7:00',
  'karta.kal_t.oplaty-2027.oplata-oze': 'renewables charge',
  'karta.kal_t.energochlonni-ustawa.wejscie-w-zycie': 'act takes effect',
  'karta.kal_t.energochlonni-ustawa.limit-2027': 'support spending cap',
  'karta.kal_t.energochlonni-ustawa.koniec-wsparcia': 'end of the support period',
  'karta.kal_t.ej1-umowa-epc.umowa-epc': 'contract to build the plant (EPC)',
  'karta.kal_t.ej1-budowa-blok1.pierwszy-beton': 'start of construction (first nuclear concrete)',
  'karta.kal_t.ej1-budowa-blok1.blok-1': 'start of commercial operation of unit 1',
  'karta.kal_t.baltica-2.uruchomienie': 'turbine installation and start-up (planned)',
  'karta.kal_t.ostroleka-c.okm': 'capacity market Operating Milestone',
  'karta.kal_t.rybnik-bloki-5-8.wylaczenie': 'shutdown of units 5–8',
  'karta.kal_h.rybnik-bloki-5-8.wylaczenie.1': '2 units until June 2026, 2 units in 2027',
  'karta.kal_zrodlo': 'Document:',
  'karta.kal_strona': (s) => `p. ${s}`,
  'karta.kal_strony': (s) => `pp. ${s}`,
  'karta.kal_krotko.ej1-umowa-epc.umowa-epc': 'EJ1 – EPC contract',
  'karta.kal_krotko.ej1-budowa-blok1.pierwszy-beton': 'EJ1 – start of construction (first nuclear concrete)',
  'karta.kal_krotko.ej1-budowa-blok1.blok-1': 'EJ1 – unit 1',
  'karta.kal_krotko.rybnik-bloki-5-8.wylaczenie': 'Rybnik – shutdown of units 5–8',
  // Etap A1 – planowane elektrownie jądrowe (src/atom.js). „Source” → „document:” jak w kalendarzu (nie mylić z SOURCE).
  'atom.pokaz': (n) => `Show on map: planned nuclear power plants (${n})`,
  'atom.ukryj': 'Hide planned nuclear power plants',
  'atom.opis': 'Projects with a ministerial decision-in-principle. A plan, not a certainty.',
  'atom.brak': 'Could not load the data on planned nuclear power plants. Please try again.',
  'atom.podtytul': 'Planned nuclear power plant – a plan, not a certainty',
  'atom.inwestor': (x) => `investor according to the documents: ${x}`,
  'atom.technologia': (x) => `technology: ${x}`,
  'atom.moc': (bloki, mwe) => `capacity: ${bloki}, ${mwe}\u00a0MWe in total`,
  'atom.kroki': 'Formal steps',
  'atom.krok.decyzja_zasadnicza': 'decision-in-principle',
  'atom.krok.wniosek_o_zezwolenie_na_budowe': 'application for a construction licence',
  'atom.organ': (o) => `authority: ${o}`,
  'atom.organ.minister_klimatu_i_srodowiska': 'Minister of Climate and Environment',
  'atom.organ.prezes_paa': 'President of the National Atomic Energy Agency (PAA)',
  'atom.zrodlo': 'document:',
  'atom.lokalizacja': 'approximate location (coordinates according to GEM)',
  // Construction progress counter (plan 9.4 / W1; Ania's decisions 1.01.2027).
  'atom.licznik_tytul': (blok) => `Construction progress – unit ${blok}`,
  'atom.licznik_wynik': (n, z) => `${n} of ${z} steps confirmed by a document`,
  'atom.postepowanie.termin_uzupelnienia_wniosku': (termin) => `the PAA President set a deadline to complete the construction licence application: ${termin}`,
  'atom.licznik_zastrzezenie': 'We count only steps confirmed by a document. This is not a percentage of construction or a chance of meeting a deadline.',
  'atom.licznik_jakie': 'Which steps',
  'atom.krok_budowy.zezwolenie_budowa': 'PAA President’s construction licence',
  'atom.krok_budowy.pierwszy_beton': 'first nuclear concrete',
  'atom.krok_budowy.zezwolenie_rozruch': 'PAA President’s start-up licence',
  'atom.krok_budowy.zaladunek_paliwa': 'first fuel loading',
  'atom.krok_budowy.krytycznosc': 'first reactor criticality',
  'atom.krok_budowy.energia_do_sieci': 'first power to the grid',
  'atom.krok_budowy.praca_komercyjna': 'commercial operation',
  'atom.licznik_terminy': 'Planned dates from the nuclear programme and how they moved – in the calendar in the “What’s changing?” panel.',
  'atom.plakietka': 'Planned: nuclear',
  'atom.plakietka_czytnik': 'hide planned nuclear power plants on the map',
};
