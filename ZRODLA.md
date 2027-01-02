# Źródła danych projektu OSIRIS

Poziomy weryfikacji:
- 0 = zajawka z wyszukiwarki, strona nieotwarta
- 1 = Claude otworzył i przeczytał stronę w całości
- 2 = drugie sprawdzenie innym narzędziem (Claude w Chrome, Copilot)
- 3 = człowiek przeczytał źródło i potwierdził
- 4 = potwierdzone w źródle pierwotnym (np. dane z API, tekst licencji u autora)

## Natural Earth: kontur Polski

- **Co:** granice państw, warstwa Admin 0 – Countries, skala 1:10m (GeoJSON).
- **Używamy w:** `public/data/polska-kontur.geojson` (tło mapy).
- **Wersja:** tag `v5.1.2`, commit `f1890d9` (`f1890d9f152c896d250a77557a5751a93d494776`), data wydania 13.05.2022.
- **Wydanie:** https://github.com/nvkelso/natural-earth-vector/releases/tag/v5.1.2
- **Dokładny link do pliku:** https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson
- **SHA-256 pliku źródłowego:** `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255`
- **Przetworzenie:** skrypt `scripts/wytnij-polske.mjs` wybiera tylko obiekt z `ADM0_A3 = "POL"`; geometria bez zmian, atrybuty zastąpione nazwą i źródłem.
- **Licencja:** public domain (domena publiczna), https://www.naturalearthdata.com/about/terms-of-use/
- **Data sprawdzenia:** 18.11.2026
- **Poziom weryfikacji:** 1

## PSE: produkcja z wiatru
<!-- zrodlo: pse-wiatr -->

- **Co:** produkcja z wiatru, raport „Wielkości podstawowe” (`his-wlk-cal`), pole `wi`, okresy 15-minutowe.
- **Używamy w:** `public/data/wiatr.json`, generowany przy budowaniu przez `scripts/pobierz-pse.mjs` (okienko na mapie). Od 20.11.2026 także `public/data/doba.json` – odtworzenie doby: wczorajsza pełna doba (96 kwadransów; w dniu zmiany czasu 92/100), a gdy wczoraj niepełne – przedwczoraj; bez uzupełniania luk. Uwaga: wiatr za wczoraj bywa kompletny dopiero ok. 3:00 (doba 19.11.2026: publikacja 20.11.2026, 02:52).
- **Link:** https://api.raporty.pse.pl/api/his-wlk-cal (API), https://raporty.pse.pl/ (raporty)
- **Jednostka:** MW – niepotwierdzona w źródle (API nie podaje jednostki).
- **Aktualność:** dane z bieżącej doby, opóźnienie ok. 1 godz. (sprawdzone 18.11.2026 14:23); czy wartości są wstępne – niepotwierdzone.
- **Przetworzenie:** wybieramy ostatni rekord z wartością `wi`, zaokrąglamy do pełnych MW.
- **Licencja:** Warunki ponownego wykorzystywania informacji z www.pse.pl: podanie źródła i daty pobrania, informacja o przetworzeniu, bez logo PSE (przeczytane w całości przez Claude w czacie, poziom 1). Czy obejmują API raporty.pse.pl – niepotwierdzone; na etapie prototypu stosujemy te warunki.
- **Data sprawdzenia:** 18.11.2026
- **Poziom weryfikacji:** 1

### PSE: produkcja ze słońca (pole pv)
<!-- zrodlo: pse-slonce -->

- **Co:** produkcja ze słońca, raport „Wielkości podstawowe” (`his-wlk-cal`), pole `pv`, okresy 15-minutowe – ten sam raport i ten sam rekord (kwadrans) co wiatr (`wi`).
- **Używamy w:** okienko „Wiatr, słońce i cena prądu” na mapie (od 25.11.2026): `public/data/wiatr.json` (pole `slonce` – ostatni kwadrans z wartością `wi`; seria `pv` – do wspólnego wykresu z wiatrem) i `public/data/doba.json` (pole `pv` w odtworzeniu doby; doba jest pełna tylko wtedy, gdy każdy kwadrans ma `wi`, `pv` i cenę). Plik: `scripts/pobierz-pse.mjs`.
- **Link:** https://api.raporty.pse.pl/api/his-wlk-cal (API), https://raporty.pse.pl/report/his-wlk-cal (strona raportu)
- **Co wiemy na pewno:**
  - Nazwa pola wg PSE (EndpointsMap.pdf): `pv` = „Sumaryczna generacja Źródeł fotowoltaicznych”. Nagłówek kolumny na stronie raportu (wersja angielska): „Total generation of Photovoltaic Sources [MW]”.
  - Komentarz PSE pod tabelą raportu (dosłownie, odczyt 25.11.2026): „Aggregate generation of Wind Sources and Aggregate generation of Photovoltaic Sources include both the JGz that are in the balancing market and outside the balancing market”.
  - Nocą PSE publikuje **0**, nie puste pole (API, doby 24.11 i 25.11.2026, kwadranse 06:00–07:00 czasu polskiego: `pv` = 0; wschód słońca ok. 07:15). Puste pole (`null`) = kwadrans jeszcze nieopublikowany.
  - `pv` = „ES” w raporcie `his-gen-pal-sire` (Karta Polski) – sprawdzian przy każdym pobraniu Karty (tolerancja 1 MW), patrz wpis „PSE: produkcja według paliw (raport his-gen-pal-sire)”.
  - Czas: pola `period` i `business_date` – czas polski; `dtime_utc` – koniec kwadransu w UTC (jednoznaczny także w dniu zmiany czasu).
- **Czego nie wiemy:**
  - czy wartość jest zmierzona, czy szacowana przez PSE – PSE tego nie opisuje;
  - czy obejmuje panele na dachach (mikroinstalacje) – PSE tego nie opisuje; strona pomocy raporty.pse.pl/faq: 404 (sprawdzone 23.11.2026). Ponowne szukanie 27.11.2026 (Claude): opis API https://api.raporty.pse.pl/api/openapi (wersja 2.1.7, 92 raporty) – pole `pv` bez opisu, brak słów „micro”, „prosum”, „estimat”; strona raportu `his-gen-pal-sire` na raporty.pse.pl: 404; strona pse.pl „Generacja źródeł wiatrowych i fotowoltaicznych” – tylko zdanie „Generacja raportu uległa modyfikacji po wdrożeniu zmian zakresu publikacji danych z początkiem 14.06.2024 r.”. Na stronie pod liczbą (od 27.11.2026, decyzja Ani): „PSE podaje, że dane obejmują źródła w rynku bilansującym i poza nim. Nie podaje, czy i jak liczy panele na dachach.” (klucz `mapa.slonce_dachy`), a pod nim osobno moc paneli prosumentów – wpis niżej.
- **Jednostka:** MW – z podpisu „[MW]” na stronie raportu.
- **Przetworzenie:** wartość z tego samego rekordu co wiatr (ten sam kwadrans), zaokrąglona do pełnych MW na stronie; w serii do 0,1 MW. Przy 0 MW, gdy cały kwadrans wypada przed wschodem albo po zachodzie słońca dla środka Polski, okienko dopisuje: „Po zmroku i przed świtem panele nie pracują – 0 MW to pora dnia, a nie awaria.” Godziny wschodu i zachodu: uproszczony wzór NOAA (https://gml.noaa.gov/grad/solcalc/solareqns.PDF), `src/slonce.js`; sprawdzone dla Warszawy 25.11 i 21.06.2026 – zgodność do kilku minut. 0 MW w dzień – bez dopisku.
- **Lekcja (25.11.2026):** liczba 107,9 MW odczytana z tabeli strony raportu przepisanej jako tekst okazała się polem `jgm1` (magazyny energii), nie `pv` – puste komórki przesunęły kolumny. Liczby bierzemy z API (JSON).
- **Licencja:** jak wiatr (warunki PSE).
- **Data sprawdzenia:** 25.11.2026
- **Poziom weryfikacji:** 1 (opis PSE przeczytany; wartości z API porównane przez Claude z rekordami surowymi; porównanie ze stroną raporty.pse.pl przez Anię – do zrobienia)

### Moc paneli fotowoltaicznych prosumentów (ARE i URE) – od 27.11.2026

- **Co pokazujemy:** w okienku „Wiatr, słońce i cena prądu”, pod zdaniem o PSE, **osobna informacja** (decyzja Ani 27.11.2026 – bez „w tym”, bez dodawania do liczby PSE ani porównywania z nią): „Moc paneli fotowoltaicznych prosumentów: 13 735 MW – stan na koniec września 2026 (ARE, dane wstępne). Oficjalny raport roczny: 13 089 MW – stan na koniec 2025 (URE, raport z 25.03.2026).” Klucz `mapa.slonce_prosumenci` (PL i EN), wpis w stopce `stopka.prosumenci`. Liczby wpisane ręcznie w słownikach – **nie aktualizują się same** (przypomnienie: BEZPIECZENSTWO.md → Do zrobienia).
- **Zaokrąglenia:** do 1 MW, w słownikach. ARE 13 735,3 → **13 735**; URE 13 088,621 → **13 089**.
- **Czego te liczby nie mówią:** to **prosumenci** (z prosumentami zbiorowymi i wirtualnymi w URE), nie wszystkie mikroinstalacje ani wszystkie panele na dachach. URE, koniec 2025: wszystkie mikroinstalacje PV 13 856,508 MW (Tabela 1), prosumenci PV 13 088,621 MW (Tabela 3).

#### ARE „Energetyka w liczbach” (najświeższa liczba)

- **Link:** https://www.are.waw.pl/badania-statystyczne/energetyka-w-liczbach – wykres „Prosumenci energii odnawialnej”, podtytuł „Moc zainstalowana (stan na koniec miesiąca)”, oś „Moc zainstalowana [MW]”, seria „El. fotowoltaiczne”.
- **Wartość:** wrzesień 2026 – El. fotowoltaiczne **13 735,3 MW** (dymek wykresu; razem wszystkie rodzaje 13 752,4 MW). W danych osadzonych w stronie (Next.js, seria `s2` piątego wykresu): 13 735,339. Seria potwierdzona dymkiem na żywej stronie 27.11.2026 (wcześniej dopasowanie po kolejności legendy). Zrzut z dymkiem (poza repo): `~/Projekty/osiris-podglad/pv-dachy/are-prosumenci-pv-2026-09.png`.
- **Dane wstępne, poprawiane co miesiąc:** „Polityka rewizji i korekty danych statystycznych” ARE (https://www.are.waw.pl/badania-statystyczne/polityka-rewizji-i-korekty-danych-statystycznych, przeczytana 27.11.2026): dane miesięczne – „Preliminary publication — preliminary data”, rewizja „together with the publication of data for the following month or data corrected by the end of the quarter”. ARE prowadzi badania „on behalf of the Ministry of Energy and the Energy Regulatory Office and Statistics Poland”.
- **Czego strona nie podaje:** skąd są dane prosumentów (brak słowa „źródło”, brak nazw OSD), czy obejmują wszystkich operatorów.
- **Zgodność z URE (koniec 2025, odczyt danych strony 27.11.2026):** ARE grudzień 2025 – PV prosumentów 13 038,798 MW, razem 13 047,456 MW; URE – 13 088,621 i 13 101,541 MW. Różnica ok. 50 MW (0,4%) – zgodny rząd wielkości, nie co do megawata.
- **Jak często:** co miesiąc (opis strony: „Updated monthly”); ostatni miesiąc przy odczycie 27.11.2026: wrzesień 2026.
- **Licencja:** **nie podana.** Na stronie tylko „© 2026 Agencja Rynku Energii S.A.” i polityka prywatności; regulaminu ani licencji danych nie znaleziono (strona i wyszukiwanie w are.waw.pl, 27.11.2026). Używamy jednej liczby z podaniem źródła i linkiem.
- **Data sprawdzenia:** 27.11.2026
- **Poziom weryfikacji:** 3 (Ania odczytała dymek – wrzesień 2026: El. fotowoltaiczne 13 735,3 MW, 27.11.2026)

#### URE: raport o mikroinstalacjach za 2025 (oficjalny, roczny)

- **Dokument:** Prezes URE, „Raport – energia elektryczna wytworzona z odnawialnych źródeł energii w mikroinstalacjach oraz w instalacjach prosumenckich i wprowadzona do sieci dystrybucyjnej w 2025 r.” (art. 6a ust. 2 ustawy OZE), PDF 7 stron, opublikowany 25.03.2026: https://www.ure.gov.pl/download/3/20600/RaportPrezesaUREart6auOZE.pdf (strona z raportami: https://www.ure.gov.pl/pl/urzad/informacje-ogolne/edukacja-i-komunikacja/publikacje/raport-wytwarzanie-ener-1/8833,Raport-dotyczacy-energii-elektrycznej-wytworzonej-z-OZE-w-mikroinstalacji-i-wpro.html; komunikat 19.03.2026: https://www.ure.gov.pl/pl/urzad/informacje-ogolne/aktualnosci/13173,Raport-URE-w-Polsce-mamy-juz-ponad-16-mln-mikroinstalacji-OZE.html). Kopia poza repo: folder tymczasowy sesji Claude (nie trwała) – w razie potrzeby pobrać ponownie.
- **Wartość:** **Tabela 3** (str. 5), wiersz „wykorzystujące energię promieniowania słonecznego”: **1 611 291 szt., 13 088,621 MW** – stan na koniec 2025.
- **Podstawa danych (str. 2):** „sprawozdania roczne operatorów systemów dystrybucyjnych elektroenergetycznych (OSD)”. Mikroinstalacja: do 50 kW, przyłączona do sieci poniżej 110 kV.
- **Inne liczby z raportu (do kontekstu, na stronie ich nie ma):** wszystkie mikroinstalacje 1 636 673 szt., 13 876,700 MW (Tabela 1); prosumenci razem 1 612 450, 13 101,541 MW (Tabela 2).
- **Jak często:** raz w roku – „w terminie 75 dni od dnia zakończenia roku kalendarzowego” (str. 3). Następny: za 2026 r., około marca 2027.
- **Licencja:** **nie podana** (w PDF ani na stronach URE). Pod tabelami: „Źródło: opracowanie własne URE na podstawie danych OSD.”
- **Data sprawdzenia:** 27.11.2026
- **Poziom weryfikacji:** 3 (Ania sprawdziła w PDF, Tabela 3 str. 5: 1 611 291 szt., 13 088,621 MW, 27.11.2026)

#### Znalezione, nieużyte

- **PSE, wpis na X (@pse_pl, 16.10.2026):** https://x.com/pse_pl/status/2111071775186448850 – „PV – 28 231 MW (+15,4% od 1 września 2025 r.)”, farmy wiatrowe 11 794 MW (stan 1.10.2026). Treść znana z osadzenia u Bankiera (PAP Biznes, 16.10.2026); samego wpisu ani grafiki nie otwieraliśmy. **Nieużyte, bo:** to wpis w mediach społecznościowych, nie publikacja z opisem; nie mówi, czy obejmuje prosumentów; publikacje nieregularne; nie ma tego w API ani na pse.pl (strona „Rodzaje źródeł wytwórczych i definicje” ma stan 01.03.2025: PV 21 618 MW). Zdanie gramwzielone.pl „Wcześniejsze dane PSE obejmowały zarówno instalacje prosumenckie, jak i fotowoltaikę zawodową” – bez źródła, nie cytat PSE.
- **PTPiREE „Mikroinstalacje w Polsce”:** https://ptpiree.pl/mikroinstalacje-w-polsce/ – stan na 31.05.2026, „ponad milion 655 tysięcy” mikroinstalacji, „ponad 14,07 GW” (wykresy-obrazki: ok. 1 655 022 szt., 14 073,8 MW). **Nieużyte, bo:** starsze niż ARE (maj vs wrzesień 2026); „Dane dotyczą pięciu OSD zrzeszonych w PTPiREE” (bez nazw); wszystkie mikroinstalacje, nie tylko PV prosumentów; liczby tylko na obrazkach; dane korygowane w maju 2026 („publikacja danych od marca do maja 2026 r. była wstrzymana”); licencja nie podana (tylko „© PTPiREE 2015 - 2026”). Sprawdzone 27.11.2026, poziom 1.

### PSE: ograniczenia wiatru (raport poze-redoze)
<!-- zrodlo: pse-ograniczenia-wiatru -->

- **Co:** raport „Nierynkowe redysponowanie źródeł OZE” (`poze-redoze`), okresy 15-minutowe (96 na dobę).
- **Używamy w:** `public/data/wiatr.json`, pole `ograniczenie`, generowany przy budowaniu przez `scripts/pobierz-pse.mjs` (tekst w okienku pod produkcją wiatru).
- **Link:** https://api.raporty.pse.pl/api/poze-redoze (API), https://raporty.pse.pl/ (raport)
- **Opis pól:** „Mapowanie endpointów API” (przewodnik migracji API V1 → V2), https://api.raporty.pse.pl/EndpointsMap.pdf – przeczytany tylko fragment o tym raporcie (tekst wyciągnięty z PDF Pythonem, bez programu do PDF), poziom 1:
  - `wi_red_balance` – „Źródło Wiatrowe – Bilansowanie KSE” (ograniczenie z powodu bilansu całego systemu),
  - `wi_red_network` – „Źródło Wiatrowe – Zarządzanie ograniczeniami systemowymi” (ograniczenie z powodu ograniczeń sieci).
  - Dokument nie podaje jednostki ani definicji. Wyjaśnienia w nawiasach to opis Claude, nie PSE.
- **Wartości:** ujemne (ograniczenie); brak ograniczenia = pole puste (`null`), zer w danych nie widzieliśmy. Rekordy na dobę D pojawiają się z pustymi polami już ok. 00:10 doby D−1.
- **Tylko wiatr (sprawdzone 25.11.2026):** raport ma osobne kolumny dla „Źródło fotowoltaiczne” (`pv_red_balance`, `pv_red_network`) i „Źródło Wiatrowe” (`wi_red_balance`, `wi_red_network`) – strona bierze tylko pola `wi_*`. Przykład (API, doba 21.11.2026): `wi_red_balance` = −300 w kwadransach 11:00–11:15 i 11:15–11:30, pozostałe pola puste.
- **Jednostka MW – z PSE (od 25.11.2026):** nagłówek każdej kolumny na stronie raportu https://raporty.pse.pl/report/poze-redoze (odczyt w przeglądarce 25.11.2026, PL i EN): „Bilansowanie KSE [MW]”, „Zarządzanie ograniczeniami systemowymi [MW]” / „Balancing of Polish Power System [MW]”, „System constraints management [MW]”. Opis pól API (EndpointsMap.pdf) jednostki nie podaje; metadanych API brak (`/api/$metadata` → 404). Nazwa raportu w EN wg PSE: „Non-market redispatch of RES resources”; menu: Funkcjonowanie KSE → Plany pracy KSE (EN: Polish Power System Operation → Polish Power System Operation Schedule). Skrót KSE strona raportu nie rozwija; pliku „Raport 2025 KSE” nie ma w `~/Projekty/_dane/` – na stronie OSIRIS KSE bez rozwinięcia.
- **Jednostka MWh – wniosek OSIRIS (uzasadnienie):** PSE podaje moc w MW dla każdego kwadransu; energię liczymy jako MW × ¼ godziny w każdym kwadransie i sumujemy (21.11.2026: 2 × 300 MW × ¼ h = 150 MWh). Założenie: moc ograniczenia trwała cały kwadrans – PSE tego nie podaje. Na stronie: w objaśnieniu F1 („MWh przeliczył OSIRIS …”, podpis „objaśnienie OSIRIS”). Wcześniejsze sprawdzenie zgodności rzędu wielkości: suma `wi_red_balance` + `wi_red_network` za październik 2025 ÷ 4 = 110,5 GWh (zapytanie 19.11.2026); Gramwzielone.pl za Forum Energii podaje dla października 2025 105,2 GWh ograniczeń wiatru na polecenie PSE (https://www.gramwzielone.pl/energia-wiatrowa/20341453/rekord-produkcji-energii-wiatrowej-w-polsce-i-rekordowe-wylaczenia, 18.11.2025, przeczytany w całości 19.11.2026, źródło wtórne). Przy jednostce MWh na kwadrans wyszłoby 442 GWh, więc MW pasuje; przyczyna różnicy ok. 5% – nieznana.
- **Przetworzenie:** najnowsza doba z ostatnich 120 dni, w której `wi_red_balance` lub `wi_red_network` ma wartość; suma obu pól ze wszystkich kwadransów tej doby ÷ 4, wartość dodatnia, zaokrąglona do pełnych MWh.
- **Na stronie (Etap C3, decyzja Ani 25.11.2026):** linijka neutralna „Ostatnie ograniczenie wiatru w raporcie PSE: doba DD.MM.RRRR – ok. X MWh (N kwadransów)” – bez słowa „polecenie” (PSE go nie używa) i bez czasownika (doba bywa jutrzejsza). Objaśnienie F1 dwuczęściowe: część PSE = nazwa raportu i dwóch rubryk (ze źródłem), część OSIRIS (podpis „objaśnienie OSIRIS”) = że PSE nie podaje, czy to polecenie, czy wykonanie, i skąd MWh (MW × ¼ godziny w każdym kwadransie). Liczba kwadransów = pole `kwadranse` (kwadranse z wartością).
- **Uwagi:** dane mogą być **poleceniami** PSE, a nie zmierzonym wykonaniem (np. doba 26.10.2026 opublikowana 25.10.2026 o 23:37) – niepotwierdzone. PSE publikuje **poprawki**: cała doba bywa publikowana ponownie po tygodniach lub miesiącach (np. 10.05.2026 – ponownie 9.06.2026; 11.05.2025 – ponownie 6.11.2025).
- **Licencja:** jak wyżej (warunki PSE: źródło, data pobrania, informacja o przetworzeniu, bez logo).
- **Data sprawdzenia:** 25.11.2026
- **Poziom weryfikacji:** 3 – Ania obejrzała 25.11.2026 stronę PSE (zrzut pse-poze-redoze-pl.png) i potwierdziła jednostkę MW w nagłówkach.

### PSE: cena prądu RCE (raport rce-pln)
<!-- zrodlo: pse-rce -->

- **Co:** raport „Rynkowa cena energii elektrycznej (RCE)” (`rce-pln`); na stronie PSE pełna nazwa „Rynkowa cena energii elektrycznej dla okresu rozliczenia niezbilansowania”.
- **Używamy w:** `public/data/rce.json` (doba dzisiejsza i – jeśli już jest – jutrzejsza), generowany przy budowaniu przez `scripts/pobierz-pse.mjs`. Przeglądarka wybiera bieżący kwadrans wg czasu Europe/Warsaw, bez łączenia się z API; cena z innej doby nie jest pokazywana jako aktualna. Od 20.11.2026 także `public/data/doba.json` – odtworzenie doby (ta sama doba co wiatr, kwadranse łączone po czasie końca `dtime_utc`; zapytanie `rce-pln?$filter=business_date eq 'RRRR-MM-DD'`), zawsze z podpisem daty odtwarzanej doby.
- **Linki:**
  - API: https://api.raporty.pse.pl/api/rce-pln
  - raport: https://raporty.pse.pl/report/rce-pln
  - opis u PSE: https://www.pse.pl/oire/rce-rynkowa-cena-energii-elektrycznej (przeczytany w całości 19.11.2026 – zawiera tylko tytuł i linki do cen do 13.06.2024 i od 14.06.2024; bez definicji, jednostki i godzin publikacji)
  - ceny do 13.06.2024: https://www.pse.pl/dane-systemowe/funkcjonowanie-rb/raporty-dobowe-z-funkcjonowania-rb/podstawowe-wskazniki-cenowe-i-kosztowe/rynkowa-cena-energii-elektrycznej-rce
  - opis pól: https://api.raporty.pse.pl/EndpointsMap.pdf (fragment o RCE): `rce_pln` (RCE), `dtime`, `dtime_utc`, `period` (OREB), `period_utc`, `business_date`, `publication_ts`, `publication_ts_utc`.
- **Jednostka:** zł/MWh – nagłówek tabeli na raporty.pse.pl. Poziom 3 (Ania, 3.12.2026).
- **Nazwa i wydawca – źródło wskazane przez Anię (25.11.2026):** pse.pl, zakładka OIRE → Rynkowe ceny energii – „Rynkowa cena energii elektrycznej dla okresu rozliczenia niezbilansowania”, publikowana przez PSE. Na stronie (objaśnienie F1 przy „RCE”, od Etapu C2) tylko to; **bez** „netto” i „rozliczania prosumentów” (brak źródła w repo). Zdanie „To cena hurtowa, nie cena z faktury firmy.” jest **objaśnieniem OSIRIS** (podpis na stronie), nie cytatem PSE. Strony OIRE Claude nie czytał w tym etapie (bez połączeń z PSE).
- **zł/kWh (od Etapu C2):** na stronie także „= X zł/kWh” – ta sama cena ÷ 1000, dwa miejsca po przecinku.
- **Okres:** OREB – „okres rozliczenia energii bilansującej” (strona PSE; długości nie podaje). Obserwacja: kwadranse 15-minutowe, 96 na zwykłą dobę; ceny różnią się w obrębie godziny (19.11.2026: 24 z 24 godzin).
- **Publikacja (obserwacje, nie dokumentacja):** cena na dobę D pojawia się w dobie D−1 między ok. 13:34 a 14:14, jednorazowo (32 doby 20.10–20.11.2026, bez poprawek). Przed tą godziną jutrzejszej doby jeszcze nie ma.
- **Ceny ujemne:** występują – w 2026 r. 1339 kwadransów w 80 dobach, najniższa −1457,59 zł/MWh (1.05.2026, 14:15–14:30); stan 19.11.2026.
- **Przetworzenie:** bez zmiany wartości; zapisujemy okres, koniec kwadransu w UTC i cenę; w okienku cena z dwoma miejscami po przecinku; wykres bieżącej doby z min., maks., kreską „teraz” i linią zera, gdy są ceny ujemne.
- **Zdanie-wniosek w okienku (Etap C3, decyzje Ani 25.11.2026):** najtańszy i najdroższy kwadrans bieżącej doby z cenami (ta sama funkcja zapisu co podpisy wykresu); przy remisie – najwcześniejszy kwadrans i „i N inne”; „Najdroższy kwadrans doby kosztuje x razy więcej niż najtańszy” – iloraz maks./min. z jednym miejscem po przecinku, tylko gdy najniższa cena > 0 i iloraz ≥ 1,1. Czas teraźniejszy – ceny całej doby są znane z góry. Tylko przy pełnej dobie (od 00:00 do 24:00 czasu polskiego, kolejne kwadranse bez dziur; 96, a w dni zmiany czasu 92 lub 100); inaczej bez zdania; w trakcie odtwarzania doby ukryte. Kod: `src/pse-teksty.js`, testy: `scripts/testy-pse.mjs`.
- **Historia godzinowa (E2, PR 1a, od 3.12.2026; decyzje Ani 3.12.2026):** `public/data/rce-historia.json`, tworzony **ręcznie** przez `scripts/rce-historia/pobierz.mjs --od RRRR-MM --do RRRR-MM` (nie przy budowaniu); od 9.12.2026 (PR 1b) co tydzień odświeża go **Robot RCE** (poniedziałek 06:41 UTC, zapas we wtorek; `.github/workflows/robot-rce.yml`) – ponownie pobiera miesiące z ostatnich 14 dób i z dobami brakującymi i otwiera PR z opisem różnic (doszły / ubyły / zmienione wstecz / brakujące / uzupełnione); scala tylko Ania po porównaniu kilku średnich z raporty.pse.pl (BEZPIECZENSTWO.md → „Robot RCE”). Od PR 2 (E2, 3.12.2026) korzysta z niego **kalkulator kosztu energii** w zakładce „Gdzie” (`src/kalkulator-rce.js`, obliczenia: `src/kalkulator-rce-licz.js`, testy: `scripts/testy-kalkulator.mjs`) – rubryka zawsze otwarta, plik pobierany dopiero przy pierwszym użyciu kalkulatora (fokus w polu MW albo zmiana pola) – raz na wizytę; wynik, zastrzeżenia i źródło dopiero po poprawnej liczbie MW; koszt = MW × Σ średnich godzinowych (przy stałej mocy to samo co z kwadransów; zaokrąglenie średnich – najwyżej 0,005 zł/MWh × MW × h); okres liczony od ostatniej doby w pliku; doby brakujące wypisane przy wyniku, nie uzupełniane; zastrzeżenia przy wyniku – objaśnienie SOURCE, nie cytat PSE.
  - **Co zapisujemy:** tylko dane przetworzone – dla każdej doby i godziny (czas polski) średnia RCE z 4 kwadransów (zł/MWh, 2 miejsca po przecinku, liczona w groszach, połówki od zera) i liczba kwadransów z ceną ujemną (0–4); `od_utc` – początek doby w UTC (rozróżnia dwie godziny „2” w dobie zmiany czasu jesienią). Surowych kwadransów nie zapisujemy (licencja API – do potwierdzenia).
  - **Doby:** pełna tylko przy liczbie kwadransów z kalendarza (96; 29.03.2026 – 92, 25.10.2026 – 100), kolejno co 15 min od północy polskiej, bez dziur i powtórek, każda cena liczbą z najwyżej 2 miejscami po przecinku (w próbkach 3.12.2026: 576 z 576). Inaczej doba trafia na listę `brakujace` z powodem – nigdy nie uzupełniamy. Godziny liczone wyłącznie z `dtime_utc`: w dobie zmiany czasu jesienią PSE zapisuje w `dtime`/`period` np. „02a:15” / „03:00 - 02a:15” (odczyt 3.12.2026).
  - **Okres:** okno kroczące 13 pełnych miesięcy + bieżący, doby do wczoraj. Historia w API zaczyna się od doby 14.06.2024 (13.06.2024 i 15.01.2023 – pusta odpowiedź; odczyt 3.12.2026).
  - **Pobieranie:** miesiąc po miesiącu, `business_date ge '…' and business_date le '…'`, kolejne strony przez `nextLink` (kursor `$after`); 100 rekordów na stronę, `$top` odrzucany („Invalid Query Parameter: $top”, HTTP 400, 3.12.2026). Plik zapisywany po każdym miesiącu; ponowne uruchomienie pomija miesiące pełne (bieżący – zawsze).
  - **Meta w pliku:** źródło, adres API, jednostka, strefa, okres, okno, daty pobrania każdego miesiąca, metoda (PL i EN) i zdanie o przetworzeniu „Informacja została przetworzona w całości lub w części.” – z warunków PSE na BIP: https://www.pse.pl/bip/ponowne-wykorzystanie-informacji-publicznej (odczyt 2.12.2026; ten sam adres co `warunki_url` kart pse-* w `zrodla/katalog.json`).
  - **Opis pól:** EndpointsMap.pdf, s. 19 z 21, wiersz „Rynkowa cena energii elektrycznej (RCE)” (odczyt 3.12.2026, plik poza repo: `~/Projekty/_dane/pse/endpointsmap-2026-12-03/`): V1 → V2 `rce_pln` → `rce_pln`, `udtczas` → `dtime`, `udtczas_oreb` → `period`, `source_datetime` → `publication_ts`; nowe w V2: `dtime_utc`, `period_utc`, `publication_ts_utc`. Kod OSIRIS używa tylko nazw V2. Jednostki PDF nie podaje.
  - **Definicja RCE i RCEm na pse.pl (OIRE) – nieprzeczytana:** 3.12.2026 strony niedostępne (HTTP 400 dla curl, 503 „Strona tymczasowo niedostępna”).
- **Licencja:** jak wyżej (warunki PSE).
- **Data sprawdzenia:** 19.11.2026
- **Poziom weryfikacji:** 1
  - Poziom 3 dla: jednostka zł/MWh (nagłówek tabeli na raporty.pse.pl) i średnie 27.11.2026, godz. 0–1 (Ania, 3.12.2026). Definicja RCE – do potwierdzenia (pse.pl niedostępny 3.12.2026). Cała karta: poziom 1.

## Karta Polski: miks paliw, wymiana z zagranicą, ślad CO2

Pliki źródłowe (PDF) pobrane 21.11.2026 leżą poza repo: `~/Projekty/_dane/karta/`. Tekst czytany wbudowanym w macOS PDFKit (bez instalowania programów).

### PSE: produkcja według paliw (raport his-gen-pal-sire)
<!-- zrodlo: pse-miks-paliw -->

- **Co:** produkcja w Polsce według rodzaju paliwa, co 15 min. Każdy rekord: `alias_sire` (kod PSE), `alias_entsoe` (kod ENTSO-E), `value`, `period`, `dtime_utc`, `publication_ts`.
- **Używamy w:** `public/data/karta.json`, generowany przy budowaniu przez `scripts/karta/pobierz.mjs` (logika: `scripts/karta/licz.mjs`, testy: `node --test scripts/karta/testy.mjs`). Na stronie: panel „Karta Polski” na /mapa/, zakładka „Ile i jak czysto” (`src/karta.js`; wszystkie napisy z liczbami – `src/karta-teksty.js`, testy: `node --test scripts/karta/testy-panel.mjs`), Metodologia rozwijana w panelu. Bierzemy doby „wczoraj” i „dziś” (czas polski), `$first=2000` – cała doba (1 440 rekordów = 96 kwadransów × 15 kodów) w jednym zapytaniu.
- **Link:** https://api.raporty.pse.pl/api/his-gen-pal-sire (API). Strona raportu https://raporty.pse.pl/report/his-gen-pal-sire zwraca 404 (21.11.2026); raportu nie ma też w EndpointsMap.pdf – jego opisu u PSE nie znaleźliśmy.
- **Wartości z przecinkiem:** `value` to tekst, np. `"7556,431"` – zamieniamy na liczbę (7556.431). Inny zapis (spacje, kropki tysięcy, pusty) = błąd danych → sprawdzian nie przechodzi.
- **Jednostka:** MW – **wniosek, nie opis PSE**: WI+WM i ES zgadzają się co do 0,001 z polami `wi` i `pv` raportu `his-wlk-cal`, które na raporty.pse.pl mają podpis „[MW]”.
- **Słońce (ES / `pv`) – dachy i pomiar: PSE tego nie opisuje** (sprawdzone 23.11.2026). EndpointsMap.pdf: `pv` = „Sumaryczna generacja Źródeł fotowoltaicznych”, nic więcej. Komentarz pod tabelą https://raporty.pse.pl/report/his-wlk-cal: „Aggregate generation of Wind Sources and Aggregate generation of Photovoltaic Sources include both the JGz that are in the balancing market and outside the balancing market” – nie mówi, czy mikroinstalacje na dachach są w tych JGz, ani czy wartość jest zmierzona, czy szacowana. Strona pomocy raporty.pse.pl/faq: 404.
- **Aktualność (obserwacja):** 21.11.2026 o 18:02 najnowszy kwadrans to 17:15–17:30 (publikacja 17:52) – opóźnienie ok. 30–45 min. Doba poprzednia uzupełniona w nocy (doba 20.11: publikacja 21.11, 02:52). Przy budowaniu co 4 h dane mają zwykle 1–5 h.
- **Sprawdzian przy każdym pobraniu:** w każdym kwadransie obecnym w obu raportach WI+WM = `wi` i ES = `pv` z `his-wlk-cal`, tolerancja 1 MW. Kwadranse tylko w jednym raporcie pomijamy (miks bywa o kwadrans nowszy). Dodatkowo: nieznany kod PSE, kod ENTSO-E inny niż w tabeli niżej albo podwójny kod = błąd danych. Gdy sprawdzian nie przejdzie: zostaje poprzedni `karta.json` pobrany z https://energysourcemap.com/data/karta.json (tylko ten adres, bez przekierowań; domena od 27.11.2026) z plakietką „nowe dane nie przeszły sprawdzianu”; gdy PSE nie odpowie – ta sama droga z plakietką „nie udało się pobrać nowych danych PSE”; gdy i to zawiedzie – brak danych.
- **Wybór kwadransu:** najnowszy, który ma wszystkie 15 kodów w miksie oraz `wi`, `pv`, `swm_p`, `swm_np` w `his-wlk-cal`.
- **Przetworzenie:** udziały liczone **z produkcji w Polsce** (suma 14 kodów bez WS); szczytowo-pompowe (WS, magazyn) pomijane w udziałach i w śladzie CO2, zapisywane osobno (do Metodologii). Pasek: kamienny (WK) / brunatny (WB) / gaz i inne (GZ, GK, OO, OD, IN) / OZE. **OZE (decyzja Ani 21.11.2026):** WI, WM, ES, WP, WZ, BM, BG; odpady (OD) nie są OZE.
- **Sprawdzian ręczny (Claude, 21.11.2026):** doba 20.11.2026, 12:00–12:15: WI 2591,804 + WM 582,400 = 3174,204 = `wi`; ES 3853,504 = `pv`. Produkcja 22 755,8 MW; węgiel 53,5%; OZE 33,4%; ślad CO2 554,1 g/kWh – przeliczone niezależnie w Pythonie i w teście (`scripts/karta/testy/pse-2026-11-20-1200.json` – prawdziwe odpowiedzi API).
- **Licencja:** jak wyżej (warunki PSE).
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1 – wiatr (WI+WM) i PV (ES) potwierdzone pośrednio przez Anię (21.11) w his-wlk-cal; węgiel, gaz i pozostałe paliwa – tylko sprawdzian automatyczny, strona raportu na raporty.pse.pl niedostępna (404).

### PSE: moc zainstalowana – paski „Ile pracuje z tego, co mamy” (od 23.11.2026)

- **Co:** „Raport 2025 KSE” („Zestawienie danych ilościowych dotyczących funkcjonowania KSE w 2025 roku”, „Dane operatywne – wielkości brutto*”), **Tabela 1.1 „Struktura mocy zainstalowanej w KSE [MW]”**, kolumna **31.12.2025 r.**
- **Link:** https://www.pse.pl/dane-systemowe/funkcjonowanie-kse/raporty-roczne-z-funkcjonowania-kse-za-rok/raporty-za-rok-2025#t1_1 (strona HTML; tabela przeczytana w całości 23.11.2026).
- **Przypis PSE do „*” (dosłownie):** „Prezentowane wielkości są wyznaczane na podstawie pomiarów zbieranych przez OSP w czasie bieżącego prowadzenia ruchu KSE. Dlatego w niektórych przypadkach mogą one różnić się od ostatecznych danych przedstawianych przez przedsiębiorstwa energetyczne dla celów statystycznych.”
- **Stan na:** 31.12.2025 · **data pobrania:** 23.11.2026
- **Plik w repo:** `scripts/karta/moc-zainstalowana-pse-2025.json` (wartości przepisane ręcznie). `scripts/karta/pobierz.mjs` dopisuje go do `public/data/karta.json` jako `moc_zainstalowana`. Napisy: `src/karta-teksty.js` (`tekstyMocy`), testy: `node --test scripts/karta/testy-panel.mjs`.
- **Wartości (MW, 31.12.2025):** Ogółem **77 331**; Elektrownie zawodowe 40 225; Elektrownie zawodowe wodne 2 431; Elektrownie zawodowe cieplne 37 794, w tym: na węglu kamiennym **23 097**, na węglu brunatnym **8 351**, gazowe **6 346**; Elektrownie wiatrowe i inne odnawialne **37 106**; JWCD 28 124; nJWCD 49 207. Sumy się zgadzają (sprawdza test).
- **Paski (decyzje Ani 23.11.2026):**

  | Pasek | Produkcja (kody PSE z karta.json) | Moc (wiersz Tabeli 1.1) |
  |---|---|---|
  | węgiel kamienny | WK | na węglu kamiennym |
  | węgiel brunatny | WB | na węglu brunatnym |
  | gaz ziemny | GZ | gazowe |
  | wiatr, słońce i inne OZE (kreskowany, „?”) | WI + WM + ES + BM + BG | Elektrownie wiatrowe i inne odnawialne |

  Bez paska: woda (WP, WZ), olej (OO), odpady (OD), inne (IN), gaz z węgla (GK).
- **Czego raport nie rozdziela (nie zgadujemy):**
  - wiatru na lądzie i na morzu, słońca, biomasy – jeden wiersz „wiatrowe i inne odnawialne”. Wiersz „El. wiatrowe” w Tabeli 5.1 tego samego raportu to **moc osiągalna, średnia z porannych szczytów dni roboczych** (10 898,8 MW w 2025) – inna miara, nieużyta;
  - nie wiadomo, czy „inne odnawialne” obejmują mikroinstalacje na dachach ani małe elektrownie wodne spoza zawodowych (na stronie od 27.11.2026: „Raport nie podaje też, czy i jak ta moc obejmuje panele na dachach.” – klucz `karta.niepewnosc`);
  - **woda:** „zawodowe wodne” obejmują **prawdopodobnie** elektrownie szczytowo-pompowe – wniosek, nie opis PSE (w Tabeli 5.1 wodne JWCD: 1 738 MW; GEM: szczytowo-pompowe 1 875 MW), a w produkcji szczytowo-pompowych (WS) nie liczymy → bez paska wody;
  - węgiel i gaz w tabeli to **tylko elektrownie zawodowe** – elektrowni przemysłowych tabela nie wymienia, a czy PSE wlicza je do produkcji WK/GZ w `his-gen-pal-sire` – nie wiadomo;
  - czy „gazowe” obejmują elektrownie na gazie z węgla albo oleju – nie wiadomo (dlatego pasek gazu = tylko GZ).
- **Produkcja większa niż moc z raportu:** pasek pełny (bez procentu ponad 100), liczby bez przycinania, dopisek „więcej niż moc z raportu PSE (stan 31.12.2025) – od tego czasu mogły przybyć nowe elektrownie”.
- **Dopiski na stronie:** moc zainstalowana ≠ moc dostępna (remonty, rezerwa); krótki pasek wiatru i słońca = pogoda albo pora dnia, nie awaria; „?” – brak podziału OZE i niejasne panele na dachach; mapa (GEM) pokazuje tylko większe elektrownie.
- **Porównanie z GEM (zakładka „Skąd”):** patrz sekcja GEM niżej („Sprawdzian prawdy”) – GEM ma 87% węgla, 84% gazu, 86% wody z tej tabeli. Na stronie przy licznikach GEM: „na mapie · bloki od 30 MW (GEM)” (węgiel), „od 20 MW” (gaz), „od 30 MW” (woda, szczytowo-pompowe).
- **Licencja:** jak wyżej (warunki PSE).
- **Poziom weryfikacji:** 1 (tabela przeczytana w całości na stronie PSE; sumy wierszy sprawdzone testem; wartości do porównania przez Anię)

### PSE: saldo wymiany z zagranicą (his-wlk-cal, pola swm_p i swm_np)
<!-- zrodlo: pse-saldo-wymiany -->

- **Co:** `swm_p` – „Krajowe saldo wymiany międzysystemowej (równoległa)”, `swm_np` – „… (nierównoległa)” (EndpointsMap.pdf, przeczytany cały fragment o `his-wlk-cal`).
- **Znak – z opisu PSE, nie z wniosku:** komentarz pod tabelą raportu na https://raporty.pse.pl/report/his-wlk-cal (odczyt 21.11.2026): „For planned cross-border exchange following sign convention was used: '+' represents energy import to Poland, '-' represents energy export from Poland.” Czyli **+ = Polska kupuje, − = Polska sprzedaje**.
- **Wymiana planowa**, nie zmierzona (słowo „planned” w komentarzu PSE). Na stronie: „wymiana planowa”.
- **Przetworzenie:** saldo = `swm_p` + `swm_np`. Sprawdzenie bilansu (informacyjnie, nie blokuje): 20.11.2026 12:00–12:15 produkcja 22 755,8 + saldo 1 225,1 = 23 980,9 MW wobec zapotrzebowania `demand` 23 993,5 MW (różnica 12,6 MW).
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 3 (Ania, 21.11.2026, porównanie z raporty.pse.pl: kwadrans 17:15–17:30 – `swm_p` −791,200, `swm_np` 205,606 zgodne z `karta.json`)

### PSE: zapotrzebowanie (his-wlk-cal, pole demand) – od Etapu C2 (25.11.2026)
<!-- zrodlo: pse-zapotrzebowanie -->

- **Co:** `demand` – „Zapotrzebowanie na moc” / „KSE power demand” (EndpointsMap.pdf, str. 6, plik w `~/Projekty/_dane/karta/pse-endpointsmap-pobrano-2026-11-21.pdf`, odczyt PDFKit 25.11.2026). Ten sam raport i ten sam kwadrans co miks Karty.
- **Używamy w:** `public/data/karta.json` → `bilans.zapotrzebowanie_mw` (`scripts/karta/licz.mjs`); na stronie od Etapu C2: Karta Polski → „Ile pracuje z tego, co mamy” – linijka „Zapotrzebowanie (PSE): … GW · produkcja w Polsce: … GW · wymiana: …” (`src/karta-teksty.js`, `tekstZapotrzebowania`).
- **Jednostka:** MW – **wniosek, nie opis PSE** (PDF nie podaje jednostki): produkcja + szczytowo-pompowe + saldo ≈ `demand` (20.11.2026 12:00–12:15: różnica 12,6 MW; 25.11.2026 06:30–06:45: 38,5 MW).
- **Dlaczego przy wymianie pokazujemy saldo PSE, a nie różnicę zapotrzebowanie − produkcja (decyzja Ani 25.11.2026):** saldo (`swm_p` + `swm_np`) to wartość podana wprost przez PSE (wymiana planowa). Różnica zapotrzebowanie − produkcja nie jest tym samym: produkcja na stronie nie wlicza elektrowni szczytowo-pompowych (WS), a bilans PSE w danym kwadransie nie zamyka się co do MW (powyżej). Tej różnicy nie liczymy i nie wyjaśniamy na stronie.
- **Procenty na stronie** (OZE, węgiel, wiatr i słońce) – zawsze od produkcji w Polsce (`produkcja_mw`), nie od zapotrzebowania.
- **Licencja:** jak wyżej (warunki PSE).
- **Data sprawdzenia:** 25.11.2026
- **Poziom weryfikacji:** 1

### ENTSO-E: znaczenia kodów źródeł (B01–B20)

- **Źródło:** ENTSO-E, „ENTSO-E Code Lists”, wersja 36, wydanie 0 (2015-06-09), lista typów zasobów (B01–B20): https://www.entsoe.eu/Documents/EDI/Library/Core/entso-e-code-list-v36r0.pdf – SHA-256 `46c24a92f04c578594b0c175f295e48c9f1e52de4f151a1403884121dfb624eb`. Nowszych wersji listy nie sprawdzaliśmy.
- **Powiązanie kodów PSE z ENTSO-E:** podaje samo PSE w każdym rekordzie (`alias_sire` ↔ `alias_entsoe`); skrypt sprawdza je przy każdym pobraniu.

| PSE | ENTSO-E | ENTSO-E (oryginał) | Na stronie | Grupa | OZE |
|---|---|---|---|---|---|
| WK | B05 | Fossil Hard coal | węgiel kamienny | kamienny | nie |
| WB | B02 | Fossil Brown coal/Lignite | węgiel brunatny | brunatny | nie |
| GZ | B04 | Fossil Gas | gaz ziemny | gaz i inne | nie |
| GK | B03 | Fossil Coal-derived gas | gaz z węgla | gaz i inne | nie |
| OO | B06 | Fossil Oil | olej | gaz i inne | nie |
| OD | B17 | Waste | odpady | gaz i inne | nie |
| IN | B20 | Other | inne | gaz i inne | nie |
| WI | B19 | Wind Onshore | wiatr na lądzie | OZE | tak |
| WM | B18 | Wind Offshore | wiatr na morzu | OZE | tak |
| ES | B16 | Solar | słońce | OZE | tak |
| WP | B11 | Hydro Run-of-river and poundage | woda przepływowa | OZE | tak |
| WZ | B12 | Hydro Water Reservoir | woda zbiornikowa | OZE | tak |
| BM | B01 | Biomass | biomasa | OZE | tak |
| BG | B15 | Other renewable | inne OZE | OZE | tak |
| WS | B10 | Hydro Pumped Storage | szczytowo-pompowe (magazyn) | pomijane | – |

- **Nieznane:** co dokładnie PSE wlicza do BG („inne OZE”) i IN („inne”) – brak opisu u PSE.
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1

### Nazwy instytucji w objaśnieniach F1 (Etap C2, 25.11.2026)

- **IPCC:** angielska nazwa „Intergovernmental Panel on Climate Change” – z PDF IPCC AR5 Annex III (`~/Projekty/_dane/karta/`, odczyt PDFKit 25.11.2026). Polska nazwa „Międzyrządowy Zespół do spraw Zmian Klimatu (IPCC)” – źródło wskazane przez Anię: Protokół z Kioto, Dz.U. 2005 nr 203 poz. 1684 (**dokumentu Claude nie czytał**).
- **KOBiZE:** „Krajowy Ośrodek Bilansowania i Zarządzania Emisjami (KOBiZE) funkcjonujący w Instytucie Ochrony Środowiska – Państwowym Instytucie Badawczym” – z PDF KOBiZE „Wskaźniki emisyjności … 2024” (`~/Projekty/_dane/karta/`, odczyt PDFKit 25.11.2026). Nazwa angielska na stronie EN – tłumaczenie OSIRIS.

### IPCC AR5: ślad CO2 źródeł prądu (cykl życia)

- **Źródło:** Schlömer S. i in., 2014: Annex III: Technology-specific cost and performance parameters. W: Climate Change 2014: Mitigation of Climate Change. Contribution of Working Group III to the Fifth Assessment Report of the IPCC. Cambridge University Press. **Tabela A.III.2** „Emissions of selected electricity supply technologies (gCO2eq/kWh)”, kolumna „Lifecycle emissions (incl. albedo effect)”, mediana.
- **Link:** https://www.ipcc.ch/site/assets/uploads/2018/02/ipcc_wg3_ar5_annex-iii.pdf – SHA-256 `dec39383e03caf843f833ad8f4b373f72be3b86ada6d826bd172e8955ffe24c2`
- **Wartości (mediana, g CO2eq/kWh):** węgiel PC 820, gaz – cykl kombinowany 490, biomasa dedykowana 230, woda 24, PV na farmach (utility) 48 (decyzja Ani: 48, nie 41 dla dachów), wiatr na lądzie 11, wiatr na morzu 12.
- **Ograniczenia:** wartości dla typowych technologii z literatury, nie dla polskich elektrowni; gaz 490 to blok gazowo-parowy (w Polsce pracują też inne bloki gazowe); węgla brunatnego, oleju, gazu z węgla, odpadów i „innych” tabela nie podaje (założenia niżej).
- **Licencja:** warunków ponownego użycia IPCC nie czytaliśmy; używamy tylko liczb z podaniem źródła.
- **Data sprawdzenia:** 21.11.2026 (tabela przeczytana w całości)
- **Poziom weryfikacji:** 1

### KOBiZE: wskaźniki emisyjności dla energii elektrycznej za 2024 (553 kg/MWh)

- **Dokument:** KOBiZE, „Wskaźniki emisyjności CO2, SO2, NOx, CO i pyłu całkowitego dla energii elektrycznej na podstawie informacji zawartych w Krajowej bazie o emisjach gazów cieplarnianych i innych substancji za 2024 rok”, Warszawa, grudzień 2025 (8 stron, przeczytany w całości).
- **Oryginalny adres:** https://www.kobize.pl/uploads/materialy/materialy_do_pobrania/aktualnosci/2025/142_Wskazniki_emisyjnosci_2025.pdf – 21.11.2026 zwraca stronę HTML zamiast pliku (serwis kobize.pl w przebudowie).
- **Kopia w Internet Archive (12.06.2026, 04:20:33 UTC):** https://web.archive.org/web/20260612042033/https://www.kobize.pl/uploads/materialy/materialy_do_pobrania/aktualnosci/2025/142_Wskazniki_emisyjnosci_2025.pdf
- **SHA-256 pliku:** `d14908ca6c5b73cefa4e5bb14f15288e696b6659d297c84d71539e40b73c1d41` (dwa pobrania 21.11.2026 – zgodne)
- **Wartości:** Tabela 1 – 717 kg CO2/MWh dla energii wyprodukowanej w instalacjach spalania paliw; Tabela 2 – **553 kg CO2/MWh dla odbiorców końcowych**.
- **Co to znaczy (z rozdziałów 1, 4, 5 dokumentu):** tylko emisja **ze spalania** (raporty instalacji do Krajowej bazy, wszystkie paliwa, w tym biomasa), rozłożona na całą energię w kraju (spalanie 123,7 TWh + woda 3,1 TWh + wiatr i inne OZE 42,2 TWh − straty i różnice bilansowe 8,6 TWh = 160,4 TWh). **To nie jest cykl życia** jak w IPCC – liczb OSIRIS i KOBiZE nie porównujemy wprost (zapis do Metodologii).
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1

### KOBiZE: wartości opałowe i wskaźniki emisji CO2 paliw (Tabele 14, 16, 17)

- **Dokument:** KOBiZE, „Wartości opałowe (WO) i wskaźniki emisji CO2 (WE) w roku 2022 do raportowania w ramach Systemu Handlu Uprawnieniami do Emisji za rok 2025”, Warszawa, grudzień 2024 (7 stron, przeczytany w całości).
- **Oryginalny adres:** https://www.kobize.pl/uploads/materialy/materialy_do_pobrania/monitorowanie_raportowanie_weryfikacja_emisji_w_eu_ets/WO_i_WE_do_monitorowania-ETS-2025.pdf – 21.11.2026 zwraca stronę HTML zamiast pliku.
- **Kopia w Internet Archive (16.04.2026, 15:15:11 UTC):** https://web.archive.org/web/20260416151511/https://kobize.pl/uploads/materialy/materialy_do_pobrania/monitorowanie_raportowanie_weryfikacja_emisji_w_eu_ets/WO_i_WE_do_monitorowania-ETS-2025.pdf
- **SHA-256 pliku:** `e25798a0d3999f3fa1bf00c9f61dc82d71913f4bd9ad049d661f3bf4ba056fd3` (dwa pobrania 21.11.2026 – zgodne)
- **Wartości (kg CO2/GJ):** Tabela 17 (średnie krajowe WO): węgiel kamienny **94,84**, węgiel brunatny **110,71**. Tabela 14: olej opałowy **76,86**. Tabela 16 (wartości z wytycznych IPCC 2006): odpady komunalne niebiogeniczne **91,70**, odpady przemysłowe 143,00, gaz koksowniczy 44,40, gaz wielkopiecowy 260,00, biogaz 54,60 (w systemie handlu emisjami biomasy i biogazu się nie wlicza).
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1

### Założenia OSIRIS: ślad CO2 paliw bez wartości w IPCC (zatwierdziła Ania 21.11.2026)

Metoda dla paliw kopalnych: 820 g/kWh (IPCC, węgiel) × (wskaźnik KOBiZE paliwa ÷ 94,84, wskaźnik KOBiZE węgla kamiennego). Zakłada tę samą sprawność elektrowni co dla węgla – to uproszczenie.

| Kod | Paliwo | g CO2/kWh | Jak wyliczone |
|---|---|---|---|
| WB / B02 | węgiel brunatny | **957** | 820 × 110,71 / 94,84 = 957,2 (KOBiZE tab. 17) |
| OO / B06 | olej | **665** | 820 × 76,86 / 94,84 = 664,5 (KOBiZE tab. 14) |
| GK / B03 | gaz z węgla | **820** | jak węgiel kamienny, z którego pochodzi; KOBiZE ma dwa skrajne wskaźniki (koksowniczy 44,40 → 384; wielkopiecowy 260,00 → 2 248), a proporcji nie znamy |
| OD / B17 | odpady | **793** | 820 × 91,70 / 94,84 = 792,9 (KOBiZE tab. 16, odpady komunalne niebiogeniczne); liczone w całości jak paliwo kopalne |
| IN / B20 | inne | **717** | KOBiZE 2024, tab. 1 – średnia dla prądu ze spalania paliw (to emisja bez cyklu życia) |
| BG / B15 | inne OZE | **230** | jak biomasa dedykowana w IPCC (brak wartości dla „innych OZE”) |

- **Waga założeń (20.11.2026, 12:00–12:15):** te paliwa (bez węgla brunatnego) to 4,2% produkcji; skrajne warianty dają 543–570 g/kWh wobec 554 z założeniami (Claude, obliczenie w czacie 21.11.2026).
- **Na stronie:** ślad CO2 zaokrąglony do dziesiątek, z „ok.” (np. „ok. 550 g/kWh”), podpis „szacunek OSIRIS wg IPCC”; dokładna wartość tylko w Metodologii. Średnia ważona produkcją (bez WS), bez prądu kupionego za granicą.
- **Poziom weryfikacji:** 1 (założenie – do potwierdzenia przez Anię)

## NASA GIBS: tło satelitarne Blue Marble

- **Co:** warstwa `BlueMarble_NextGeneration` – „Blue Marble (August 2004)”, „MODIS / NASA Earth Observatory” (metadane: https://gibs.earthdata.nasa.gov/layer-metadata/v1.0/BlueMarble_NextGeneration.json). Warstwa bez wymiaru czasu.
- **Używamy w:** tło mapy (warstwa rastrowa w `src/main.js`). Kafelki pobiera **przeglądarka widza** bezpośrednio z serwera NASA – nie zapisujemy ich u nas (patrz BEZPIECZENSTWO.md).
- **Adres kafelków (WMTS REST, EPSG:3857):** `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg` – szablon z GetCapabilities (https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/wmts.cgi?SERVICE=WMTS&REQUEST=GetCapabilities), punkt dostępu i wzór REST z https://nasa-gibs.github.io/gibs-api-docs/access-basics/. JPEG, 256 px, poziomy 0–8; serwer wysyła `access-control-allow-origin: *`; bez klucza API.
- **Podziękowanie (wymagane przez GIBS, https://nasa-gibs.github.io/gibs-api-docs/, „Data Use Guidance and Acknowledgements”):** „We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).” – w stopce, dosłownie.
- **Warunki użycia:**
  - NASA Images and Media Usage Guidelines (https://www.nasa.gov/nasa-brand-center/images-and-media/): materiały NASA co do zasady nie są chronione prawem autorskim w USA; użycie rzeczowe, które nie sugeruje poparcia NASA, bez potrzeby zgody; NASA należy podać jako źródło; logo NASA („Meatball”, „Worm”, pieczęć) chronione prawem – **nie używamy logo i nie sugerujemy poparcia NASA**.
  - Earthdata Open Data Policy (https://www.earthdata.nasa.gov/engage/open-data-services-software-policies): „ESDS encourages citation and acknowledgment of NASA data and services”.
- **Przetworzenie:** tło przetworzone (przyciemnione) – od 20.11.2026 w MapLibre: `raster-saturation: -0.5`, `raster-brightness-max: 0.7`, `raster-contrast: -0.1` (tryb Dzień), żeby dane mocniej się wyróżniały. Same kafelki NASA są pobierane bez zmian. Informacja także w stopce.
- **Data sprawdzenia:** 19.11.2026
- **Poziom weryfikacji:** 1 (dokumentacja GIBS i wytyczne NASA – przeczytane fragmenty dotyczące dostępu, podziękowania i warunków; kafelek nad Polską pobrany i obejrzany)

## NASA GIBS: tło nocne Black Marble (światła miast)

- **Co:** warstwa `VIIRS_Black_Marble` – „Black Marble (Annual, 2012 & 2016)”, „Suomi NPP / VIIRS via NASA Earth Observatory”, warstwa nieaktualizowana (metadane: https://gibs.earthdata.nasa.gov/layer-metadata/v1.0/VIIRS_Black_Marble.json). Używamy zdjęcia z **2016 r.** (wpisane na stałe w adresie).
- **Co pokazują światła:** to przybliżenie aktywności i oświetlenia (głównie oświetlenia ulic i zabudowy), **a nie pomiar zużycia prądu**. Zdjęcie jest z 2016 r., więc nie pokazuje obecnego stanu.
- **Używamy w:** tło mapy w trybie Noc (domyślny), warstwa rastrowa w `src/main.js`. Kafelki pobiera **przeglądarka widza** bezpośrednio z serwera NASA (patrz BEZPIECZENSTWO.md).
- **Adres kafelków (WMTS REST, EPSG:3857):** `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png` – szablon z GetCapabilities (https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml; wymiar czasu: 2012-01-01 i 2016-01-01, domyślnie 2016-01-01). PNG, 256 px, poziomy 0–8 (poziom 9 zwraca błąd 400 – sprawdzone 20.11.2026); `access-control-allow-origin: *`; bez klucza API.
- **Podpis w stopce:** „Tło nocne: Black Marble (2016), Suomi NPP / VIIRS, NASA Earth Observatory.” Podziękowanie dla GIBS i warunki użycia – jak przy Blue Marble (wpis wyżej).
- **Przetworzenie:** tło przetworzone (odbarwione i przygaszone) – w MapLibre: `raster-saturation: -0.3`, `raster-brightness-max: 0.7` (światła przygaszone o 30% – od 23.11.2026, wariant A, decyzja Ani: pełne światła konkurowały ze znaczkami), `raster-contrast: 0` (tryb Noc); światła miast są mniej żółte, łatwiej odróżnić je od złotych linii. Od 20.11 do 23.11.2026 bez przyciemniania (`brightness-max: 1`) – pomiar 20.11.2026 (Warszawa, Śląsk): przy `brightness-max` 0,75 i 0,85 najjaśniejsze środki miast stawały się szare, zbliżone jasnością do znaczków, i kontrast danych z nimi spadał (np. węgiel na Śląsku 3,38 → 1,84 / 2,38). 23.11.2026 Ania wybrała przygaszenie mimo tego – ważniejsze, żeby światła miast nie zagłuszały znaczków na całej mapie; znaczki nad najjaśniejszymi środkami miast mają przez to niższy kontrast. Same kafelki NASA są pobierane bez zmian. Pod złotymi liniami dodana ciemna obwódka (zmiana naszej warstwy, nie obrazu NASA).
- **Data sprawdzenia:** 20.11.2026
- **Poziom weryfikacji:** 1 (GetCapabilities i metadane GIBS; kafelek nad Polską pobrany i obejrzany; strony produktu Black Marble w NASA Earth Observatory nie czytałam)

### Kopia kafelków Black Marble 2016 dla globusa na stronie tytułowej
<!-- zrodlo: nasa-gibs-kopia-globusa -->

- **Co:** te same kafelki co wyżej (`VIIRS_Black_Marble`, 2016-01-01, PNG 256 px), **tylko przybliżenia 0–3** – wszystkie 85 (1 + 4 + 16 + 64), razem **1 901 156 B** (ok. 1,8 MB). Zapisane **bajt w bajt, bez obróbki**; odbarwienie (`raster-saturation: -0.3`) robi MapLibre przy rysowaniu.
- **Gdzie:** `public/kafelki/black-marble-2016/{z}/{y}/{x}.png`; sumy SHA-256 każdego kafelka i data pobrania: `public/kafelki/black-marble-2016/sumy-sha256.txt`.
- **Jak:** jednorazowo, ręcznie: `node scripts/pobierz-kafelki-globusa.mjs` (pobranie 21.11.2026, sprawdza kod 200, typ `image/png` i nagłówek PNG); sprawdzenie plików z sumami bez sieci: `node scripts/pobierz-kafelki-globusa.mjs --sprawdz` (21.11.2026: 85/85 zgodnych). Skrypt nie działa przy budowaniu.
- **Używamy w:** globus na stronie tytułowej (`src/tytulowa.js`, `maxzoom: 3` – na bardzo wysokich ekranach kafelki z poziomu 3 są powiększane zamiast pobierania poziomu 4 z NASA). **Od 22.11.2026 także mapa /mapa/:** w trybie Noc kopia jest warstwą spodnią, zawsze widoczną (`src/main.js`, źródło `tlo-noc-baza`, `maxzoom: 3`) – pierwszy widok kuli idzie tylko z niej; kafelki NASA GIBS (wpis wyżej) dochodzą na wierzch dopiero od przybliżenia 4. Tryb Dzień (Blue Marble) nadal w całości z NASA. Cloudflare Pages wysyła dla `/kafelki/*` nagłówek `Cache-Control: public, max-age=31536000, immutable` (`public/_headers`).
- **Po co:** serwer NASA wysyła `cache-control: max-age=0, no-store, no-cache` i odpowiada ok. 0,2–0,8 s na kafelek – przy każdym powrocie na stronę tytułową kula była przez chwilę „urwana” (pomiar 21.11.2026). Z kopią: 0 połączeń z NASA na stronie tytułowej, kafelki gotowe w ok. 0,1–0,5 s od wejścia (pomiar 21.11.2026 na wersji zbudowanej, przejście mapa → strona tytułowa).
- **Warunki (przeczytane w całości 21.11.2026):** NASA Earthdata, „Data Use and Citation Guidance”, https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance – treści NASA ESDIS, w tym obrazy, „are generally not copyrighted” i można ich używać m.in. na stronach internetowych; dane z misji prowadzonych przez NASA bez oznaczonej licencji są na licencji CC0 („no restrictions on the use”, z bardzo mocną prośbą o podanie źródła); niechronione prawem autorskim materiały NASA „may be reproduced and distributed without further permission from NASA”; NASA należy podać jako źródło; nie wolno sugerować poparcia NASA ani używać materiałów w sposób wprowadzający w błąd. Strona odsyła do wskazówek GIBS (podziękowanie – wpis o Blue Marble wyżej, w stopce).
- **Podpis:** na stronie tytułowej bez zmian „Tło: NASA Black Marble 2016 (GIBS)”; w stopce podpis Black Marble i podziękowanie dla GIBS – bez zmian. Bez logo NASA, bez sugerowania poparcia.
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1 (warunki przeczytane w całości; kafelek z Europą obejrzany; sumy zgodne)

### Plakat kuli na stronie tytułowej (obraz pochodny od kafelków wyżej)

- **Co:** `public/obrazy/globus-plakat.webp` – nieruchomy obraz naszego globusa (kafelki Black Marble 2016 z kopii wyżej, odbarwienie MapLibre `raster-saturation: -0.3`, atmosfera MapLibre, złoty punkt Polski), widoczny od pierwszej klatki strony, zanim MapLibre i WebGL się uruchomią; potem prawdziwa kula przejmuje go w 0,3 s (`src/tytulowa.js`, `src/tytulowa.css`). WebP 1482 × 1482 px z przezroczystością, jakość 0,9, **92 728 B**, SHA-256 `f134f7b686300460706eeb51254c4ae99d313e8883aebe5bdcf78eead42df527`.
- **Jak powstał (23.11.2026, po obrocie kuli – wariant B, decyzja Ani):** zbudowana strona tytułowa (podgląd 127.0.0.1), okno 1440 × 900 przy gęstości pikseli 2, „ogranicz ruch” (kula stoi w pozycji startowej obrotu: środek widoku 19,4° E, 15,1° N – 37° na południe od Polski); po narysowaniu kuli wycięty z płótna MapLibre kwadrat 1482 px wokół środka (kula 1347 px = 0,6451 wysokości kontenera) i zapisany przez przeglądarkę jako WebP. Żeby płótno dało się odczytać, skrypt startowy przeglądarki (tylko na czas zrzutu, poza repo) włączał `preserveDrawingBuffer`. Narzędzie: agent-browser (Chrome) na komputerze Ani – bez pakietów w projekcie.
- **Wcześniej:** plakat z 21.11.2026 (72 614 B, SHA-256 `be57623d…`) – środek widoku 7,9° S, na kuli głównie Afryka. Zastąpiony 23.11.2026.
- **Zgodność położenia (23.11.2026):** zrzut z samym plakatem i z samą kulą w tej samej chwili – PSNR 34,1 dB (1440 × 900), 36,4 dB (1280 × 720), 36,9 dB (1920 × 1080); dla poprzedniego plakatu było 35,5 / 38,0 / 38,2 dB.
- **Kiedy wygenerować od nowa:** po zmianie środka widoku, wielkości kuli (`zoomKuli` w `src/tytulowa.js`), położenia `#globus` w CSS, kafelków albo wyglądu globusa (odbarwienie, atmosfera, punkt Polski).
- **Warunki i podpis:** jak przy kafelkach wyżej (NASA – bez ograniczeń, podać źródło, bez sugerowania poparcia); podpis „Tło: NASA Black Marble 2016 (GIBS)” bez zmian.
- **Data sprawdzenia:** 23.11.2026
- **Poziom weryfikacji:** 1 (obraz obejrzany; położenie zmierzone na trzech rozmiarach okna)

### Obrazki do udostępniania (og:image) – PL i EN (wariant C z marką SOURCE, od 27.11.2026)

- **Co:** `public/og-obraz-source.png` (strony PL: `/`, `/mapa/`, `/o-nas/`) i `public/og-obraz-source-en.png` (strony EN: `/en/`,
  `/en/map/`, `/en/about/`) – obrazek pokazywany przy udostępnianiu linku. PNG 1200 × 630 px: PL **273 650 B**, SHA-256
  `4543c389bac4a937e3b962503586058f9512e8462b43d694dc76c5dc1989a579`; EN **272 254 B**, SHA-256
  `6756eb6bccae9352f19483080150c812225b0d4d885bb058685a0c5d298c1446`. Adres: klucz `meta.og_obraz`, tekst alternatywny:
  `meta.og_obraz_alt` (PL i EN; od 27.11.2026 także na mapie).
- **Wygląd (wariant C, decyzja Ani 27.11.2026):** po lewej logo SOURCE (30 px – zmniejszone z 44 px, decyzja Ani 27.11.2026; Outfit 300, litera O = złote zaćmienie `#f2c14e` –
  ten sam wzór co `.wm` w `src/style.css`), tytuł „ENERGIA W POLSCE” / „ENERGY IN POLAND” (Inter 300) i podtytuł z opisu
  strony („Skąd Polska bierze prąd i ile on kosztuje – z oficjalnych, publicznych źródeł.” / „Where Poland gets its
  electricity and what it costs – from official, public sources.”); po prawej kula nocą z zaznaczoną Polską
  (`public/obrazy/globus-plakat.webp`); gwiazdy z CSS. **Bez liczb, które się zmieniają** – obrazek nie starzeje się
  wraz z danymi. Twarde spacje po jednoliterowych słowach („i ile”, „z oficjalnych”, „w Polsce”) i przed „–”.
- **Jak powstały (27.11.2026):** osobna strona HTML (nie zrzut strony tytułowej) – źródło poza repo:
  `~/Projekty/osiris-podglad/og-obraz/zrodlo/obraz.html` (z kopiami czcionek Outfit i Inter z projektu i plakatu kuli),
  podana przez prosty serwer plików Pythona (127.0.0.1), zrzut `playwright-core` (Chrome z systemu, bez nowych pakietów),
  okno 1200 × 630, gęstość pikseli 1, adres `obraz.html?w=C&j=pl` / `&j=en`. Warianty A i B (odrzucone) – podgląd w
  `~/Projekty/osiris-podglad/og-obraz/`.
- **Nazwa pliku (27.11.2026):** zmieniona z `og-obraz.png` / `og-obraz-en.png` na `og-obraz-source.png` / `og-obraz-source-en.png` (te same pliki, te same sumy SHA-256) – LinkedIn Post Inspector pokazywał nowy tytuł, ale stary obrazek z OSIRIS, bo trzyma obrazek w pamięci po adresie pliku. Stare pliki usunięte. **Przy następnej zmianie obrazka – znowu nowa nazwa pliku** (np. z datą), z tego samego powodu.
- **Kiedy zrobić od nowa:** po zmianie logo, tytułu, podtytułu (opisu strony) albo plakatu kuli – liczby się nie starzeją.
- **Warunki i podpis:** kula to obraz pochodny od kafelków NASA Black Marble 2016 – warunki jak przy kafelkach wyżej;
  podpis „Tło: NASA Black Marble 2016 (GIBS)” / „Background: NASA Black Marble 2016 (GIBS)” jest na obrazku.
- **Data sprawdzenia:** 27.11.2026 · **Poziom weryfikacji:** 1 (oba obrazy obejrzane; wymiary, rozmiar i SHA-256 sprawdzone)
- **Wcześniej:** obrazki z 23.11.2026 (zrzut strony tytułowej wersji 3: logo OSIRIS, „PRĄD W POLSCE”, liczby z dnia zrzutu; PL 260 636 B, SHA-256 `5647ed3f…`; EN 260 256 B, SHA-256 `f87cc2a7…`) – zastąpione 27.11.2026 wariantem C. Jeszcze wcześniej: polski obrazek z 20.11.2026 (commit 2ac509f) – sposób powstania nie był zapisany; pokazywał starszy wygląd
  strony i datę „ostatnie pobranie: 20.11, 15:50”. Zastąpiony 23.11.2026. Obrazki z 23.11.2026 z dużym napisem OSIRIS
  (PL 275 119 B, SHA-256 `602df1ab…`; EN 276 027 B, SHA-256 `bf80e8ad…`) – zastąpione tego samego dnia wersją 3. Pierwsze obrazki wersji 3 (PL 276 691 B, SHA-256 `56eb2433…`; EN 276 255 B,
  SHA-256 `3cc7b241…`) – jeszcze z kafelkami nad sekcją „Co znajdziesz”; zastąpione tego samego dnia (jeden ekran).

## EMODnet: morskie farmy wiatrowe
<!-- zrodlo: emodnet-farmy -->

- **Co:** EMODnet Human Activities, Energy, Wind Farms – punkty morskich farm wiatrowych (warstwa WFS `emodnet:windfarms`).
- **Używamy w:** `public/data/farmy-baltyk.geojson` (warstwa farm na mapie), pobrany raz przez `scripts/pobierz-farmy.mjs`.
- **Metadane:** https://emodnet.ec.europa.eu/geonetwork/srv/api/records/8201070b-4b0b-4d54-8910-abcea5dce57f
- **Zapytanie:** https://ows.emodnet-humanactivities.eu/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=emodnet:windfarms&outputFormat=application/json&srsName=EPSG:4326&bbox=14.0,53.9,19.8,55.9
- **Wersja danych:** `EMODnet_HA_Energy_WindFarms_20260710` (aktualizacja 10.07.2026; zbiór aktualizowany raz w roku). Twórca danych: CETMAR.
- **Przetworzenie:** z prostokąta 14,0–19,8°E, 53,9–55,9°N wybieramy tylko obiekty z `country = "Poland"` (26 z 33 w dniu sprawdzenia); zostawiamy pola `name` (jako `nazwa`), `status` i `power_mw` (jako `moc_mw`, MW wg opisu zbioru).
- **Licencja:** Creative Commons CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Wymagany podpis wg metadanych: „This data was downloaded from the EMODnet Portal (https://emodnet.ec.europa.eu/en/). The data originator is CETMAR.”
- **Data sprawdzenia:** 18.11.2026
- **Poziom weryfikacji:** 1

### Porównanie z listą MKiŚ

- **Źródło porównania:** Ministerstwo Klimatu i Środowiska, „Obecnie realizowane projekty w Polsce”, https://www.gov.pl/web/morska-energetyka-wiatrowa/obecnie-realizowane-projekty-w-polsce – tabela 19 projektów (7 w I fazie, 12 w II fazie systemu wsparcia), stan: styczeń 2024. Przeczytane w całości 19.11.2026, poziom 1.
- **Wynik:** pole `weryfikacja` w `public/data/farmy-baltyk.geojson`, przypisane według tabeli w `scripts/weryfikacja-farm.mjs` (przyporządkowanie: Ania, 19.11.2026; zgodność nazw z listą sprawdzona przez Claude).
  - **„na liście MKiŚ” (20 rekordów, 18 projektów):** Baltic Power; Baltyk I Phase 1 i Phase 2 (razem 1560 MW = MFW Bałtyk I); Baltica 1, 2, 2+, 3; Baltyk II, III; FEW Baltic II; BC Wind B i C (= BC-Wind, 2 × 250 MW); Baltica IV Offshore wind farm 1 (= Baltica 7, PGE Baltica 4, 990 MW); Baltica V (= Baltica 5, 555 MW); Baltica 9; Energa MFW 1 i 2; Orlen Neptun III i IV (= 14.E.3, 14.E.4); Baltic East (= Orlen Neptun 46.E.1, spółka Orlen Neptun VIII).
  - **„prawdopodobny duplikat”** (oznaczony tylko jeden rekord z pary; punkty 9–11 km od siebie):
    - „Orlen Neptun VIII Offshore wind farm 1” → Baltic East. Powód: Baltic East ma w EMODnet 966 MW, tyle samo co Orlen Neptun 46.E.1 (spółka Orlen Neptun VIII) w PSZW na liście MKiŚ; rekord Orlen Neptun VIII ma w EMODnet 1000 MW. Według Atlasu Morskiego Baltic East „należący do Orlen Neptun” uzyskał wsparcie w aukcji w grudniu 2025 (https://am.gdynia.pl/farmy-wiatrowe-na-baltyku/, stan sierpień 2026, przeczytane w całości 19.11.2026, poziom 1, źródło wtórne). Artykuł nie podaje, że to spółka Orlen Neptun VIII – to wniosek ze zgodności mocy.
    - „B-Wind” → BC Wind Offshore wind farm B; „C-Wind” → BC Wind Offshore wind farm C. Powód: MKiŚ podaje BC-Wind jako 2 × 250 MW (spółka C-Wind Polska sp. z o.o.).
  - **„brak na liście MKiŚ”:** Sharco Duo, Freeboard I, Licence Application No. 76.
  - Baltica 2 i Baltica 2+ (punkty ok. 4 km od siebie) to na liście MKiŚ osobne projekty – bez zmian.
- **Baltica 1+ (1185 MW)** jest na liście MKiŚ, ale nie ma jej w EMODnet (nie ma jej na mapie).
- **Różnice mocy EMODnet vs lista MKiŚ** (w okienku zostaje moc z EMODnet):
  - Baltic Power: EMODnet 1140 MW; MKiŚ: PSZW 1200 MW, decyzja URE 1197 MW.
  - Energa MFW 1: EMODnet 900 MW; MKiŚ 812 MW. Energa MFW 2: EMODnet 800 MW; MKiŚ 896 MW. Wartości wyglądają na zamienione – niepotwierdzone, czy to błąd w EMODnet.
  - Orlen Neptun III i IV: EMODnet po 1200 MW; MKiŚ po 1204 MW.
  - Orlen Neptun VIII: EMODnet 1000 MW; MKiŚ (46.E.1) 966 MW.
- **Wygląd na mapie (od 25.11.2026, wariant C – decyzja Ani):** farmy „na liście MKiŚ” – pełna kropka; „brak na liście MKiŚ” – puste kółko widoczne zawsze, w okienku „weryfikacja: brak w wykazie MKiŚ (stan: styczeń 2024) – do sprawdzenia”; „prawdopodobny duplikat” – puste kółko widoczne dopiero od przybliżenia 9 (osobna warstwa `farmy-duplikaty`), w okienku „weryfikacja: możliwy duplikat: …”. Wartości w pliku danych bez zmian (są kluczami słownika); napisy na stronie – `farmy.pokaz.…` w `src/teksty/`. W każdym okienku farmy linijka źródła „MKiŚ · stan: styczeń 2024”.
- **Wykaz MKiŚ – przeczytany ponownie 25.11.2026 (tabela HTML, liczby do sprawdzenia oczami):** kolumna „Pozwolenie na wznoszenie i wykorzystywanie sztucznych wysp (PSZW) – maksymalna moc zainstalowana”; strona nazywa PSZW „pozwolenia lokalizacyjne”. Orlen Neptun 46.E.1 (Orlen Neptun VIII sp. z o.o.): 966 MW – stąd w okienku Baltic East „966 MW (maks. wg pozwolenia lokalizacyjnego)”.
- **EMODnet – surowe pola farm „brak na liście MKiŚ” (pobrane 25.11.2026):** Sharco Duo, Freeboard I i Licence Application No. 76 mają `status` „Planned”, `notes` puste; żadne pole nie opisuje ich jako wniosków (tylko nazwa „Licence Application No. 76”) – dlatego bez dopisku o wniosku.

### Aukcja URE dla morskich farm wiatrowych (AMFW/1/2025, 17.12.2025)

- **Źródło:** Urząd Regulacji Energetyki, „Offshore: Pierwsza aukcja dla morskich farm wiatrowych rozstrzygnięta”, aktualność 13009, data publikacji 18.12.2025: https://www.ure.gov.pl/pl/urzad/informacje-ogolne/aktualnosci/13009,Offshore-Pierwsza-aukcja-dla-morskich-farm-wiatrowych-rozstrzygnieta.html (wersja PDF z tej samej strony – zgodna).
- **Treść (przeczytane w całości 25.11.2026, HTML i PDF; liczby z tekstu strony – do sprawdzenia oczami):** trzech zwycięzców, łącznie 3,435 GW: „ORLEN Neptun VIII Sp. z o.o. – Morska Farma Wiatrowa Baltic East, o mocy zainstalowanej elektrycznej 900 MW”; „Elektrownia Wiatrowa Baltica 9 Sp. z o.o. – MFW Baltica 9, o mocy zainstalowanej elektrycznej 975 MW”; „MFW Bałtyk I S.A. – MFW Bałtyk I, o mocy zainstalowanej elektrycznej 1560 MW”. Ceny w zwycięskich ofertach: 476,88–492,32 zł/MWh. Pierwsza energia do sieci w ciągu 7 lat od zamknięcia sesji aukcji.
- **Szczegółowe wyniki w BIP URE** (https://bip.ure.gov.pl/bip/odnawialne-zrodla-energ/morskie-farmy-wiatrowe/4847,Ogloszenia-i-wyniki-aukcji.html) – nieczytane.
- **Na mapie:** dopisek „wygrał aukcję URE 17.12.2025” w okienkach Baltic East, Baltica 9 i obu faz Bałtyku I (przy fazach: „cały projekt MFW Bałtyk I: 1560 MW”); Baltic East: „moc: 966 MW (maks. wg pozwolenia lokalizacyjnego) · w aukcji URE: 900 MW”. Linijka źródła „URE · stan: 18.12.2025” z linkiem (`UZUPELNIENIA_FARM` w `src/main.js`).
- **Wniosek potwierdzony:** komunikat URE łączy spółkę ORLEN Neptun VIII z farmą Baltic East – wcześniej (19.11.2026) tylko wniosek ze zgodności mocy.
- **Licencja:** informacja publiczna; podajemy źródło i link.
- **Data sprawdzenia:** 25.11.2026
- **Poziom weryfikacji:** 1

### Uzupełnienie statusu: Baltic Power

- **Dane EMODnet zostają bez zmian** (status „Construction”, 1140 MW). Na stronie (od 25.11.2026): status „w rozruchu – część turbin produkuje” zamiast „w budowie” – **nie „działa”** (brak koncesji na wytwarzanie i eksploatacji komercyjnej; decyzja Ani 25.11.2026). Dopisek w okienku farmy, linijki źródeł z linkami i jedno zdanie w stopce (`UZUPELNIENIA_FARM` w `src/main.js`). Licznik: „23 farmy · 1 w rozruchu, 22 planowane” (legenda i zakładka „Skąd”).
- **Northland Power, raport za III kwartał 2026 (12.11.2026)** – https://northlandpower.com/northland-power-reports-third-quarter-2026-results-value-accretive-growth-updates-and-reaffirms-2026-guidance/ – przeczytany w całości 25.11.2026 (bez tabel finansowych), poziom 1 – źródło inwestora (49% udziałów):
  - „Reached a major milestone at Baltic Power by completing the installation of all 76 turbines, over 70% generating power and the project advancing through commissioning.”
  - „Northland continued to advance construction of the 1.1 GW Baltic Power project in Poland, with all 76 turbines installed and over 70% generating power. The project is advancing through commissioning in the fourth quarter of 2026.”
  - Brak daty eksploatacji komercyjnej i brak informacji o koncesji; przychody opisane jako „pre-completion revenues”.
- **ORLEN, komunikat z 10.07.2026** – https://www.orlen.pl/en/about-the-company/media/press-releases/current/2026/July-2026/a-historic-milestone-the-wind-farm-in-the-baltic-sea-delivers-first-power-to-the-polish-grid – przeczytany w całości 25.11.2026, poziom 1 – źródło inwestora (51% udziałów):
  - „Electricity generated by the Baltic Power offshore wind farm has entered Poland’s national power grid today. […] 54 of 76 turbines have already been installed offshore, with the first now generating electricity.”
  - „Achieving the First Power milestone means that the first turbine has started generating electricity and that the wind farm is entering the phased commissioning process.” Koncesja URE – „the final step”, po zakończeniu budowy.
- **Northland Power, komunikat z 10.07.2026** – https://northlandpower.com/northlands-baltic-power-reaches-first-power-delivering-first-offshore-wind-electricity-to-polands-grid/ – przeczytany w całości 25.11.2026, poziom 1: „has achieved first power, delivering the first electricity ever generated from offshore wind to Poland’s national grid”; „1.1-gigawatt”, „owned 49% by Northland and 51% by ORLEN”.
- **balticpower.pl (przeczytane w całości 20.11.2026, poziom 1):**
  - Komunikat z 10.07.2026, https://balticpower.pl/aktualnosci/morska-farma-wiatrowa-baltic-power-po-raz-pierwszy-wyprodukowa%C5%82a-i-dostarczy%C5%82a-energi%C4%99-z-morza-dla-polskiej-sieci-energetycznej/ – „Odbiór energii na stacji w gminie Choczewo potwierdziły Polskie Sieci Energetyczne”.
  - Komunikat z 7.10.2026, https://balticpower.pl/news/baltic-power-project-completes-installation-of-all-76-turbines-the-first-polish-offshore-wind-farm-in-poland-enters-the-final-stage-before-commercial-operations/ – „installation of the last, 76th turbine”; elektrownia „does not yet hold a generation license”; brak daty eksploatacji komercyjnej. To najnowsza informacja o koncesji, jaką mamy – na stronie z datą 7.10.2026.
- **Moc:** 76 × 15 MW = 1140 MW (= EMODnet); ORLEN podaje „approximately 1.2 GW”, Northland „1.1 GW”.

## Global Energy Monitor: lądowe farmy wiatrowe (i wyciąg innych źródeł prądu)

- **Co:** Global Integrated Power Tracker, September 2026 release (plik „Global Integrated Power September 2026 V2.xlsx”, arkusz „Power facilities”), https://globalenergymonitor.org/projects/global-integrated-power-tracker
- **Atrybucja (zalecana przez GEM, dosłownie):** „Global Energy Monitor, Global Integrated Power Tracker, September 2026 release.”
- **Licencja:** CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ (wg arkusza About). Zmodyfikowane: wyciąg.
- **Dane wiatrowe są starsze niż wydanie:** według arkusza About wydanie z września 2026 zawiera dane wiatrowe z **Global Wind Power Tracker z lutego 2026** („The second update in February 2026 incorporated the latest release of the Global Solar Plant Tracker and Global Wind Plant Tracker”).
- **Surowy plik nie jest w repo** (`.gitignore`: `*.xlsx`, `Global Integrated Power*`). Wyciąg robi jednorazowo `scripts/wyciag-gem.py` (Python bez dodatkowych pakietów), wynik: `public/data/zrodla-gem.geojson` – 699 punktów (jeden punkt = jedna faza/blok), pola: typ, technologia, nazwa, faza, moc, status, rok uruchomienia, dokładność lokalizacji, identyfikatory GEM, link GEM.wiki, właściciel (od 10.12.2026).
- **Wykluczenia:**
  - fotowoltaika (typ „utility-scale solar”, 4778 wierszy dla Polski) – cała (od 2.01.2027 działające farmy od 10 MW są w osobnym pliku – wpis „Farmy fotowoltaiczne od 10 MW” niżej);
  - wiersze z oznaczeniem TransitionZero („TZ:” w kolumnie „Other IDs (unit/phase)”; arkusz About nazywa je „TZ ID”) – wg About pochodzą z TransitionZero Solar Asset Mapper na licencji **CC BY-NC 4.0**. Dla Polski: 2 wiersze, oba fotowoltaika. Skrypt wyklucza je dla każdego typu i wypisuje ich liczbę.
- **Próg:** GEM obejmuje farmy wiatrowe **≥10 MW** („≥1MW data are provided for some countries when the data were readily available” – dla Polski najmniejsza działająca ma dokładnie 10 MW). **Kropki na mapie to tylko duże farmy** – mniejsze farmy i pojedyncze turbiny nie są pokazane.
- **Na mapie:** tylko wiatr lądowy (`Onshore`) o statusie „operating” (pełna zielona kropka, 260 wierszy, 233 lokalizacje) i „construction” (pierścień z kropką, 7 wierszy, 313 MW). Nie pokazujemy: planowanych (pre-construction, announced), wstrzymanych ani anulowanych. Farmy morskie z GEM (28 wierszy) nie są pokazywane – morskie są z EMODnet.
- **Dokładność lokalizacji:** wg About „approximate” = najbliższa miejscowość lub inne informacje, „exact” = widoczne na mapie lub podane w źródłach. Działające lądowe: 129 exact, 131 approximate – informacja w okienku farmy.
- **Sprawdzian prawdy (moc działających farm lądowych):** wyciąg: **8 962,5 MW** (260 wierszy). Porównanie z mocą zainstalowaną wg PSE: liczba **11,16 GW (czerwiec 2026) – do potwierdzenia**: nie znaleziono oficjalnego dokumentu PSE z tą wartością (20.11.2026 sprawdzone: strony raportów miesięcznych KSE i „Informacje o zasobach wytwórczych KSE” na pse.pl nie pokazują plików za 2026). Źródło wtórne (gramwzielone.pl, wyniki wyszukiwania, nieprzeczytane w całości) cytuje PSE: 11 191 MW na 1.06.2026 – też do potwierdzenia. Liczba PSE **nie trafia na stronę**, dopóki nie będzie oficjalnego źródła.
  - Możliwe przyczyny różnicy (ok. 2,2 GW, niezmierzone): próg 10 MW w GEM (mniejsze farmy i pojedyncze turbiny poza danymi); dane wiatrowe GEM z lutego 2026, a stan PSE z czerwca 2026 (farmy oddane w tym czasie mogą być w GEM jako „construction” albo nie być wcale).
- **Właściciel (pole `wlasciciel`, od 10.12.2026 – etap D2, decyzje Ani 10.12.2026):**
  - kolumna „Owner(s)” arkusza „Power facilities”, **stan według wydania GEM z września 2026** (może być nieaktualny); zapis dosłownie jak w GEM, bez tłumaczenia i bez poprawiania, z udziałami w nawiasach, kilku właścicieli rozdzielonych „; ”;
  - definicja z arkusza About (dosłownie): „The company that directly owns the project (as in, the lowest-level identified owner in the chain of ownership) If percent ownership is known format is CompanyA [X%]; CompanyB [Y%]”. Kolumn „Parent(s)” i „Operator(s)” nie bierzemy;
  - licencja: ta sama co cały arkusz – **CC BY 4.0** wg About (kolumna nie ma osobnej licencji); wiersze TransitionZero (CC BY-NC 4.0) są wykluczone w całości, więc nie ma od nich żadnego właściciela;
  - prywatność: wpis zastępczy „unknown” i **spółka cywilna** („s.c.”/„SC”) – pomijane jak osoba prywatna (puste pole albo tylko pozostali współwłaściciele; 10.12.2026: po 2 takie części, w 4 farmach lądowych z kilkoma właścicielami – tam udziały pozostałych nie sumują się do 100%). Nazwy bez formy spółki sprawdzone ręcznie 10.12.2026 (14 – firmy, fundusze, konsorcja; osób prywatnych 0) – lista w `scripts/wyciag-gem.py` (`SPRAWDZONE_BEZ_FORMY`); nowa taka nazwa zatrzymuje wyciąg przed zapisem pliku;
  - liczby (10.12.2026): właściciel w 653 z 699 punktów; działające elektrownie (węgiel, gaz i olej, woda, szczytowo-pompowe): 166 z 167; działające farmy lądowe: 235 z 260; farmy lądowe w budowie: 7 z 7;
  - kontrola ponownego wyciągu: 699 punktów, metadane i wszystkie dotychczasowe pola identyczne ze starym plikiem (0 różnic), nowe tylko `wlasciciel`; plik 297 283 → 328 126 B (+10,4%), po kompresji gzip +4,1 KB;
  - test: `scripts/testy-gem.mjs` (w `npm run sprawdz`); na stronie pole jeszcze nie jest pokazywane (okienko elektrowni – etap D3).
  - znacznik niepełnego właściciela (D3, decyzja Ani 10.12.2026): gdy reguła prywatności usuwa tylko część właścicieli, skrypt dopisuje pole `wlasciciel_niepelny: true` (tylko wtedy; 10.12.2026: 4 rekordy – Golice, Orla faza 1 i 2, Poniec II), a okienko pokazuje „pozostali właściciele – brak danych” / „other owners – no data”; bez reguły sumy udziałów (GEM nie zawsze podaje udziały). Kontrola: 699 punktów, 0 różnic poza nowym polem.
- **Data sprawdzenia:** 20.11.2026; pole właściciela: 10.12.2026
- **Poziom weryfikacji:** 1 (arkusz About przeczytany w całości; wyciąg sprawdzony liczbowo: 8 962,5 MW działających farm lądowych zgodne z analizą pliku źródłowego); pole właściciela – także 1 (ten sam plik, decyzja Ani 10.12.2026)

### Elektrownie działające: węgiel, gaz i olej, woda (od 20.11.2026)

- **Co na mapie:** z tego samego wyciągu (`public/data/zrodla-gem.geojson`, od 20.11.2026 z polem `paliwo` = kolumna „Fuel (combustion only)”) – tylko status „operating”, typy `coal`, `oil/gas`, `hydropower`. Bloki zsumowane w przeglądarce do jednej lokalizacji (`gem_location_id`) i rodzaju. Szczytowo-pompowe: technologia GEM „pumped storage”. Nie pokazujemy: bloków w budowie (np. gaz: 11 bloków, 4951 MW), biomasy, planowanych, wycofanych.
- **Liczby na mapie:** węgiel 40 elektrowni / 129 bloków / 27 262 MW; gaz i olej 23 / 30 / 5 326 MW; woda 2 / 2 / 226 MW; szczytowo-pompowe 6 / 6 / 1 875 MW.
- **Rodzaj węgla (pole Fuel):** „coal: bituminous” → węgiel kamienny (95 bloków, 18 115,5 MW), „coal: lignite” → węgiel brunatny (21 bloków, 8 527 MW), „coal: unknown” → rodzaj nieznany (13 bloków, 619,5 MW).
- **Progi GEM – dosłownie z arkusza About (tabela „Power Trackers | Latest release | Summary Tables include capacity above specified thresholds”):**
  - „Coal | 46204 | ≥30 megawatts (MW) or larger within the following parameters: all operating/mothballed units; all units retired since 2000; and all units proposed since 2010.”
  - „Oil and gas | 46235 | ≥50MW; ≥20MW in the European Union and the United Kingdom”
  - „Hydropower | 46082 | ≥30MW (≥10MW data are provided for some countries when the data were readily available.)”
  - Liczby 46204, 46235, 46082 to daty w formacie Excela (liczone od 46023 = styczeń 2026 w changelogu About): 46204 = lipiec 2026 (węgiel), 46235 = sierpień 2026 (gaz i olej), 46082 = marzec 2026 (woda).
  - Uwaga: w danych jest elektrownia gazowa o łącznej mocy 8,5 MW – poniżej progu 20 MW (GEM czasem podaje mniejsze obiekty).
- **Sprawdzian prawdy – porównanie z oficjalnymi danymi PSE:** „Raport 2025 KSE”, Tabela 1.1 „Struktura mocy zainstalowanej w KSE [MW]”, stan 31.12.2025, „Dane operatywne – wielkości brutto”, https://www.pse.pl/dane-systemowe/funkcjonowanie-kse/raporty-roczne-z-funkcjonowania-kse-za-rok/raporty-za-rok-2025 (tabela przeczytana w surowej treści strony 20.11.2026):

  | Rodzaj | GEM (działające) | PSE 31.12.2025 | GEM / PSE |
  |---|---|---|---|
  | węgiel kamienny | 18 115,5 MW (+ 619,5 MW „nieznany”) | 23 097 MW | 78% (81% z „nieznanym”) |
  | węgiel brunatny | 8 527 MW | 8 351 MW | 102% |
  | węgiel razem | 27 262 MW | 31 448 MW | 87% |
  | gaz (GEM: gaz i olej) | 5 326 MW | 6 346 MW („gazowe”) | 84% |
  | woda (GEM: wodne + szczytowo-pompowe) | 2 101 MW | 2 431 MW („Elektrownie zawodowe wodne”) | 86% |

  Możliwe przyczyny różnic (niezmierzone): progi GEM (węgiel od 30 MW, gaz od 20 MW w UE, woda od 30 MW – mniejsze bloki poza danymi); różne daty (PSE: 31.12.2025, GEM: marzec–sierpień 2026 – bloki wyłączone lub oddane w tym czasie); różne definicje (PSE dzieli na elektrownie zawodowe i „wiatrowe i inne odnawialne”, GEM ma też elektrownie przemysłowe; GEM „oil/gas” obejmuje gaz koksowniczy i olej); bloki przestawione na biomasę są w GEM jako bioenergia; PSE podaje wartości brutto. Węgiel brunatny w GEM o 2% więcej niż w PSE – niewyjaśnione.
  - Liczby porównania są tylko tutaj – na stronie ich nie ma (na stronie tylko moc poszczególnych elektrowni z GEM).

### Farmy fotowoltaiczne od 10 MW (etap F1, od 2.01.2027)

- **Co:** ten sam plik GEM („Global Integrated Power September 2026 V2.xlsx”, arkusz „Power facilities”), typ „utility-scale solar”, tylko Polska, status „operating”, od 10 MW (decyzje Ani 2.01.2027). Wyciąg: `scripts/wyciag-pv.py` → `public/data/farmy-pv.geojson` (pola: nazwa, moc, rodzaj mocy, rok, dokładność lokalizacji, identyfikatory, link GEM.wiki). Kod: `src/farmy-pv.js`, test: `scripts/testy-pv.mjs`.
- **Atrybucja i licencja:** jak wyżej – „Global Energy Monitor, Global Integrated Power Tracker, September 2026 release.”, CC BY 4.0, zmodyfikowane (wyciąg). 2 wiersze TransitionZero („TZ:”, CC BY-NC 4.0) wykluczone.
- **Data danych o słońcu:** luty 2026 – arkusz About, tabela progów: „Utility-scale solar | 46054” (46054 = luty 2026).
- **Próg GEM (About, dosłownie):** „≥1MW for operating projects; announced, pre-construction, construction, and shelved projects with capacities greater than 20 MW.”
- **Liczby (2.01.2027):** działające w GEM (od 1 MW): **4742 farmy, 8 896,6 MW**; od 10 MW, na mapie: **98 farm, 2 690,5 MW** (ok. 30% mocy). Wszystkie statusy bez „TZ:”: 4776 wierszy, 11 835,0 MW.
- **Rodzaj mocy (kolumna „Capacity rating (solar only)”):** z 98 farm 16 w MWp/dc, 2 w MWac, 80 „unknown”. About: „Capacity may be reported as the DC / peak value the arrays could provide or as the AC value of what will be tied into the grid. This is often not specified”. Suma łączy więc różne miary – na stronie „?” przy liczniku i zdanie w stopce.
- **Lokalizacja:** 78 z 98 „approximate”, 20 „exact”. 26 farm stoi w 10 grupach o identycznych współrzędnych (razem 82 miejsca) – jeden znaczek, w okienku lista z dopiskiem „te same współrzędne w GEM”. Czy to części jednej farmy – GEM nie podaje. Obrysów z OpenStreetMap nie używamy (osobny krok później).
- **Czego nie pokazujemy:** właściciela (decyzja Ani 2.01.2027), mniejszych farm, planowanych i w budowie, paneli na dachach (liczba prosumentów to osobna informacja – wpis „Moc paneli fotowoltaicznych prosumentów”; nie sumujemy).
- **Data sprawdzenia:** 2.01.2027
- **Poziom weryfikacji:** 1

## OpenStreetMap: linie najwyższych napięć 220/400 kV
<!-- zrodlo: osm-linie-nn -->

- **Co:** linie elektroenergetyczne `power=line` z napięciem 220 kV lub 400 kV (tag `voltage` zawiera `220000` lub `400000`) w granicach Polski.
- **Używamy w:** `public/data/linie-nn.geojson` (warstwa linii na mapie), pobrany raz przez `scripts/pobierz-linie.mjs`.
- **Plik z danymi `public/data/linie-nn.geojson` jest na licencji ODbL** (© OpenStreetMap contributors), bo powstał z danych OSM.
- **Zapytanie:** Overpass API, https://overpass-api.de/api/interpreter; treść zapytania w `scripts/pobierz-linie.mjs`.
- **Stan danych:** OSM z 19.11.2026, 10:15:41 UTC (`timestamp_osm_base`); 2635 odcinków (way): 1351 z 400 kV, 1284 z 220 kV.
- **Przetworzenie:** każdy odcinek (way) zapisany jako LineString; zostawiamy tylko `name` (jako `nazwa`) i `napiecie`: 400, jeśli wśród napięć jest 400 kV, w przeciwnym razie 220 (odcinki na wspólnych słupach z kilkoma napięciami liczone jako 400 kV). Pominięte: inne napięcia, np. HVDC SwePol 450 kV; kable `power=cable` nie były pobierane.
- **Uwaga:** odcinki przechodzące przez granicę mają pełną geometrię, także poza Polską. Dane OSM są tworzone przez społeczność – nie są danymi PSE (sprawdzian prawdy: osobny krok).
- **Licencja:** Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/. Wymagania wg https://www.openstreetmap.org/copyright: podpis „© OpenStreetMap contributors”, jasna informacja o ODbL (link do strony copyright); przy udostępnianiu danych w postaci pliku – nazwa i link do licencji; utwory pochodne tylko na tej samej licencji. Szczegółowe wytyczne OSMF (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) – nieprzeczytane.
- **Data sprawdzenia:** 19.11.2026
- **Poziom weryfikacji:** 1

### Sprawdzian prawdy

- **Porównanie wizualne z PSE** – poziom 3 (Ania, 19.11.2026). Mapa porównana na oko ze schematem PSE „Plan istniejącej sieci przesyłowej najwyższych napięć” (pse.pl, strona „istniejąca”, 19.11.2026): https://www.pse.pl/obszary-dzialalnosci/krajowy-system-elektroenergetyczny/plan-sieci-elektroenergetycznej-najwyzszych-napiec/istniejaca
  - Zgodne główne korytarze: wybrzeże (Słupsk, Żarnowiec, Gdańsk, Dunowo), Litwa (Ełk–Alytus), Niemcy (Krajnik–Vierraden, Mikułowa–Hagenwerder), Słowacja (Krosno–Lemešany), połączenia na wschodzie, gęsta sieć na Śląsku.
  - SwePol (DC) celowo pominięty.
- **Porównanie długości w km** – jeszcze nie zrobione (OSM daje długość tras, PSE prawdopodobnie długość torów; potrzebne źródło PSE).

## PSE: dostępność mocy przyłączeniowej (wolne moce dla odbiorców i dla źródeł)
<!-- zrodlo: pse-moce-przylaczeniowe -->

- **Co:** dokument PSE S.A. „Informacja o dostępności mocy przyłączeniowej do sieci przesyłowej” (Departament Rozwoju Systemu), obowiązek z art. 7 ust. 8l Prawa energetycznego. Rozdział 2: moc dla nowych źródeł (obszary, podobszary, grupy, stacje; kolumny 2026/2031, krok 1/krok 2 – PSE wskazuje do publikacji krok 2). Rozdział 5: moc dla odbiorców w 25 stacjach **planowanych** (dwie tabele: 14 stacji „dedykowanych dla zasilania nowych odbiorców” i 11 stacji budowanych z innych powodów, które „mogą również służyć do zasilania obiektów odbiorczych”). Dla stacji istniejących PSE podaje 0 MW.
- **Używamy w:** `public/data/moce-pse.json` (warstwa „Wolna moc dla odbiorców” i panel na mapie, `src/moce.js`), tworzony przez `scripts/pse-moce/robot.mjs` (odczyt PDF: `slowa-pdf.js` – wbudowany w macOS PDFKit, `parsuj.mjs`; sprawdzian prawdy: `sprawdz.mjs`; testy: `node --test scripts/pse-moce/testy.mjs`).
- **Link:** strona https://www.pse.pl/obszary-dzialalnosci/krajowy-system-elektroenergetyczny/informacja-o-dostepnosci-mocy-przylaczeniowej, PDF https://www.pse.pl/documents/20182/51490/informacja_o_dostepnosci_mocy_przylaczeniowej_do_sieci_przesylowej.pdf/81835e70-c6bb-4ed1-8154-1959a45b44f1
- **Stan danych:** 30.11.2026 (wydanie przyjęte przez Robota OSIRIS 3.12.2026, commit 18d2042). Plik: Last-Modified 01.12.2026 14:51 GMT, SHA-256 `a511c4fb579219ca7df1e27ac9f1a9396b6d31f914e2cd0f4b11f163d182a7e1`, pobrany 3.12.2026. Wartości wszystkich 25 stacji dla odbiorców (tabela, lp, opis, MW) – bez zmian wobec wydania 31.10.2026 – według porównania moce-pse.json przed i po przyjęciu przez Robota (commit 18d2042). Poprzednie wydanie: stan na 31.10.2026 („STAN NA 31 PAŹDZIERNIKA 2026 ROKU”, str. 1), Last-Modified 04.11.2026 14:04 GMT, 1 120 807 B, SHA-256 `e3612af437f862d071f299ff795081d4af15c2eb34b22dc5819e1ff8dd272555`; surowy PDF – poza repo (`~/Projekty/_dane/pse/`).
- **Aktualizacja:** dokument: „co najmniej raz na miesiąc” (str. 3); strona www PSE podaje „co najmniej raz na kwartał” – niespójność u źródła. U nas: Robot OSIRIS (`.github/workflows/robot-osiris-pse.yml`) **co tydzień w środę o 05:17 UTC** (06:17 zimą, 07:17 latem czasu polskiego; od 21.11.2026), od 25.11.2026 także w czwartek o 05:47 UTC (zapas), i ręcznie – porównanie SHA-256; nowe dane tylko przez PR do akceptacji Ani, problem – issue. Wykaz rozdzielni (wpis niżej) robot jeszcze nie sprawdza – na liście „Do zrobienia” w BEZPIECZENSTWO.md.
- **Przetworzenie:** wyciąg tabel z rozdziałów 2 i 5 (wartości bez zmian, MW); nazwy stacji jak w PSE (kod + opis). Mocy różnych stacji nie sumujemy (PSE, str. 13: moc jednej stacji wpływa na moc stacji sąsiednich). Moc dla źródeł na mapie tylko jako jedno zdanie (wiersz „POLSKA”, krok 2). Jednostka w tabelach odbiorców nie jest podana w nagłówku – przyjmujemy MW z kontekstu (do potwierdzenia u PSE).
- **Zastrzeżenia PSE (dosłownie, wybór):** „Dostępne moce przyłączeniowe wyznaczone w kroku 2 uznać należy za prawdopodobne i przewidziane są do publikacji.”; „Dostępne moce przyłączeniowe odbiorcze podano dla roku 2031, ale należy zaznaczyć, że niektóre z nowych stacji planowane są do budowy w terminie późniejszym niż rok 2031.”; „Trasy linii oraz lokalizacje stacji należy traktować poglądowo”. W dokumencie nie pada słowo „szacunkowe” – „szacunek operatora” w okienku to nasze określenie.
- **Licencja:** w dokumencie brak jawnej licencji. Plik leży na www.pse.pl – prawdopodobnie obejmują go warunki ponownego wykorzystywania informacji z www.pse.pl (źródło, data pobrania, informacja o przetworzeniu, bez logo PSE – patrz wpis „PSE: produkcja z wiatru”). **Status do potwierdzenia.**
- **Data sprawdzenia:** 9.12.2026
- **Poziom weryfikacji:** 3 – wydanie 30.11.2026: Ania 9.12.2026 porównała w PDF EPK (1000 MW, s. 12, tabela 1, lp. 7) i MAO (500 MW, s. 13, tabela 2, lp. 11) z `moce-pse.json` – zgodne. Wydanie 31.10.2026: Ania porównała wycinki PDF (`~/Projekty/_dane/pse/kontrola/`: POLSKA, Ostrów, EPK, DZO, CPK) z `moce-pse.json`: zgodne (21.11.2026). Wcześniej poziom 2 (21.11.2026). Pierwszy odczyt: położenia słów z PDFKit (`slowa-pdf.js` + `parsuj.mjs`), porównany przez Claude z obrazami stron 5–8 i 12–13. Drugi odczyt inną metodą: zwykły tekst stron z PDFKit (`page.string`, kolejność strumienia tekstu, osobny skrypt bez parsera) dla wiersza POLSKA i wszystkich 25 stacji z mocą dla odbiorców – 26/26 zgodnych, 0 różnic. Zastrzeżenie: obie metody korzystają z tej samej biblioteki (PDFKit w macOS), różni je sposób odczytu.

### Nazwy do szukania stacji PSE – uzupełnienie SOURCE, nie dane PSE (od 27.11.2026)

- **Co:** dla każdej z 25 stacji z mocą dla odbiorców – nazwa miejscowości **w mianowniku**, tylko do pola „Szukaj stacji po nazwie” w zakładce „Gdzie” (narzędzia „Gdzie”, `src/gdzie-narzedzia.js`). PSE podaje opisy w dopełniaczu („stacja w rejonie Kutna”), więc wpis „kutno” bez tego uzupełnienia nic by nie znalazł. Plik: `public/data/pse-szukanie.json` (osobno od `moce-pse.json`, którego Robot OSIRIS nie może nadpisać tym uzupełnieniem). Decyzja Ani 27.11.2026.
- **Zasady:** na stronie opis PSE zostaje dosłownie – nazwy z tego pliku nie są nigdzie pokazywane; tylko nazwy, które stoją w opisie PSE (bez dopisywania innych miejsc, np. przy „Pomorza Zachodniego” – żadnego miasta; wyjątek – rozwinięcie „Trójmiasto”, niżej); nazwy w nawiasach z opisu PSE – też. Szukanie obejmuje opis PSE i te nazwy (bez wielkości liter i polskich znaków).
- **Pary (opis PSE → nazwy do szukania):**

  | Kod | Opis PSE (dosłownie) | Nazwy do szukania (SOURCE) |
  |---|---|---|
  | NOR | Norki | Norki |
  | WIG | stacja Wigry | Wigry |
  | WYP | stacja w rejonie Warszawy (Wypędy) | Warszawa, Wypędy |
  | MKA | stacja w rejonie Legnicy | Legnica |
  | REM | stacja w rejonie Warszawy | Warszawa |
  | SWR | stacja w rejonie Warszawy | Warszawa |
  | EPK | stacja w rejonie Stalowej Woli | Stalowa Wola |
  | LWN | stacja w rejonie Opola | Opole |
  | WRS | stacja w rejonie Opola (Wrzoski) | Opole, Wrzoski |
  | KUZ | stacja w rejonie Złoczewa | Złoczew |
  | ZER | stacja w rejonie Poznania | Poznań |
  | GNA | stacja w rejonie Konina | Konin |
  | DSC | stacja w rejonie Trójmiasta | Trójmiasto, Gdańsk, Gdynia, Sopot* |
  | DZO | stacja w rejonie Torunia | Toruń |
  | CPK | stacja w rejonie Portu Polska | Port Polska |
  | DMO | stacja Stryków (Dmosin) | Stryków, Dmosin |
  | WTN | stacja w rejonie Kutna | Kutno |
  | MAK | stacja Jarosław | Jarosław |
  | ZGN | stacja Żagań (Marszów) | Żagań, Marszów |
  | POM | stacja Pomorzany | Pomorzany |
  | PBO | stacja Podborze | Podborze |
  | PSC | stacja w rejonie Poznania | Poznań |
  | SBO | stacja na terenie Pomorza Zachodniego | Pomorze Zachodnie |
  | EJ1 | stacja Biebrowo (elektrownia jądrowa) | Biebrowo |
  | MAO | stacja w rejonie Włocławka | Włocławek |

  \* Gdańsk, Gdynia, Sopot – **rozwinięcie nazwy „Trójmiasto”** (decyzja Ani 27.11.2026), nie informacja PSE o położeniu stacji (PSE podaje tylko „w rejonie Trójmiasta”).

- **Na stronie (podsumowanie):** bez kodów stacji (decyzja Ani 27.11.2026) – „PSE – stacja w rejonie Kutna ↓”; kilka stacji – opisy bez powtarzanego „stacja”, ten sam opis raz z liczbą: „PSE – stacje: w rejonie Warszawy (Wypędy), w rejonie Warszawy (2 stacje) ↓”.
- **Sprawdzian:** `scripts/testy-wyszukiwarka.mjs` – każdy kod z `moce-pse.json` ma wpis, opis zgadza się z danymi PSE (nowa stacja od Robota OSIRIS → czerwono, dopisać nazwę i pokazać Ani).
- **Licencja:** nie dotyczy (opracowanie SOURCE). **Data:** 27.11.2026 · **Poziom weryfikacji:** 3 (Ania 27.11.2026 porównała 25 par z opisami PSE – zgodne; rozwinięcie „Trójmiasto” – jej decyzja).

### PSE: wykaz rozdzielni bez możliwości przyłączenia (uwaga przy stacjach z mocą dla odbiorców)
<!-- zrodlo: pse-wykaz-rozdzielni -->

- **Co:** „Wykaz rozdzielni na stacjach bez możliwości przyłączenia nowych obiektów” (XLSX), arkusz „Lista zajętych rozdzielni”, „Stan na dzień 4.02.2026 r.”. Trzy listy, w każdym wierszu „Liczba dostępnych miejsc przyłączenia” = 0: (1) 37 rozdzielni istniejących stacji – „Wnioski będą rozpatrywane poprzez wydanie odmowy określenia warunków przyłączenia ze względu na brak warunków technicznych i ekonomicznych, bez weryfikacji złożonego wniosku.”; (2) 6 planowanych rozdzielni, „których PSE S.A. nie będą właścicielem, lub ich realizacja nie została jeszcze przesądzona”; (3) 24 planowane rozdzielnie, „których realizacja została uwzględniona warunkowo” – dla (2) i (3): „Wnioski złożone do tych rozdzielni pozostaną bez weryfikacji i bez rozpatrzenia”.
- **Używamy w:** `public/data/rozdzielnie-pse.json` (wyciąg: `scripts/pse-moce/rozdzielnie.mjs`, bez pakietów – XLSX czytany wbudowanym zlib). Na mapie: 16 z 25 stacji z mocą dla odbiorców jest na listach 2 i 3, ale wykaz wymienia różne rozdzielnie, więc rozróżniamy (decyzja Ani 21.11.2026, reguła w `src/wykaz-rozdzielni.js`, pilnowana testem):
  - **11 stacji z rozdzielnią 220 lub 400 kV w wykazie** (DZO, EPK, GNA, KUZ, LWN, MAO, REM, SBO, SWR, WRS, ZER – wszystkie z 400 kV, niektóre także 110/220 kV): pusty sześciokąt, w okienku „wnioski o przyłączenie do tej stacji obecnie pozostają bez rozpatrzenia”.
  - **5 stacji tylko z rozdzielnią 110 kV w wykazie** (DMO, EJ1 – w wykazie „BEB (EJ1)”, MKA, PBO, PSC; lista 2): pełny sześciokąt, w okienku zawężone zdanie „wnioski do rozdzielni 110 kV tej stacji obecnie pozostają bez rozpatrzenia; o rozdzielniach 220/400 kV wykaz nie mówi”, na liście „110 kV – bez rozpatrzenia”. Powód: do 220/400 kV przyłączają się najwięksi odbiorcy, a o tych rozdzielniach wykaz nic nie mówi.
- **Link:** strona https://www.pse.pl/dane-systemowe/praca-kse/informacje-ogolne/wykaz-obiektow-planowanych-do-przylaczenia, plik https://www.pse.pl/documents/20182/51490/20260204_Lista_rozdzielni-brak_mozliwosci_przylaczenia.xlsx (na stronie także archiwalne wersje z 13.08.2025 i 4.09.2025).
- **Plik:** Last-Modified 04.02.2026 09:26 GMT, 16 074 B, SHA-256 `5fb56e497860b7584734386122910e5d10deae750b21d4b0557dc70a970e1348`. Surowy XLSX – poza repo (`~/Projekty/_dane/pse/`).
- **Różnica dat:** wykaz ma stan na **04.02.2026**, a moce przyłączeniowe – stan na **31.10.2026**. 21.11.2026 na stronie PSE nie było nowszego wykazu. Nie wiemy, czy PSE uważa wykaz za nadal aktualny – w okienku piszemy obie daty i „obecnie pozostają bez rozpatrzenia” według wykazu.
- **Przetworzenie:** wyciąg wszystkich wierszy trzech list (ZKO PSE, symbol stacji, nazwa albo pozycja w PRSP, rozdzielnia, liczba miejsc) oraz uwag końcowych. **Nie przenosimy komentarza z arkusza** (notatka wewnętrzna z danymi autora). Symbol „BEB (EJ1)” = oba kody tej samej stacji.
- **Licencja:** w pliku brak – jak wyżej (warunki www.pse.pl, **status do potwierdzenia**).
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1 (Claude: arkusz przeczytany w całości Pythonem i osobno skryptem Node – wyniki zgodne, test `wykaz: prawdziwy XLSX`).
- **Sprawdzenie 26.11.2026:** nowszej wersji brak – strona PSE (oba adresy działu) jako aktualny podaje plik `20260204_…` (XLSX i PDF), obok tylko wersje z 13.08.2025 i 4.09.2025; nagłówki pliku bez zmian (Last-Modified 04.02.2026 09:26:46 GMT, 16 074 B).

### Lokalizacje stacji z mocą dla odbiorców (OpenStreetMap)
<!-- zrodlo: osm-lokalizacje-stacji -->

- **Co:** miejsce na mapie dla 23 z 25 stacji: 4 planowane stacje są już w OSM (`power=substation` w budowie/planowane albo bez kodu PSE – dopasowanie niepewne), 19 to koła o promieniu 20 km wokół miejscowości z OSM (`place`) wskazanej w opisie PSE („w rejonie X”, nazwa stacji). Promień 20 km i wybór środka (np. Sopot dla „rejonu Trójmiasta”) – nasza decyzja, PSE ich nie podaje. Bez miejsca: PBO Podborze (w OSM kilkanaście miejscowości, żadna w rejonie ze schematu PSE) i SBO („na terenie Pomorza Zachodniego”).
- **Używamy w:** `scripts/pse-moce/lokalizacje.json` (wybór z uzasadnieniem przy każdej stacji, współrzędne z `scripts/pse-moce/pobierz-lokalizacje.mjs`) → `public/data/moce-pse.json`. **Te współrzędne są na licencji ODbL** (© OpenStreetMap contributors).
- **Stan OSM:** 21.11.2026, 07:33:06 UTC (`timestamp_osm_base`).
- **Licencja:** ODbL 1.0 – jak wpis „OpenStreetMap: linie najwyższych napięć”.
- **Data sprawdzenia:** 21.11.2026
- **Poziom weryfikacji:** 1 (wybór Claude; do sprawdzenia przez Anię).

### PSE: projekt planu rozwoju sieci przesyłowej 2027–2036 (terminy zadań budowy stacji z mocą dla odbiorców, od 26.11.2026)

- **Co:** „Plan rozwoju w zakresie zaspokojenia obecnego i przyszłego zapotrzebowania na energię elektryczną na lata 2027-2036. Dokument główny”, okładka „Kwiecień 2026 r.”, 120 stron – wersja „projekt po konsultacjach”. Tab. 5.2 „Planowane zadania inwestycyjne…” (str. 56–62) i Tab. 5.3 „Realizowane zadania inwestycyjne…” (str. 63–76): numer zadania, nazwa, cel, rok rozpoczęcia, rok zakończenia z przypisami.
- **Status:** projekt, **przed uzgodnieniem z Prezesem URE**. Wpis PSE z 2.02.2026: „Po przeprowadzeniu konsultacji dokument trafi do uzgodnienia z Prezesem Urzędu Regulacji Energetyki”. Informacji o uzgodnieniu nie znaleziono (26.11.2026: aktualności PSE, wyszukiwarka; nie przejrzano całego archiwum).
- **Używamy w:** `public/data/plan-rozwoju-pse.json` (25 wpisów, odczyt ręczny) → linijka „zadanie budowy stacji: RRRR–RRRR” przy stacji w zakładce „Gdzie” (E1 „Planuję inwestycję”); test: `node --test scripts/testy-wyszukiwarka.mjs`.
- **Link:** wpis https://www.pse.pl/-/projekt-nowego-planu-rozwoju-sieci-przesylowej-na-lata-2027-2036 (2.02.2026, przeczytany w całości), PDF https://www.pse.pl/documents/20182/7102190804/PRSP_2027-2036-dokument_glowny_projekt_po_konsultacji.pdf/de2f004f-8a80-4264-907a-a38d52c5d50f
- **Plik:** Last-Modified 23.04.2026 11:49:46 GMT, 4 510 145 B, SHA-256 `5273f6837f5051a2de077f8904cb497fb9dcbab3e9302d8a4f8d34211ca3cc19`. Surowy PDF – poza repo (`~/Projekty/_dane/pse/pse-prsp-2027-2036-projekt-po-konsultacji-pobrano-2026-11-26.pdf`).
- **„Rok zakończenia”:** przypis *3: „Data zakończenia zadania zarówno pod względem technicznym jak i finansowym i formalnym” – nie data uruchomienia stacji. Budowa stacji i budowa linii do niej to w planie **osobne zadania**, linie bywają z późniejszym terminem (np. Toruń: stacja III.63 do 2032, linie III.64–III.66 do 2035 – wskazała Ania 26.11.2026, zgodne z obrazem str. 57). Na stronie zawsze „zadanie budowy stacji: RRRR–RRRR” / „substation construction task”, nigdy „stacja gotowa” ani „uruchomienie”; lat linii nie pokazujemy (decyzja Ani 26.11.2026).
- **Przypisy przy latach (str. 62 i 76, dosłownie):** (1) „Zasadność realizacji zadania i jego termin uzależnione są od powstania i rozwoju odbiorców energii na danym terenie inwestycyjnym.” (2) „Termin realizacji zadania uzależniony jest od faktu oraz harmonogramu fizycznej budowy: źródła wytwórczego, odbiorcy energii elektrycznej albo magazynu energii elektrycznej.” (4) „Zasadność realizacji zadania i jego harmonogram uzależnione są od budowy infrastruktury Portu Polska.” (6) „Harmonogram realizacji zadania uzależniony jest od liczby bloków, ich mocy oraz harmonogramu budowy.” Na stronie – prostymi słowami (teksty `plan.przypis.*`), oryginał w objaśnieniu.
- **Dopasowanie stacji** (kodów PSE w tabelach nie ma – są tylko na mapach str. 84–92, bez lat; pole `dopasowanie` w pliku danych, na stronie tylko „niepewne”): 16 stacji przez numer z kolumny „Poz. w PRSP 2025 - 2034” wykazu rozdzielni → pełna nazwa zadania w planie 2025–2034 → to samo zadanie w projekcie 2027–2036 (m.in. ZER = linia Kromolice-Pątnów, PSC = Baczyna-Plewiska; REM = Mościska-Miłosna, SWR = Kozienice-Miłosna); 8 tylko po nazwie (NOR, WIG, WYP, DSC, CPK, WTN, MAK, ZGN); POM – niepewne: w planie „rozbudowa stacji 110 kV Pomorzany o rozdzielnię 220 kV” (istniejąca stacja), w wykazie mocy PSE – stacja planowana (na stronie: lata z dopiskiem dlaczego – decyzja Ani 26.11.2026).
- **Przeczytane strony:** 57–60, 62–63, 65, 67, 69, 71–73, 75–76 (obrazy stron z PDFKit; numery i nazwy także w tekście). Nie cały dokument.
- **Licencja:** w dokumencie brak – jak inne pliki z www.pse.pl (status do potwierdzenia).
- **Data sprawdzenia:** 26.11.2026
- **Poziom weryfikacji:** **3 dla 10 stacji** – Ania 26.11.2026 porównała w PDF pobranym ze strony pse.pl (SHA-256 zgodny z plikiem OSIRIS) lata i przypisy: MKA (III.19), PBO (II.70), LWN (III.70), ZER (III.71), REM (III.73), SWR (III.77), DZO (III.63), MAO (III.67), EPK (III.68), WRS (III.69) – wszystkie zgodne. **1 dla pozostałych 15** (odczyt Claude). Pole `poziom_weryfikacji` przy każdej stacji w pliku danych.

### PSE: plan rozwoju sieci przesyłowej 2025–2034 (uzgodniony – tylko do dopasowania, od 26.11.2026)

- **Co:** „Plan rozwoju … na lata 2025-2034. Dokument główny”, „Grudzień 2024 r.”, 100 stron. **Uzgodniony przez Prezesa URE 20.12.2024** (wpis PSE z 2.01.2025: https://www.pse.pl/-/projekt-nowego-planu-rozwoju-sieci-przesylowej-na-lata-2025-2034-uzgodniony – „20 grudnia 2024 r. Prezes URE uzgodnił Plan rozwoju sieci przesyłowej (PRSP) na lata 2025-2034”).
- **Używamy w:** tylko do dopasowania numerów z wykazu rozdzielni („Poz. w PRSP 2025 - 2034”) do nazw zadań (pole `pozycja_prsp_2025_2034` w `plan-rozwoju-pse.json`); lat z tego planu na stronie nie pokazujemy.
- **Link:** https://www.pse.pl/documents/20182/21595261/PRSP_2025_2034_dokument_glowny_2024_12_20.pdf/55b0f905-3dd9-4e7e-b33a-78694e893928
- **Plik:** Last-Modified 26.03.2025 12:58:43 GMT, 3 012 554 B, SHA-256 `bab5922f592e933cc7ccc0f201dcab7109fb285822ec704c2d2780ad08dbaae6`. Surowy PDF – poza repo (`~/Projekty/_dane/pse/pse-prsp-2025-2034-uzgodniony-pobrano-2026-11-26.pdf`).
- **Uwaga:** tytuł rozdz. 6 dokumentu o dostępności mocy mówi o „PRSP na lata 2026-2035” – takiego planu nie znaleziono (str. 3 tego samego dokumentu: PRSP 2025–2034). Niespójność u źródła.
- **Przeczytane strony:** 54, 56, 58 (obrazy) + wyszukiwanie numerów w tekście.
- **Data sprawdzenia:** 26.11.2026 · **Poziom weryfikacji:** 1

### PSE: „co dalej” – strona „Dokumenty” (link w zakładce „Gdzie”, od 26.11.2026)

- **Adres:** https://www.pse.pl/dokumenty – HTTP 200 (26.11.2026). Ścieżka w menu strony: „Wzory wniosków i umów → Wnioski o określenie warunków przyłączenia do sieci przesyłowej” (folder otwierany skryptem – bez własnego adresu, dlatego link do strony i opis ścieżki). Tylko link, bez kopiowania treści i bez rad.
- **Odrzucone:** komunikat PSE „Zmiany w sposobie rozpatrywania wniosków o określenie warunków przyłączenia” (31.07.2025, przeczytany w całości 26.11.2026) – o kolejce i zmianach od 1.08.2025, nie o drodze odbiorcy; zapowiadana reforma („jesienią 2025 r.”) nieaktualna.
- **Licencja:** nie dotyczy (sam link). **Data sprawdzenia:** 26.11.2026 · **Poziom weryfikacji:** 1

## Operatorzy dystrybucyjni – strony z informacją o dostępnej mocy (od 25.11.2026)

- **Co:** linki w zakładce „Gdzie” Karty Polski do stron pięciu największych operatorów systemu dystrybucyjnego (OSD), na których publikują informację o dostępnej mocy przyłączeniowej w swojej sieci. **Od F2.1 (26.11.2026) pokazujemy dane PGE Dystrybucja, od F2.2 (27.11.2026) – Energa-Operator** (osobne wpisy niżej: „PGE Dystrybucja – wolna moc dla odbiorców w grupach stacji 110 kV” i „Energa-Operator – wolna moc dla odbiorców w grupach stacji 110 kV”); **pozostałych operatorów – tylko linki, ich danych nie pobieramy, nie zapisujemy i nie pokazujemy** (na stronie: „SOURCE pokazuje na razie dane PGE i Energi; pozostali operatorzy – w linkach”). Kolejność kolejnych operatorów (decyzja Ani 26.11.2026): PGE → Energa → Stoen (Stoen czeka na zdanie Rafaela – regulamin stoen.pl i robots.txt z `Disallow: /files/`; na stronie zostaje link).
- **Adresy** (linkujemy do strony operatora, nie do pliku PDF z wersją w adresie; każdy otwiera się – HTTP 200, sprawdzone 25.11.2026):
  - Stoen Operator (Warszawa): https://www.stoen.pl/strona/siec – na stronie: „Zgodnie z art. 7 ust. 8l pkt. 2 Ustawy Prawo Energetyczne, Stoen Operator przedstawia wielkości dostępnej mocy przyłączeniowej w sieci elektroenergetycznej o napięciu wyższym niż 1 kV.”
  - PGE Dystrybucja (głównie wschód i centrum): https://pgedystrybucja.pl/przylaczenia/procedury-przylaczeniowe/informacja-o-lacznej-dostepnej-mocy-przylaczeniowej – strona „Informacja o łącznej dostępnej mocy przyłączeniowej”. Tekst strony mówi o mocach „dla źródeł wytwórczych przyłączanych do sieci o napięciu znamionowym wyższym niż 1kV” i że opracowanie „ma charakter szacunkowy” – ale **plik PDF z tej strony ma też moc dla odbiorców**: „Informacja o łącznej dostępnej mocy przyłączeniowej dla obiektów przyłączanych do sieci elektroenergetycznej PGE Dystrybucja S.A. o napięciu znamionowym powyżej 1 kV – III kwartał 2026”, stan na 30.09.2026, 12 stron; tabela „Wartości łącznej dostępnej mocy przyłączeniowej [MW] **odbiorczej** dla obiektów przyłączanych do sieci o napięciu znamionowym powyżej 1 kV” (w odczycie tekstu „Tabela 0.2”; w researchu Ani 21.11.2026 – Tabela 2.2; numeru w druku nie oglądałam) obok tabeli mocy wytwórczej. Plik otwarty 25.11.2026 tylko do odczytu (przez przeglądarkę). Dlatego link bez dopisku „dla elektrowni”. **Od F2.1 (26.11.2026) liczby mocy odbiorczej z tego pliku są na stronie – wpis „PGE Dystrybucja – wolna moc dla odbiorców w grupach stacji 110 kV” niżej** (tam też numer tabeli w druku: „Tabela 0.2”). 25.11.2026 strona odrzucała drugie żądanie w tej samej sesji; 26.11.2026 zwykłe zapytania (strona i PDF) przeszły.
  - Energa-Operator (głównie północ): https://energa-operator.pl/przylaczenie-do-sieci/informacje-o-stanie-przylaczen – „Informacja o wartości łącznej dostępnej odbiorczej mocy przyłączeniowej … sporządzona zgodnie z wymaganiami Art. 7 ust. 8l pkt 1), 3) i 4)” oraz osobno moc wytwórcza (pkt 2).
  - Enea Operator (głównie zachód): https://www.operator.enea.pl/przylaczenie-do-sieci/dostepne-moce – strona „Dostępne moce odbiorcze”.
  - TAURON Dystrybucja (głównie południe): https://www.tauron-dystrybucja.pl/przylaczenie-do-sieci/dostepne-moce – „Dostępne Moce przyłączeniowe dla Odbiorców i Wytwórców”; z niej portal z mapą https://dostepnemoce.tauron-dystrybucja.pl/ („Dane prezentowane na mapach mają charakter orientacyjny”).
- **Na stronie:** zakładka „Gdzie” Karty Polski – zdanie o OSD z objaśnieniem F1 i lista 5 linków widoczna od razu (wariant B, decyzja Ani 25.11.2026).
- **Obszary w nawiasach** („głównie …”) – opis OSIRIS w przybliżeniu; obszary działania operatorów nie pokrywają się z regionami kraju.
- **Podstawa prawna (sprawdzone 26.11.2026 w źródłach pierwotnych):** ustawa z 13.03.2026 o zmianie ustawy – Prawo energetyczne oraz niektórych innych ustaw, **Dz.U. 2026 poz. 516** (PDF z https://api.sejm.gov.pl/eli/acts/DU/2026/516/text.pdf, SHA-256 `18b9bc85…`; metryka ELI: w mocy od 30.04.2026, status „obowiązujący”; projekt – druk sejmowy nr 2150). Nowe brzmienie art. 7 ust. 8l **pkt 2**: „wartości łącznej dostępnej mocy przyłączeniowej, a także planowanych zmian tych wartości w okresie kolejnych pięciu lat … z podziałem na stacje elektroenergetyczne lub ich grupy wchodzące w skład sieci o napięciu znamionowym równym 110 kV i wyższym” – **bez dawnego „dla źródeł”** (dlatego Stoen powołuje się na pkt 2 przy mocy dla odbiorców). Ust. 8m: operator dystrybucyjny aktualizuje informacje „co najmniej raz na trzy miesiące” (PSE – raz na miesiąc); ust. 8n–8o: PSE publikuje informacje zagregowane, OSD przekazują dane bezpłatnie; art. 18: pierwsza publikacja do 31.08.2026; art. 56 ust. 1 pkt 18b lit. b: kara za nieprzestrzeganie ust. 8l–8p. **O dalszym wykorzystaniu tych informacji ustawa nic nie mówi** (przeszukana cała). Późniejsze zmiany: Dz.U. 2026 poz. 900 nie zmienia art. 7 ust. 8l–8p ani art. 18 (poprawia tylko odesłanie w art. 23 ustawy 516); Dz.U. 2026 poz. 607 zmienia Prawo energetyczne tylko w art. 23r i art. 35. Dawna uwaga („w tekście jednolitym Dz.U. 2026 poz. 43 ust. 8l ma tylko pkt 1 i 2, ust. 8m nie znaleziono”) – wyjaśniona: tekst jednolity jest sprzed ustawy 516. Kopie dokumentów poza repo: `~/Projekty/osiris-podglad/f2-osd/prawo/` (z SHA-256).
- **TAURON – wtórne wykorzystanie danych:** według researchu Ani TAURON zakazuje wtórnego wykorzystania swojej bazy. W tym sprawdzeniu (strona główna portalu dostepnemoce.tauron-dystrybucja.pl i strona „Dostępne moce” na tauron-dystrybucja.pl, 25.11.2026) tego zdania nie znaleziono – do potwierdzenia, zanim kiedykolwiek pobierzemy dane. Do tego czasu – tylko link.
- **Licencja:** nie dotyczy (sam link do publicznej strony, bez kopiowania treści).
- **Data sprawdzenia:** 25.11.2026
- **Poziom weryfikacji:** 1 (strony otwarte i przeczytane przez Claude – curl i Chrome przez Playwright; PGE tylko przez przeglądarkę)

## PGE Dystrybucja – wolna moc dla odbiorców w grupach stacji 110 kV (od F2.1, 26.11.2026)

- **Co:** wartości łącznej dostępnej mocy przyłączeniowej **odbiorczej** [MW] dla **47 grup stacji 110 kV** w sieci PGE Dystrybucja, na lata 2026–2031, ze składem grup (lista stacji, gwiazdka = stacja niebędąca własnością PGE). Plik: `public/data/osd-pge.json` (ręczny odczyt PDF, bez pobierania przy budowie strony i bez robota). Kod: `src/osd-pge.js`, funkcje `src/wyszukiwarka-mocy.js`, sprawdzian `scripts/testy-osd.mjs`.
- **Dokument:** PGE Dystrybucja S.A., „Informacja o łącznej dostępnej mocy przyłączeniowej dla obiektów przyłączanych do sieci elektroenergetycznej PGE Dystrybucja S.A. o napięciu znamionowym powyżej 1 kV – III kwartał 2026”, **stan na 30.09.2026**, 12 stron. Strona: https://pgedystrybucja.pl/przylaczenia/procedury-przylaczeniowe/informacja-o-lacznej-dostepnej-mocy-przylaczeniowej; PDF (wersja w adresie): https://pgedystrybucja.pl/content/download/71691b9fb622cdf89306ec0dc0c1ac3d/file/informacja-o-lacznej-dostepnej-mocy-przylaczeniowej.pdf?inLanguage=pol-PL&version=11&contentId=2208 – pobrany 26.11.2026, 1 188 959 B, **SHA-256 `a15157fb7af2b5ed4c6dd8eb32add151def524d4b7cc2624ecf88eba4d144e73`** (kopia poza repo: `~/Projekty/osiris-podglad/f2-osd/pge/`).
- **Odczytana tabela:** s. 9–12, w druku „Tabela 0.2 Wartości łącznej dostępnej mocy przyłączeniowej [MW] odbiorczej …” (tekst dokumentu na s. 3 nazywa ją „2.2” – numeracja PGE niespójna). Grupy 1–47 bez przerw; **tekst dokumentu (s. 3) podaje 46 grup**, schemat (s. 4, model na rok 2035) – numery 1–46; obie tabele mają 47 (na stronie: tylko w objaśnieniu „?”, decyzja Ani 26.11.2026). Odczyt: PDFKit (położenie słów, `scripts/pse-moce/slowa-pdf.js`) + porównanie z odczytem tekstu i z tabelą wytwórczą „0.1” (ten sam skład grup poza nazwą w gr. 5: „Sokółka” / „Sokółka Białostocka”; lista gr. 5 w tabeli „0.2” kończy się przecinkiem – w tabeli „0.1” bez przecinka i bez dodatkowej stacji; uwaga w danych). Liczby kontrolne: 504 wpisy stacji (502 nazwy – „Bełchatów” w gr. 18 i 19, „Józefów” w gr. 22 i 44), 40 z gwiazdką, 0 MW w 2026: 17 grup, w 2031: 12.
- **Cytaty PGE na stronie (dosłownie, ze stronami):** o grupach – „grupy węzłów koherentnych tzn. takich, w których przyłączenia znacząco oddziaływają na siebie” (s. 2–3); zastrzeżenie – „wyznaczone wartości dostępnych mocy przyłączeniowych należy traktować jako wartości szacunkowe” (s. 2); gwiazdka – „stacje niebędące własnością PGE Dystrybucja SA” (s. 8 i 12). Osobno „objaśnienie SOURCE”: jedna liczba MW dotyczy całej grupy – nie dzielimy jej na stacje i nie dodajemy grup. **Zdania o ekspertyzie nie pokazujemy:** PDF mówi o niej tylko przy źródłach („sporządza ekspertyzę przyłączanej jednostki wytwórczej”, s. 2), nie przy odbiorcach.
- **Na stronie (zakładka „Gdzie”):** lista grup w kolejności PGE, przy każdej „2026: X MW · 2031: Y MW” (zawsze rok, bez „teraz”) i liczba stacji; nad listą „stan na 30.09.2026”. Filtr pola „Ile MW potrzebujesz?” – według 2031 (jak PSE w E1), grupa pasuje przy ≥ X MW, bez sumowania; szukanie stacji po nazwie – od 27.11.2026 wspólne pole narzędzi „Gdzie” dla PSE, PGE i Energi, z podsumowaniem na operatorów (bez wielkości liter i polskich znaków; ta sama nazwa w kilku grupach → wszystkie te grupy). Wygląd: wariant A (decyzja Ani 26.11.2026) – osobna sekcja na końcu zakładki „Gdzie”, pod wszystkim o PSE. Bez mapy – sama lista (kółka/obrysy później, osobnym krokiem po pomiarze OSM). Źródło, data stanu, data pobrania, „przetworzone” i „SOURCE nie jest powiązany z PGE Dystrybucja S.A.” – pod listą i w stopce.
- **Warunki korzystania:** na pgedystrybucja.pl **nie znaleziono** regulaminu, noty prawnej ani licencji treści (26.11.2026: strona główna i stopka – „Polityka prywatności”, „Informacje prawne” = dokumenty dla wytwórców, „Mapa serwisu”; polityka prywatności mówi tylko o danych osobowych i cookies; w stopce „© 2022 PGE Dystrybucja S.A.”). **robots.txt** (26.11.2026): `Disallow: /*?query=`, `/*?search=`, `/*?filter=` – PDF i strona z linkiem dozwolone. Brak zakazu to nie licencja – dlatego: dosłowne liczby z podaniem źródła i daty, bez logo PGE, bez kopiowania PDF, bez sugerowania powiązania. Właściciel (odpis KRS 0000343124 z API KRS, stan na 1.10.2026): jedyny akcjonariusz – PGE Polska Grupa Energetyczna S.A. (KRS 0000059307).
- **„Mapa dostępnych mocy” na stronie PGE** (sprawdzona 26.11.2026): schematyczny rysunek SVG (bez współrzędnych geograficznych) z 79 grupami – inny podział i inne liczby niż w PDF, bez daty i bez informacji, czy to moc dla źródeł, czy dla odbiorców. **Nie korzystamy** (ani z liczb, ani z położenia).
- **Aktualizacja:** PGE aktualizuje dokument co najmniej raz na kwartał (art. 7 ust. 8m). Nowe wydanie – ręcznie: pobrać PDF, porównać SHA-256, odczytać tabelę, zmienić liczby kontrolne w `scripts/testy-osd.mjs` dopiero po przeczytaniu PDF; PR do przeglądu przez Anię.
- **Data sprawdzenia:** 26.11.2026 · **Poziom weryfikacji:** 3 dla grup 7, 8, 35, 39, 44 (Ania 26.11.2026 przeczytała w PDF: numer, nazwa, strona, MW 2026 i 2031, liczba stacji, pierwsza i ostatnia stacja – zgodne) oraz 36 (Ania 9.12.2026, s. 11: 9 stacji, Polichna z gwiazdką, MW 2026–2031 – zgodne); pozostałe 41 grup – 1 (odczyt SOURCE). Poziom każdej grupy – pole `poziom_weryfikacji` w pliku danych.

## Energa-Operator – wolna moc dla odbiorców w grupach stacji 110 kV (od F2.2, 27.11.2026)

- **Co:** wartości łącznej dostępnej **odbiorczej** mocy przyłączeniowej [MW] dla **48 grup stacji 110 kV** (węzłów koherentnych) w sieci Energa-Operator, na lata 2026–2031 i 2035 (rok docelowy), ze składem grup w modelu sieci na 2026 r. i zmianami w kolejnych latach. Plik: `public/data/osd-energa.json` (ręczny odczyt PDF, bez pobierania przy budowie strony i bez robota). Kod: `src/osd-energa.js` (wspólne z PGE: `src/osd-wspolne.js`, funkcje `src/wyszukiwarka-mocy.js`), sprawdzian `scripts/testy-osd.mjs`.
- **Dokument:** Energa-Operator S.A., „Informacja o wartości łącznej dostępnej odbiorczej mocy przyłączeniowej [MW] w sieci ENERGA-OPERATOR SA o napięciu znamionowym wyższym niż 1 kV (stan na dzień 31.08.2026 roku)”, **stan na 31.08.2026**, 16 stron. Strona: https://energa-operator.pl/przylaczenie-do-sieci/informacje-o-stanie-przylaczen; PDF: https://cdn-netpr.pl/file/mediakit/3063619/5c/informacja_o_wartosci_lacznej_dostepnej_odbiorczej_mocy_przylaczeniowej_31_08_2026.pdf (adres zmienia się przy każdym wydaniu) – pobrany 26.11.2026, 2 414 777 B, Last-Modified 31.08.2026 09:18:55 GMT, **SHA-256 `43abdeed101270cb7c66bb919f17fe7e6ab8a22632e3186fd611bd24cf903324`** (kopia poza repo: `~/Projekty/osiris-podglad/f2-osd/energa/`). **27.11.2026:** strona Energi nadal linkuje ten sam plik; pobrany ponownie – ta sama suma SHA-256.
- **Odczytane tabele:** Tabela 2.1 (s. 5–7, skład grup: „Model sieci na 2026r.” i „Zmiany w kolejnych latach i uwagi”) i Tabela 2.3 (s. 16, MW 2026–2031 i 2035). Tekst dokumentu (s. 4) nazywa tabelę składu „1.1” – numeracja Energi niespójna. Grupy: numery 1–51 bez 24, 43, 49 = **48 grup** (zgodnie z tekstem s. 4). Odczyt: PDFKit (położenie słów, kolor czerwony z obrazu strony); 27.11.2026 MW wszystkich 48 grup porównane automatycznie z tekstem Tabeli 2.3 – **0 różnic**, wszystkie nazwy stacji znalezione dosłownie w tekście s. 5–7. Liczby kontrolne: 401 wpisów stacji (model 2026), 85 zaznaczonych na czerwono, 40 nowych stacji, 4 stacje zmieniające grupę; 0 MW w 2026: 11 grup, w 2031: 3; „Ostrów” w gr. 13 i 50; gr. 37 w 2035 – „-” (połączona z gr. 36). Dokładność według Energi: 5 MW (s. 15).
- **Decyzje Ani 27.11.2026 (zapis na stronie):** zmiana grupy – przy stacji w **starej** grupie („Kokoszki – od 2028 w grupie 12 (Oliwa)”; tak samo Lotnisko i Sopot Kamienny Potok; Ostróda – od 2027 w grupie 25 (Nidzica)), w nowej grupie jej nie pokazujemy; uwag „*Oddział X” (gr. 8, 9, 22, 26, 27, 38, 40) **nie pokazujemy** (gwiazdki przy tych stacjach pomijamy); nowe stacje osobną linijką, lata jak w PDF, bez „od” („nowe stacje w kolejnych latach: Mielno (2028–2035)”; „Skórcz (2035)”); Kisielice i Łęgowo (gr. 23) – bez gwiazdki, w „?” grupy: „Energa postawiła gwiazdkę bez objaśnienia”; „Kutno II Kotliska” (gr. 36) – jak w PDF, w „?”: „w dokumencie bez przecinka; mogą to być dwie stacje”.
- **Cytaty Energi na stronie (dosłownie, ze stronami; sprawdzone automatycznie z tekstem PDF):** o grupach – „węzły spójne pod względem wpływu przyłączanej do nich mocy na obciążenia elementów sieci dystrybucyjnej ENERGA-OPERATOR SA” (s. 4, przypis do „węzłów koherentnych”); zastrzeżenie – „wyznaczone wartości dostępnych mocy przyłączeniowych należy traktować jako szacunkowe” (s. 3); wzrost 2026–2031 – „będzie możliwy jedynie w przypadku realizacji w całości założeń inwestycyjnych” (s. 3); rok 2035 – „uwzględnione są wszystkie, nieobjęte dodatkowymi zastrzeżeniami inwestycje z Planu Rozwoju PSE S.A.” (s. 3); stacje czerwone – pełne zdanie przypisu „kolorem czerwonym zaznaczono znajdujące się na terenie działania ENERGA stacje abonenckie (niebędące majątkiem ENERGA) lub częściowo należące do ENERGA (w zakresie rozdzielni 110 kV)” (s. 7); gr. 37 – „w 2035 grupa 37 połączona z grupą 36 (Kutno 1)” (s. 7). **Zdania o ekspertyzie nie pokazujemy** (jak przy PGE).
- **Na stronie (zakładka „Gdzie”):** osobna sekcja „Wolna moc dla odbiorców · Energa-Operator 110 kV” pod PGE (wariant A, tytuł w układzie PGE); lista grup w kolejności Energi, przy każdej „Grupa X · N stacji (model sieci na 2026 r.)” i „2026: X MW · 2031: Y MW”, **rok 2035 tylko w „?” przy grupie**; nad listą „stan na 31.08.2026 · 48 grup”. Filtr „Ile MW potrzebujesz?” – według 2031, bez sumowania; szukanie stacji – wspólne pole narzędzi „Gdzie” dla PSE, PGE i Energi (także po nowych stacjach Energi); wynik w podsumowaniu na operatorów, operator bez wyniku – „– brak” (decyzje Ani 27.11.2026). Bez mapy. Źródło, data stanu, data pobrania, „przetworzone” i „SOURCE nie jest powiązany z Energa-Operator S.A.” – pod listą i w stopce.
- **Warunki korzystania:** na energa-operator.pl **nie znaleziono** regulaminu ani licencji treści (26.11.2026: strony „Regulaminy i warunki umów” – tylko zamówienia, „O serwisie” – cookies i prywatność). **robots.txt** energa-operator.pl: `User-agent: *` / `Disallow:` (nic nie zabrania); cdn-netpr.pl – brak robots.txt (404). Brak zakazu to nie licencja – dlatego jak przy PGE: dosłowne liczby z podaniem źródła i daty, bez logo, bez kopiowania PDF, bez sugerowania powiązania. Właściciel (odpis KRS 0000033455, stan z dnia 02.11.2026): jedyny akcjonariusz – ENERGA S.A. (KRS 0000271591).
- **Aktualizacja:** Energa aktualizuje dokument co najmniej raz na kwartał (art. 7 ust. 8m; s. 3: „co najmniej raz na kwartał”) – przy stanie na 31.08.2026 następne wydanie możliwe wkrótce. Nowe wydanie – ręcznie: pobrać PDF, porównać SHA-256, odczytać tabele 2.1 i 2.3, zmienić liczby kontrolne w `scripts/testy-osd.mjs` dopiero po przeczytaniu PDF; PR do przeglądu przez Anię.
- **Data sprawdzenia:** 27.11.2026 · **Poziom weryfikacji:** 3 dla grup 7, 12, 31, 41, 44 (Ania 26.11.2026: skład s. 5–7 i MW s. 16 – zgodne) oraz 11, 36, 37 (Ania 27.11.2026: s. 5, 7, 16 – zgodne) i 30 (Ania 9.12.2026: skład s. 6 z Drumetem na czerwono i nowymi stacjami Kowal, Kruszyn; MW s. 16 z 2035 – zgodne); pozostałe 39 grup, w tym 21 – 1 (odczyt SOURCE + porównanie automatyczne). Poziom każdej grupy – pole `poziom_weryfikacji` w pliku danych.

## Źródła dla robota (od 2.12.2026)

Źródła, które sprawdza robot źródeł (od 18.12.2026 także PEJ, OSGE i PAA; krok 3 automatyzacji, `.github/workflows/robot-zrodla.yml`, codziennie w dwóch terminach: 04:23 i 09:53 UTC – drugi to zapas, bo GitHub pominął część zaplanowanych przebiegów (19–25.11.2026 i 3.12.2026)): w dzienniku na gałęzi `robot-dane` zapisuje tylko datę, źródło, tytuł, link, status i wynik filtra – bez treści dokumentów. Karty: `zrodla/katalog.json`.

### API Sejmu RP: prace Sejmu (procesy legislacyjne, druki)
<!-- zrodlo: sejm-api -->

- **Co:** API Sejmu – procesy legislacyjne, druki, posiedzenia, interpelacje. Obecna kadencja według dokumentacji: `term10`.
- **Adres:** https://api.sejm.gov.pl/sejm/term10 · dokumentacja: https://api.sejm.gov.pl/sejm.html, https://api.sejm.gov.pl/sejm/openapi/
- **Sposób odczytu (wg dokumentacji):** JSON, bez klucza API. `/processes` z `modifiedSince` (data i godzina), `limit` (domyślnie 50), `offset`. Sortowanie nie działa wg `changeDate` (próba 2.12.2026) – robot używa `modifiedSince` + stronicowania (`offset`) do pustej listy. `/prints` – bez filtra dat. Limitów zapytań dokumentacja nie podaje.
- **Wydawca:** do potwierdzenia (strona API podaje kontakt do Kancelarii Sejmu).
- **Licencja:** nie podana na stronach dokumentacji.
- **robots.txt** (https://api.sejm.gov.pl/robots.txt, 2.12.2026): `User-agent: *` / `Allow: /`.
- **Uwaga:** część `/processes` opisu OpenAPI (ścieżka, parametry, schemat odpowiedzi `ProcessHeader`) przeczytana w całości 2.12.2026; reszta dokumentacji – nie. Korzysta z niego robot źródeł (`scripts/robot-zrodla/`, codziennie w dwóch terminach: 04:23 i 09:53 UTC – drugi to zapas, bo GitHub pominął część zaplanowanych przebiegów (19–25.11.2026 i 3.12.2026)).
- **Data sprawdzenia:** 2.12.2026
- **Poziom weryfikacji:** 1

### ELI: akty prawne – Dziennik Ustaw i Monitor Polski
<!-- zrodlo: eli -->

- **Co:** metadane i teksty aktów z Dziennika Ustaw (DU) i Monitora Polskiego (MP).
- **Adres:** https://api.sejm.gov.pl/eli · dokumentacja: https://api.sejm.gov.pl/eli_pl.html (przeczytana częściowo), https://api.sejm.gov.pl/eli/openapi/ (przeczytany w całości)
- **Sposób odczytu (wg dokumentacji):** JSON, bez klucza API. Nowości: `/eli/changes/acts?since=RRRR-MM-DDTHH:mm:ss` („Returns a list of changed acts, sorted by the change date.”, maks. 500). Metadane: `/eli/acts/{DU|MP}/{rok}/{pozycja}`; tekst: `…/text.pdf`, `…/text.html`; wyszukiwanie: `/eli/acts/search`. Kategorii „energetyka” brak – filtr po tytule i słowach kluczowych (`/eli/keywords`). Limitów zapytań dokumentacja nie podaje.
- **Wydawca:** do potwierdzenia.
- **Licencja:** nie podana na stronach dokumentacji.
- **robots.txt** (2.12.2026): api.sejm.gov.pl – `User-agent: *` / `Allow: /`; eli.gov.pl – `User-Agent: *` / `Disallow:`; isap.sejm.gov.pl – `Disallow: /` dla wszystkich robotów poza Googlebotem i Nekstbotem, dlatego robot korzysta z API, a nie ze stron ISAP.
- **Data sprawdzenia:** 2.12.2026
- **Poziom weryfikacji:** 1

### Ministerstwo Energii: aktualności (gov.pl)
<!-- zrodlo: me-aktualnosci -->

- **Co:** spis wiadomości Ministerstwa Energii (strona „Wiadomości – Ministerstwo Energii”).
- **Adres:** https://www.gov.pl/web/energia/aktualnosci
- **Sposób odczytu:** strona HTML – każdy wpis: data DD.MM.RRRR, tytuł z linkiem, krótki opis; 10 wpisów na stronę, kolejne strony `?page=N&size=10`. Pomijać prawie codzienne wpisy „Maksymalna cena detaliczna paliw obowiązująca …”.
- **RSS:** nie znaleziono; `<head>` strony niesprawdzony. API – brak linku.
- **Licencja:** stopka strony – teksty CC BY-SA 4.0, zdjęcia i filmy CC BY-NC-ND 4.0, o ile nie stwierdzono inaczej. Prawa autorskie gov.pl (https://www.gov.pl/web/gov/prawa-autorskie): „Korzystanie przez użytkowników z materiałów urzędowych opublikowanych w serwisie Gov.pl nie wymaga zgody Ministra Cyfryzacji.”
- **robots.txt** (https://www.gov.pl/robots.txt, 2.12.2026): `User-Agent: *` / `Allow: /`.
- **Data sprawdzenia:** 2.12.2026
- **Poziom weryfikacji:** 1

### Polskie Elektrownie Jądrowe: aktualności (pej.pl)
<!-- zrodlo: pej-aktualnosci -->

- **Co:** aktualności spółki Polskie Elektrownie Jądrowe (inwestor elektrowni jądrowej Lubiatowo-Kopalino) – w robocie od 18.12.2026 (decyzja Ani).
- **Adres:** https://pej.pl/dla-mediow/aktualnosci/ · API: https://pej.pl/wp-json/wp/v2/posts
- **Sposób odczytu:** API WordPressa (JSON): `?lang=pl&per_page=20&page=N&orderby=date&order=desc&_fields=date,link,title` – tylko wpisy po polsku (bez `lang=pl` API miesza wpisy angielskie: 11 na 100, 18.12.2026) i tylko data, tytuł i link, bez treści. Link każdego wpisu musi zaczynać się od `https://pej.pl/dla-mediow/aktualnosc/` – inaczej „nie mogę odczytać”. Nowy wpis = nowy adres; zmian starszych wpisów nie śledzimy. Ok. 10–17 wpisów miesięcznie (maj–listopad 2026), także sprawy lokalne gminy Choczewo.
- **Pomijamy (wariant B, decyzja Ani 18.12.2026):** tytuły z „zamknięcie drogi” albo „zamknięta do” (wielkość liter bez znaczenia) – do dziennika jako „pominięte: utrudnienia drogowe”. Inne sprawy lokalne (np. przystanek, oświetlenie, plaże, „zamknięcie odcinka drogi”) – zostają.
- **RSS:** brak – `/feed/`, `/dla-mediow/aktualnosci/feed/` i `?feed=rss2` przekierowują na stronę główną (18.12.2026). API wskazane w `<head>` strony (`link rel="https://api.w.org/"`).
- **Licencja:** nie podana. Stopka: „© 2026 Polskie Elektrownie Jądrowe sp. z o.o.”; regulaminu serwisu nie znaleziono, polityka prywatności (https://pej.pl/polityka-prywatnosci/) nie mówi o ponownym wykorzystaniu treści. Zapisujemy tylko datę, tytuł i link – jak z API Sejmu (decyzja Ani 18.12.2026).
- **robots.txt** (https://pej.pl/robots.txt, 18.12.2026): `User-agent: *`; `Disallow: /wp-admin/` (z wyjątkiem `admin-ajax.php`), `/download/`, `/*/download/` – aktualności i `/wp-json/` dozwolone.
- **Data sprawdzenia:** 18.12.2026
- **Poziom weryfikacji:** 1

### Orlen Synthos Green Energy: aktualności (osge.com, RSS)
<!-- zrodlo: osge-aktualnosci -->

- **Co:** aktualności spółki Orlen Synthos Green Energy (projekty BWRX-300) – w robocie od 18.12.2026 (decyzja Ani: przez RSS).
- **Adres:** https://osge.com/aktualnosci/ · RSS: https://osge.com/feed/
- **Sposób odczytu:** RSS 2.0, 10 najnowszych wpisów, jedno zapytanie. Z każdego `<item>` tylko `title`, `link` i `pubDate` – opis i treść wpisu (`description`, `content:encoded`) robot usuwa przed odczytem i nigdzie nie zapisuje. Data = dzień w Warszawie. Link musi być na `https://osge.com/` i nie w `/en/` – inaczej „nie mogę odczytać”. Nowy wpis = nowy adres. Ok. 1–3 wpisy miesięcznie (czerwiec–listopad 2026) – 10 wpisów w kanale to zapas na miesiące.
- **Pomijamy:** nic.
- **RSS:** wskazany w `<head>` strony (`link rel="alternate" type="application/rss+xml"`); kanał ma pełną treść wpisów (ok. 116 KB, 18.12.2026). Jest też API WordPressa (miesza wpisy angielskie; filtra `lang=pl` dla OSGE nie sprawdzano) – nieużywane.
- **Licencja:** nie podana. Stopka: „All rights reserved.”; regulaminu nie znaleziono, polityka prywatności (https://osge.com/polityka-prywatnosci/) nie mówi o ponownym wykorzystaniu treści. Zapisujemy tylko datę, tytuł i link (decyzja Ani 18.12.2026).
- **robots.txt** (https://osge.com/robots.txt, 18.12.2026): `User-agent: *` / `Disallow:` (puste – wszystko dozwolone).
- **Data sprawdzenia:** 18.12.2026
- **Poziom weryfikacji:** 1

### Państwowa Agencja Atomistyki: aktualności (gov.pl)
<!-- zrodlo: paa-aktualnosci -->

- **Co:** aktualności i komunikaty Państwowej Agencji Atomistyki (dozór jądrowy) – w robocie od 18.12.2026.
- **Adres:** https://www.gov.pl/web/paa/aktualnosci2 (strona główna: https://www.gov.pl/web/paa; osobnej podstrony z komunikatami nie znaleziono – komunikaty, np. z 4.12.2026 o Sarowie, są na tej liście).
- **Sposób odczytu:** strona HTML w tym samym układzie co aktualności Ministerstwa Energii – ten sam odczyt (`czytajListeGov`): data DD.MM.RRRR, tytuł z linkiem; 10 wpisów na stronę, kolejne strony `?page=N&size=10`. Ok. 9–11 wpisów miesięcznie (październik–grudzień 2026).
- **Pomijamy (wariant B, decyzja Ani 18.12.2026):** tytuły z „utrudnienia w dostępie do mapy sytuacji radiacyjnej” – do dziennika jako „pominięte: przerwa w mapie sytuacji radiacyjnej”.
- **RSS:** brak (jak u ME).
- **Licencja:** stopka strony PAA (18.12.2026): „Treści tekstowe publikowane w serwisie (z wyłączeniem treści audiowizualnych), są udostępniane na licencji typu Creative Commons: uznanie autorstwa - na tych samych warunkach 4.0 (CC BY-SA 4.0).” Prawa autorskie gov.pl – jak we wpisie Ministerstwa Energii (strona przeczytana 2.12.2026, 18.12.2026 – nie ponownie).
- **robots.txt** (https://www.gov.pl/robots.txt, 18.12.2026 – przekierowuje na https://www.gov.pl/static/code/robots.txt): `User-Agent: *` / `Allow: /`.
- **Data sprawdzenia:** 18.12.2026
- **Poziom weryfikacji:** 1

## Kalendarz energetyki (od 3.12.2026)

Dane: `public/data/kalendarz.json` – wersja 1, 11 wpisów (decyzje Ani 3.12.2026). Teksty dla widza: `kal.<id>` w `src/teksty/pl.js` i `en.js`; na stronie jeszcze niepokazywane (widok – osobny PR K3). Sprawdzian: `scripts/testy-kalendarz.mjs` (w `npm run sprawdz`). Kopie dokumentów (z datą pobrania w nazwie, SHA-256 kopii PDF w pliku danych): `~/Projekty/_dane/kalendarz/` – poza repo.

**Zasady:**
- **Plan to nie pewność.** Na stronie zawsze „dokument podaje…” / „the document says…”, czas przeszły przy datach z przeszłości, bez rad. Termin – tylko z taką dokładnością, jaką podaje dokument (dzień / miesiąc / kwartał / półrocze / rok).
- Na stronę trafia tylko wpis z poziomem ≥ 1; poziom wpisu = najniższy poziom jego źródeł. Dokument czytany tylko fragmentami = poziom 0.
- Metadane z API Sejmu / ELI (numer, tytuł, data ogłoszenia, wejście w życie, status) – poziom 4 tylko dla tych faktów; treść aktu – poziom z przeczytania.
- Przesunięcie terminu (`historia`) – tylko gdy stary i nowy termin mają dokument z datą i miejscem (strona, artykuł); przesunięcia sprawdza Ania (poziom 3).
- Daty z mediów nie trafiają do repo (zostają w notatkach w `~/Projekty/_dane/kalendarz/`).
- Teksty gov.pl (CC BY-SA 4.0) i komunikaty spółek – tylko własnymi słowami, bez kopiowania.

**Dokumenty (wszystkie przeczytane w całości – długie ustawy i programy w częściach, każda część w całości; data sprawdzenia: 3.12.2026):**

| Dokument | Data | Adres | Wpisy | Poziom |
|---|---|---|---|---|
| Ustawa o morskich farmach wiatrowych, t.j. Dz.U. 2026 poz. 1557 | obwieszczenie 3.11.2026, ogł. 25.11.2026 | https://api.sejm.gov.pl/eli/acts/DU/2026/1557/text.pdf | offshore-aukcje | 1 (metadane ELI: 4) |
| Ustawa o OZE, t.j. Dz.U. 2026 poz. 68, oraz zmiany Dz.U. 2026 poz. 516, 900, 912, 1347 (nie zmieniają art. 92 ani 184h) | obwieszczenie 4.12.2025 | https://api.sejm.gov.pl/eli/acts/DU/2026/68/text.pdf | aukcje-oze-koniec | 1 (metadane ELI: 4) |
| Rozporządzenie RM – ilości i wartości energii do aukcji OZE 2022–2027, Dz.U. 2022 poz. 2085 | 27.09.2022 | https://api.sejm.gov.pl/eli/acts/DU/2022/2085/text.pdf | aukcje-oze-koniec | 1 (metadane ELI: 4) |
| Raport Krajowy Prezesa URE 2026 (omówienie ustawy o rynku mocy – na stronie „URE podaje”) | lipiec 2026 | https://www.ure.gov.pl/download/9/16378/RaportKrajowy2026.pdf | rynek-mocy-uzupelniajace | 1 |
| Rozporządzenie ME – stawka opłaty kogeneracyjnej na 2027, Dz.U. 2026 poz. 1577 | 27.11.2026, ogł. 30.11.2026 | https://api.sejm.gov.pl/eli/acts/DU/2026/1577/text.pdf | oplata-kogeneracyjna-2027 | 1 (metadane ELI: 4) |
| Informacja Prezesa URE nr 51/2026 – stawki opłaty mocowej na 2027 | 30.10.2026 | https://www.ure.gov.pl/download/9/16549/InformacjaPUREstawkioplmocowej2027.pdf | oplaty-2027 | **3** (Ania, 3.12.2026: 4 stawki, kwartały, odbiorcy inni niż rozliczani ryczałtem, stawki netto) |
| Informacja Prezesa URE nr 50/2026 – godziny doby dla opłaty mocowej w 2027 | 30.10.2026 | https://bip.ure.gov.pl/download/3/21200/InformacjaPrezesaUREnr50-2026.pdf | oplaty-2027 | 1 |
| Informacja Prezesa URE nr 52/2026 – stawka opłaty OZE na 2027 | 4.11.2026 | https://www.ure.gov.pl/download/9/16560/522026.pdf | oplaty-2027 | 1 |
| Ustawa o wsparciu przedsiębiorców sektorów energochłonnych, Dz.U. 2026 poz. 1584 | 5.11.2026, ogł. 30.11.2026 | https://api.sejm.gov.pl/eli/acts/DU/2026/1584/text.pdf | energochlonni-ustawa | 1 (metadane ELI: 4) |
| Program polskiej energetyki jądrowej 2026, M.P. 2026 poz. 977 (uchwała RM nr 198) | 29.09.2026 | https://api.sejm.gov.pl/eli/acts/MP/2026/977/text.pdf | ej1-umowa-epc, ej1-budowa-blok1 | **3** (Ania, 3.12.2026, s. 19: EPC „do końca 2026 r.”, prace budowlane 2028, komercyjna praca bloków 2036, 2037, 2038; s. 55: 2028 pierwszy beton jądrowy, 2036/2037/2038 bloki 1–3; metadane ELI: 4) |
| Program polskiej energetyki jądrowej 2020, M.P. 2020 poz. 946 (uchwała RM nr 141, uchylona) – stare terminy EJ1 | 2.10.2020 | https://api.sejm.gov.pl/eli/acts/MP/2020/946/text.pdf | historia EJ1 | **3** (Ania, 3.12.2026, s. 28: 2022 – umowa EPC; 2026 – pozwolenie na budowę i rozpoczęcie budowy EJ1; 2033 – oddanie do eksploatacji pierwszego bloku EJ1) |
| Ministerstwo Energii, komunikat o Baltica 2 (gov.pl, CC BY-SA 4.0) | 11.05.2026 | https://www.gov.pl/web/energia/polska-buduje-energetyczna-sile-na-baltyku-projekt-baltica-2-rusza-z-budowa-na-morzu | baltica-2 | 1 |
| Energa SA, raport bieżący 21/2026 (CCGT Ostrołęka, OKM „nie później niż w I kwartale 2027”) | 16.04.2026 | https://ir.energa.pl/pr/868173/podpisanie-aneksu-do-umowy-z-wykonawca-w-ramach-realizacji-projektu-ccgt-ostroleka | ostroleka-c | **3** (Ania, 3.12.2026: termin; OKM = koniec kar rynku mocy z RB 56/2025 i początek usługi mocowej) |
| Energa SA, raport bieżący 56/2025 (niedotrzymanie terminu OKM; starej daty nie podaje) | 31.12.2025 | https://ir.energa.pl/pr/862847/niedotrzymanie-terminu-operacyjnego-kamienia-milowego-w-ccgt-grudziadz-1-i-ccgt-ostroleka | ostroleka-c | 1 |
| Odpowiedź ME na interpelację nr 17807 (Rybnik 5–8: wyłączenie 2026–2027) | 23.07.2026 | https://api.sejm.gov.pl/sejm/term10/interpellations/attachment/ATTDWLHP6/i17807-o2.pdf | rybnik-bloki-5-8 | 1 |
| Ministerstwo Energii, „Nowe daty wyłączenia bloków węglowych elektrowni Rybnik” (gov.pl, CC BY-SA 4.0) | 6.12.2024 | https://www.gov.pl/web/energia/nowe-daty-wylaczenia-blokow-weglowych-elektrowni-rybnik | historia Rybnika | 1 |

**Licencje:** akty prawne – nie są przedmiotem prawa autorskiego (art. 4 pkt 1 ustawy o prawie autorskim); dokumenty urzędowe (informacje i raport URE, programy RM, odpowiedzi na interpelacje) – art. 4 pkt 2; gov.pl – CC BY-SA 4.0 (tylko własne słowa); raporty bieżące Energi – brak informacji o licencji, na stronie tylko fakty własnymi słowami.

**Przeczytane, ale nieużyte w v1:** Energa RB 26/2023 (3.10.2023 – termin Świadectwa Odbioru Warunkowego 31.12.2025; to inny kamień milowy niż OKM, nie łączymy – decyzja Ani 3.12.2026).
**Nieprzeczytane:** PEP2040 (M.P. 2021 poz. 264, 568 stron – kopia jest, nieczytana; stary termin EJ1 bierzemy z PPEJ 2020); ustawa o rynku mocy (t.j. Dz.U. 2026 poz. 1400); komunikaty PGE i PGE GiEK (gkpge.pl, pgegiek.pl – ekran z obrazkiem do przepisania, zabezpieczenia nie obchodzimy), dlatego Nowy Rybnik jest poza v1.

## Planowane elektrownie jądrowe – projekty z decyzją zasadniczą (Etap A1, od 18.12.2026)

Dane: `public/data/atom-planowane.json` (GeoJSON, 7 punktów; plan Ani 18.12.2026). Na stronie tylko po kliknięciu przycisku w panelu „Co się zmieni?” – plik pobierany dopiero wtedy (`src/atom.js`). Sprawdzian: `scripts/testy-atom.mjs` (w `npm run sprawdz`).

**Zasady:**
- **Plan, nie pewność.** W okienku tylko kroki formalne z datą i źródłem (link) – bez dat uruchomienia, ocen i prognoz.
- Moc – tylko gdy podaje ją dokument (dziś tylko Lubiatowo-Kopalino). Liczby bloków OSGE na lokalizację nie podajemy (komunikat OSGE jej nie podaje; GEM ma po 4 – nie używamy).
- Nie pokazujemy: Pątnów (oba wpisy GEM), KGHM, Katowice, Żarnowiec (decyzja Ani 18.12.2026).
- Inwestor i technologia – według dokumentów z tabeli niżej, nie według GEM.

**Dokumenty – poziom 3 – Ania przeczytała źródła 18.12.2026 (wszystko zgodne):**

| Dokument | Data | Adres | Punkty | Poziom |
|---|---|---|---|---|
| Ministerstwo Klimatu i Środowiska, komunikat o decyzji zasadniczej dla PEJ (gov.pl, decyzja z 11.07.2023) | 12.07.2023 | https://www.gov.pl/web/klimat/pej-z-pozytywna-decyzja-zasadnicza-ws-budowy-pierwszej-elektrowni-jadrowej-w-polsce | lubiatowo | 3 – Ania przeczytała źródło 18.12.2026 (decyzja zasadnicza 11.07.2023, Minister Klimatu i Środowiska, wniosek PEJ, AP1000) |
| Polskie Elektrownie Jądrowe, komunikat o wniosku do Prezesa PAA o zezwolenie na budowę (AP1000, 3 bloki, łącznie 3750 MWe) | 31.03.2026 | https://pej.pl/dla-mediow/aktualnosc/polskie-elektrownie-jadrowe-zlozyly-wniosek-o-zezwolenie-na-budowe-elektrowni-jadrowej-na-pomorzu/ | lubiatowo | 3 – Ania przeczytała źródło 18.12.2026 (wniosek do Prezesa PAA, gmina Choczewo, Lubiatowo-Kopalino, 3 jednostki AP1000, 3750 MWe) |
| Orlen Synthos Green Energy, komunikat o 6 decyzjach zasadniczych dla spółek celowych OSGE (BWRX-300, łącznie 24 reaktory) | 7.12.2023 | https://osge.com/osge-z-szescioma-decyzjami-zasadniczymi/ | wloclawek, stawy-monowskie, ostroleka, dabrowa-gornicza, nowa-huta, tarnobrzeg-stalowa-wola | 3 – Ania przeczytała źródło 18.12.2026 (6 decyzji zasadniczych, łącznie 24 reaktory BWRX-300 (GE-Hitachi), spółki celowe OSGE, 6 lokalizacji) |

**Licznik postępu budowy (plan 9.4 / W1; decyzje Ani 1.01.2027: tylko Lubiatowo-Kopalino, blok 1, w okienku punktu).** Pole `licznik` w `public/data/atom-planowane.json`; lista 7 kroków – `src/atom-kroki.js`. Liczy się tylko krok potwierdzony dokumentem (`potwierdzone` – dziś puste, 0/7). Nowy krok dopisujemy tylko z dokumentem przeczytanym przez Anię (poziom 3). Sprawdzian: `scripts/testy-atom.mjs`.

| Dokument | Data | Adres | Do czego | Poziom |
|---|---|---|---|---|
| Państwowa Agencja Atomistyki, komunikat „Termin uzupełnienia wniosku o wydanie zezwolenia na budowę elektrowni jądrowej w lokalizacji Lubiatowo-Kopalino przedłużony na wniosek spółki Polskie Elektrownie Jądrowe” | 2.12.2026 | https://www.gov.pl/web/paa/termin-uzupelnienia-wniosku-o-wydanie-zezwolenia-na-budowe-elektrowni-jadrowej-w-lokalizacji-lubiatowo-kopalino-przedluzony-na-wniosek-spolki-polskie-elektrownie-jadrowe | `licznik.postepowanie` (27.11.2026 Prezes PAA wyznaczył termin uzupełnienia braków: 27.02.2027) | 3 – Ania przeczytała źródło 1.01.2027 (zgodne) |
| Państwowa Agencja Atomistyki, „Licencjonowanie obiektów jądrowych” (bez daty na stronie) | odczyt 1.01.2027 | https://www.gov.pl/web/paa/licencjonowanie-obiektow-jadrowych | kroki 1 i 3 (zezwolenia Prezesa PAA na budowę – 24 mies., rozruch – 9 mies.; eksploatacja – 6 mies., likwidacja – 9 mies., liczone od wszczęcia postępowania) | 3 – Ania przeczytała źródło 1.01.2027 (zgodne) |
| Prawo atomowe, tekst jednolity Dz.U. 2026 poz. 1, art. 4 ust. 1 pkt 2 („budowie, rozruchu, eksploatacji lub likwidacji obiektów jądrowych”) | 7.11.2025 (obwieszczenie) | https://eli.gov.pl/api/acts/DU/2026/1/text.pdf | podstawa kroków 1, 3 i 7 | 3 – Ania przeczytała art. 4 ust. 1 pkt 2 1.01.2027 (zgodne); uwaga: zmiana Dz.U. 2026 poz. 1097 (od 2.09.2026) nie jest jeszcze w tekście jednolitym |

**Współrzędne:** skopiowane z `public/data/zrodla-gem.geojson` (Global Energy Monitor, Global Integrated Power Tracker, September 2026 release, CC BY 4.0 – wpis wyżej), dokładność „approximate”; w okienku „lokalizacja przybliżona (współrzędne według GEM)”. Nazwa w GEM → punkt: Lubiatowo-Kopalino → lubiatowo, Włocławek → wloclawek, Stawy Monowskie → stawy-monowskie, Ostrołęka → ostroleka, Dąbrowa Górnicza → dabrowa-gornicza, Nowa Huta → nowa-huta, Tarnobrzeg Special Economic Zone → tarnobrzeg-stalowa-wola (zgodność pilnuje `scripts/testy-atom.mjs`).

## Inspiracje (bez kopiowania kodu)

- **God's Eye View**, Bilawal Sidhu, https://github.com/bilawalsidhu/gods-eye-view, licencja MIT (kod). Inspiracja dla wyglądu i zaufania do danych: linijka „źródło i data” w okienkach, liczniki i stan danych przy warstwach, typografia o stałej szerokości z małymi etykietami wielkimi literami, panele „szkło”, narożniki ramek. Kod OSIRIS jest napisany od nowa – żaden fragment nie jest skopiowany. Nie przejmujemy efektów NVG/FLIR/CRT: FLIR w God's Eye View pokazuje „temperaturę” wyliczoną z jasności obrazu, a NVG znacznik „REC” – sugerują pomiar i nagrywanie, których nie ma.
- Przeczytane 20.11.2026 (lokalny klon do odczytu, bez uruchamiania).
- **Strona tytułowa OSIRIS (od 20.11.2026)** – inspiracja stylem God's Eye View: ciemne tło, cienki wielki tytuł z rozstrzelonymi literami, małe etykiety czcionką o stałej szerokości, cienkie ramki, kolorowe chipy, rząd liczb, zegar w rogu, obracający się globus z turkusowo-niebieską poświatą atmosfery. Nie kopiujemy kodu, logo, tekstów ani układu 1:1 – teksty, układ, kolory danych (złoto, zieleń, czerwień węgla…) i liczby są nasze; czcionki: nasze Inter i JetBrains Mono.

## Czcionki (nie są źródłem danych – dla porządku licencji)

- **Inter** i **JetBrains Mono**, SIL Open Font License 1.1. Pliki z paczek npm `@fontsource/inter` 5.3.0 i `@fontsource/jetbrains-mono` 5.3.0 (przypięte wersje), tylko zestawy znaków „latin” i „latin-ext” (polskie litery), grubości 400 i 600 – deklaracje w `src/czcionki.css`. Teksty licencji: `public/licencje/OFL-Inter.txt`, `public/licencje/OFL-JetBrains-Mono.txt` (trafiają do gotowej strony razem z czcionkami; link w stopce). Czcionki są na naszym serwerze – przeglądarka widza nie łączy się z Google Fonts.
- **Outfit** (tylko logo SOURCE, od 26.11.2026 – zmiana nazwy, decyzja Ani), SIL Open Font License 1.1, grubość 300, tylko zestaw „latin” (w logo nie ma polskich liter). Plik `public/fonts/outfit-latin-300-normal.woff2` – **13 956 B**, SHA-256 `ef88e74f63ce75b54cce4d5a4087c6f180750b9ebae6ab6e5bf2a9939bf6958f`, z paczki `@fontsource/outfit` **5.3.0** (licencja OFL-1.1, bez skryptów instalacyjnych i zależności – rejestr npm, 26.11.2026), pobrany **bez npm** z kopii paczki na jsDelivr (wersja przypięta w adresie): https://cdn.jsdelivr.net/npm/@fontsource/outfit@5.3.0/files/outfit-latin-300-normal.woff2. Licencja: `public/licencje/OFL-Outfit.txt` – 4 387 B, SHA-256 `0e5fcef5d93bfcae273c11c00f0bb453d3b5491860e1ac8b658767b7577c938f` („Copyright 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts)”), z https://cdn.jsdelivr.net/npm/@fontsource/outfit@5.3.0/LICENSE; link w stopce. Deklaracja: `src/czcionki.css`. Plik na naszym serwerze – przeglądarka widza nie łączy się z Google Fonts ani z jsDelivr. Data sprawdzenia: 26.11.2026 · Poziom weryfikacji: 1.
