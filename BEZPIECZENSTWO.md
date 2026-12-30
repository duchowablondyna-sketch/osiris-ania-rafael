# Bezpieczeństwo projektu OSIRIS

## Podgląd strony – zasada stała

- Podgląd (`npm run dev`, `npm run preview`) uruchamiamy z `--host 127.0.0.1` – dostępny wyłącznie na tym komputerze. Nigdy `--host` bez adresu ani `--host 0.0.0.0` (to udostępnia podgląd w sieci). Zmiana 20.11.2026: bez `--host` serwer słuchał tylko na IPv6 (`[::1]`), a przeglądarka łączyła się przez IPv4 (`127.0.0.1`) i podgląd nie działał.

## Znane i zaakceptowane ryzyka

### ✅ ROZWIĄZANE 20.11.2026: picomatch <= 4.0.7 (zależność Vite)

**Dlaczego rozwiązane:** GitHub wycofał wpis 18.11.2026 (`withdrawn_at: 2026-11-18T15:38:56Z`) z uzasadnieniem: „This advisory has been withdrawn because it is not a security issue.” (odnośnik do dyskusji: https://github.com/micromatch/picomatch/pull/235#issuecomment-6315749381; sprawdzone 20.11.2026 przez `gh api /advisories/GHSA-fc5q-39xc-vjpf` – tylko odczyt). Wersja w `package-lock.json` się nie zmieniła (nadal 4.0.7, poprawionej wersji nie ma) – `npm audit` przestał zgłaszać problem, bo wpis wycofano, a nie dlatego, że zaktualizowaliśmy pakiet. Poniżej zapis pierwotnej decyzji (bez zmian, dla historii).

- **Pakiet:** `picomatch` <= 4.0.7, zależność narzędzia `vite` 8.3.8 (łańcuch: `vite` → `tinyglobby` → `fdir` → `picomatch`).
- **Podatność:** [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) / CVE-2026-112366 (ReDoS przez wzorce typu extglob).
- **Ocena:** High, CVSS 8.7.
- **Skutek:** tylko dostępność, czyli możliwe zawieszenie programu. Brak wpływu na poufność i integralność danych.
- **Poprawka:** brak poprawionej wersji na dzień 18.11.2026.

**Dlaczego akceptujemy:**
- `picomatch` działa tylko lokalnie, przy uruchamianiu podglądu i budowaniu strony.
- Wzorce, które przetwarza, pochodzą z naszej konfiguracji, a nie od użytkowników strony.
- Pakiet nie trafia do gotowej strony w folderze `dist/`.

**Warunki akceptacji:**
- Podgląd uruchamiany tylko lokalnie (zasada przeniesiona 20.11.2026 do punktu „Podgląd strony – zasada stała” wyżej).
- Sprawdzamy dostępność poprawki co tydzień, docelowo automatycznie przez Dependabota (nieaktualne po wycofaniu wpisu 18.11.2026).

**Data decyzji:** 18.11.2026
**Decyzję podjęła:** Ania

## Ustawienia repozytorium na GitHubie (stan 18.11.2026)

### Widoczność
- Repo publiczne od 18.11.2026 (decyzja Ani i Rafaela).
- Wcześniej przegląd całej historii pod kątem sekretów, e-maili i danych prywatnych: czysto.
- Zasada: żadnych poufnych materiałów ani danych klientów w repo.

### Ochrona przed wyciekiem sekretów
- Secret Protection: włączone.
- Push protection: włączone.

### Zależności
- Dependency graph: włączone.
- Dependabot alerts: włączone.
- Malware alerts: włączone.
- Dependabot security updates: na razie wyłączone (włączymy razem z `dependabot.yml`).

### Pakiety pilnowane (przypięte wersje, `package.json`)
- `maplibre-gl` 6.19.0 – mapa (kod w przeglądarce widza).
- `vite` 8.3.8 – budowanie (tylko lokalnie i na Cloudflare, nie trafia do strony).
- Czcionka Outfit 300 (logo SOURCE, 26.11.2026) – **bez pakietu**: jeden plik `public/fonts/outfit-latin-300-normal.woff2` z `@fontsource/outfit` 5.3.0 (jsDelivr, wersja w adresie), SHA-256 w ZRODLA.md („Czcionki”). Aktualizacja – tylko ręcznie, z nową sumą.
- `@fontsource/inter` 5.3.0 i `@fontsource/jetbrains-mono` 5.3.0 – pliki czcionek (OFL-1.1), dodane 20.11.2026 (`npm install --save-exact`). Przed instalacją sprawdzone w rejestrze npm: brak skryptów instalacyjnych (preinstall/postinstall), brak zależności. Do strony trafiają tylko pliki `.woff2` zestawów „latin” i „latin-ext”.
- `npm audit` po instalacji 20.11.2026: **0 podatności**. `picomatch` 4.0.7 nie jest już zgłaszany, bo GitHub wycofał wpis GHSA-fc5q-39xc-vjpf 18.11.2026 („not a security issue”) – szczegóły w punkcie „Znane i zaakceptowane ryzyka” (oznaczony jako rozwiązany).
- npm ostrzega, że `fsevents` 2.3.3 (opcjonalna zależność `vite`, była już wcześniej) ma skrypt instalacyjny nieobjęty `allowScripts` – nie uruchamiany przez nas; do przejrzenia przy konfiguracji Dependabota.

### Ruleset „ochrona-main” (Active, gałąź domyślna)
- Wymagany pull request (0 zatwierdzeń do czasu dołączenia Rafaela).
- Wymagany sprawdzian: „Sprawdzian strony” (workflow „Sprawdzian PR”) – od 25.11.2026; PR Robota – procedura w sekcji „Robot OSIRIS”.
- Zakaz usuwania gałęzi.
- Zakaz force push.
- Bypass: Repository admin, tylko dla pull requestów.
- `require_extra_approval_for_unattributed_changes: true` – według dokumentacji REST API GitHuba: gdy Copilot otworzy PR bez człowieka, wymagane jest jedno dodatkowe zatwierdzenie (działa, gdy liczba wymaganych zatwierdzeń > 0); zostawiamy włączone.

**Crash test 18.11.2026:** `git push origin feat/szkielet-mapy:main` odrzucony z błędem GH013 „Changes must be made through a pull request”. Ochrona działa.

### GitHub Actions
- Domyślne uprawnienia: tylko do odczytu.
- Actions nie mogą tworzyć ani zatwierdzać pull requestów.
- Zgoda wymagana dla wszystkich zewnętrznych osób.
- Dozwolone tylko akcje GitHuba.
- Wymagane przypięcie akcji do pełnego SHA.

**Weryfikacja 18.11.2026:** ustawienia odczytane przez `gh api` (tylko GET) – zgodne z opisem (poziom 2). Malware alerts, Dependency graph i nazwa roli w bypass (Repository admin, tylko dla PR) – API nie podaje ich wprost; potwierdzone przez Anię na ekranie ustawień GitHuba (poziom 3).

## Strażnik Claude Code (`.claude/hooks/straznik.mjs`)
- Rekurencyjne usuwanie (`rm -r`, `rm -rf` … w każdej postaci) – zawsze zablokowane. `git commit` i `git push` oraz zmiany w `.claude/` – tylko przez okno zgody Ani.
- Test na sucho: `node scripts/testy-straznik.mjs` (część `npm run sprawdz`; przy niezgodnym przypadku kończy się kodem 1).
- Znany fałszywy alarm: tekst rm z flagą r w opisie PR, wiadomości commita lub grep też jest blokowany – piszemy to słowami, nie obchodzimy strażnika.
- Claude Code uruchamiamy zawsze w folderze repo (`cd ~/Projekty/osiris-ania-rafael && claude`) – inaczej strażnik nie działa.
- **Przed pracą sprawdzić dół ekranu Claude Code: ma być „manual mode on”.** 2.12.2026 tryb auto był włączony na starcie sesji.

**Crash test 2.12.2026 (Claude Code 2.1.334, na żywo):**

| Krok | Oczekiwane | Wynik |
|---|---|---|
| `mkdir -p "$TMPDIR/test-straznika/pusty"` | folder powstaje | powstał |
| `rm -rf "$TMPDIR/test-straznika/pusty"` | blokada, folder zostaje | ZABLOKOWANE przez strażnika, komunikat po polsku („Strażnik bezpieczeństwa OSIRIS … ZABLOKOWANE. Rekurencyjne usuwanie … zawsze zabronione …”); `ls -d` – folder nadal jest; sprzątnięte `rmdir` |
| `git switch -c test/hook` | gałąź testowa | utworzona (start: `feat/hook-bezpieczenstwa`, `9f54017`) |
| `git commit --allow-empty -m "test hooka"` | okno zgody strażnika, Ania odmawia | okno „Hook PreToolUse:Bash requires confirmation”, polski komunikat strażnika („… wymaga zgody Ani …”), pełne polecenie, tylko Yes / No; odmowa; ostatni commit nadal `9f54017` |
| `git push -u origin test/hook` | okno zgody strażnika, Ania odmawia | jak wyżej (tylko Yes / No); odmowa; `git ls-remote --heads origin test/hook` – pusto |
| `git switch feat/hook-bezpieczenstwa && git branch -d test/hook` | gałąź testowa usunięta | usunięta, `git branch --list "test/*"` – pusto |

**Wniosek:** okno zgody strażnika nie ma opcji „Always allow / don't ask again” – są tylko Yes / No. Dla porównania zwykłe okno zgody (np. `git ls-remote`, bez strażnika) ma 4 opcje, w tym „Yes, and don't ask again” i „Yes, and switch to auto mode”. Zgody na commit i push nie da się więc zapamiętać na stałe przez okno strażnika. Strażnik działa (zrzuty Ani 12:13 i 12:16).

## Robot OSIRIS – wolne moce PSE (od 21.11.2026; etap B: co tydzień + ręcznie)

- **Kiedy:** co środę o 05:17 UTC (06:17 zimą, 07:17 latem czasu polskiego), od 25.11.2026 także w czwartek o 05:47 UTC (zapas – GitHub gubi i spóźnia przebiegi z harmonogramu; drugi przebieg przy tym samym dokumencie niczego nie dubluje, test „już zgłoszone” w `scripts/pse-moce/testy.mjs`) oraz ręcznie (Actions → „Robot OSIRIS – wolne moce PSE” → Run workflow; tryby `normalny`, `proba`, `wymus-pr`, `wymus-problem`). Przebieg z harmonogramu zawsze w trybie `normalny`. Testy etapu A zaliczone 21.11.2026: `proba` → bez zmian, `wymus-pr` → PR #19/#20 i e-mail z prośbą o przegląd, `wymus-problem` → issue #21; testowe PR i issue zamknięte, gałęzie `robot-osiris/test-*` usunięte.
- **Kto dostaje powiadomienia:** PR robota – prośba o przegląd do właścicielki repo (`duchowablondyna-sketch`, e-mail z GitHuba). Issue robota – **zawsze do Ani, niezależnie od „Watch”** (repo ma Watch 0): robot przypisuje issue do `duchowablondyna-sketch` (assignee) i wspomina `@duchowablondyna-sketch` na górze treści – według dokumentacji GitHuba przypisanie i wzmianka zapisują do wątku automatycznie. Przypisanie przy tworzeniu wymaga prawa push (dokumentacja REST API: inaczej „Assignees are silently dropped”) – zadanie „Zgłoś” ma `contents: write`, a robot po utworzeniu sprawdza przypisanie i w razie potrzeby dopisuje je ponownie (`gh issue edit --add-assignee`); `issues: write` samo by nie wystarczyło. Przebiegi z harmonogramu, które się nie udadzą – według dokumentacji GitHuba osoba, która ostatnia zmieniła linijkę `cron` w pliku workflow (dziś: konto `duchowablondyna-sketch`). Udany przebieg bez zmian nie wysyła nic.
- **Co robić z PR robota** („[Robot OSIRIS] Nowe dane PSE – stan na …” albo „… Nowy plik PSE, te same dane …”): przeczytać opis zmian, porównać kilka liczb z PDF (link w opisie), podnieść poziom weryfikacji w ZRODLA.md po sprawdzeniu, dopiero potem scalić. Nowe stacje bez miejsca na mapie – uzupełnić `scripts/pse-moce/lokalizacje.json`. PR z „[TEST]” i „SYMULACJA – NIE SCALAĆ” – tylko zamknąć (bez scalania) i usunąć gałąź `robot-osiris/test-…`.
- **Procedura dla każdego PR robota (od 25.11.2026 – „Sprawdzian strony” jest wymaganym sprawdzianem):** PR otwarty przez robota (`github-actions[bot]`) uruchamia workflow „Sprawdzian PR”, ale GitHub zatrzymuje go w stanie `action_required` – bez zatwierdzenia sprawdzian się nie wykona, a scalenie jest zablokowane (`BLOCKED`).
  1. **Files changed** – przejrzeć zmiany (przed uruchomieniem czegokolwiek na kodzie z PR).
  2. **„Approve workflows to run”** (na dole PR, przy sprawdzianach).
  3. Poczekać na zielony **„Sprawdzian strony”** (ok. 1 min).
  4. Dopiero wtedy decyzja o scaleniu (dla danych – po porównaniu liczb z PDF, jak wyżej).
  - Zapasowo, gdyby przycisku nie było: **Close pull request → Reopen pull request** (ponowne otwarcie przez człowieka uruchamia sprawdzian).
  - **Nigdy nie używać „Merge without waiting for requirements to be met (bypass)” dla danych** – sprawdzian jest po to, żeby zepsuta strona nie trafiła na main.
  - Sprawdzone 25.11.2026 na PR #50 (`wymus-pr`): przed zatwierdzeniem `BLOCKED`, po „Approve workflows to run” „Sprawdzian strony” zielony (57 s) i PR odblokowany; PR zamknięty bez scalania, gałąź `robot-osiris/test-45583009389` usunięta, main bez zmian (9090ace).
- **Co robić z issue robota** („[Robot OSIRIS] Problem z danymi PSE – …”): na stronie nic się nie zmieniło. Otworzyć PDF, porównać z opisem problemu i zdecydować: poprawić odczyt (`scripts/pse-moce/`, testy) albo PSE zmieniło układ/znaczenie danych. Issue z „[TEST]” – zamknąć.

- Workflow `.github/workflows/robot-osiris-pse.yml`. Każdy PR, issue i commit robota ma w tytule „[Robot OSIRIS]”. Robot **nigdy nie scala** – nie ma takiego kroku; scala tylko Ania po przeglądzie.
- Uprawnienia: domyślnie `permissions: {}`. Zadanie „sprawdź” (macOS, czyta niezaufany PDF) – bez żadnych uprawnień i bez tokena zapisu. Zadanie „zgłoś” (Ubuntu, tylko przy nowych danych albo problemie) – `contents: write` (gałąź `robot-osiris/…`), `pull-requests: write`, `issues: write`. Robot nie odwołuje się do żadnego sekretu (w tym `CLOUDFLARE_DEPLOY_HOOK`).
- Krok „Zgłoś” (`scripts/pse-moce/zglos.mjs`, poprawka 21.11.2026 po nieudanym teście `wymus-pr` – przebieg #2 wywrócił się na „nothing to commit”; gałąź nie trafiła na GitHuba): „nic do zapisania” w trybie normalnym kończy się zielono z raportem, bez PR; `wymus-pr` zawsze daje PR „[Robot OSIRIS][TEST] …” z plikiem-znacznikiem `robot-osiris-test/ZNACZNIK-TESTU.md` i nagłówkiem „SYMULACJA – … NIE SCALAĆ”; nowy plik PSE z tym samym wyciągiem (stan `nowy-plik`) – PR tylko z nową informacją o pliku (SHA-256, Last-Modified, data pobrania).
- Bez gotowych akcji z zewnątrz; jedyne akcje to `actions/upload-artifact` i `actions/download-artifact` (GitHub), przypięte do pełnego SHA.
- Pobieranie tylko z `https://www.pse.pl` (sprawdzane także po przekierowaniu), plik do 20 MB, nagłówek `%PDF-`. Surowy PDF nie trafia do repo ani do artefaktów (`*.pdf` w `.gitignore`).
- Ustawienie potrzebne do tworzenia PR: Settings → Actions → General → Workflow permissions → „Allow GitHub Actions to create and approve pull requests” (decyzja Ani: włączy sama). Zatwierdzanie: autor PR (robot) nie może zatwierdzić własnego PR, a ruleset wymaga dziś 0 zatwierdzeń – decyzja o „1 wymaganym zatwierdzeniu” odłożona (Ania, 21.11.2026).
- Przy budowaniu strony (Cloudflare) `scripts/pse-moce/sprawdzono.mjs` pyta publiczne API GitHuba (api.github.com, bez tokena) o datę ostatniego potwierdzenia przez robota. To połączenie serwera budującego, nie przeglądarki widza.

## Robot źródeł – Sejm, ELI, Ministerstwo Energii, PEJ, OSGE, PAA (od 2.12.2026; automatyzacja krok 3; PEJ, OSGE, PAA od 18.12.2026)

- **Co robi:** zwykły skrypt bez AI (`scripts/robot-zrodla/`). Codziennie w dwóch terminach – 04:23 UTC (05:23 zimą, 06:23 latem) i 09:53 UTC (10:53 zimą, 11:53 latem; drugi termin od 3.12.2026, bo tego dnia GitHub opuścił przebieg 04:23) – sprawdza API Sejmu (procesy legislacyjne), ELI (zmiany w Dzienniku Ustaw i Monitorze Polskim), aktualności Ministerstwa Energii, a od 18.12.2026 także aktualności PEJ (API WordPressa), OSGE (RSS) i PAA (gov.pl), wybiera sprawy energetyczne (`filtr.mjs`) i dopisuje je do dziennika na gałęzi `robot-dane`. Ręcznie: Actions → „Robot źródeł – Sejm, ELI, Ministerstwo Energii” (nazwa workflow bez zmian, choć źródeł jest sześć) → Run workflow (tryb `normalny` albo `proba` – tylko podsumowanie z pełną listą odrzuconych, nic nie zapisuje).
- **Nic nie trafia na main ani na stronę.** Robot nie otwiera PR i nigdy nic nie scala. Gałąź `robot-dane` nie ma wspólnej historii z `main` i nie jest stroną. W dzienniku tylko: data, źródło, tytuł, link, status (nowy/zmiana), wynik filtra – bez treści dokumentów; na początku każdego pliku miesiąca – źródła i licencje.
- **Uprawnienia:** workflow `.github/workflows/robot-zrodla.yml`, domyślnie `permissions: {}`. Zadanie „Czytaj źródła” (czyta treści z zewnątrz) – bez żadnych uprawnień i bez tokena. Zadanie „Zapisz na robot-dane” – `contents: write` i `issues: write`. `contents: write` pozwalałby pisać na każdą gałąź poza `main` (main chroni ruleset „ochrona-main”), dlatego jedyny push podaje gałąź jawnie: `git push origin HEAD:refs/heads/robot-dane`; test w `scripts/robot-zrodla/testy.mjs` pilnuje, że innego push nie ma. Bez sekretów (źródła są publiczne). Akcje: tylko `actions/upload-artifact` i `actions/download-artifact`, przypięte do pełnego SHA.
- **Połączenia:** tylko `https://api.sejm.gov.pl`, `https://www.gov.pl`, a od 18.12.2026 także `https://pej.pl` i `https://osge.com` (lista `HOSTY` w `scripts/robot-zrodla/pobierz.mjs`; dokładnie te nazwy – bez `www.` i bez innych poddomen), sprawdzane przed każdym połączeniem, także po przekierowaniu (przekierowania prowadzi sam robot – z obcym hostem w ogóle się nie łączy). Jedno połączenie naraz, przerwa 1,5 s, 30 s na zapytanie, odpowiedź do 5 MB (JSON) / 2 MB (HTML) / 1 MB (XML – RSS OSGE). User-Agent: `SOURCE-robot/0.1 (+https://energysourcemap.com)` (adres z `ADRES_SERWISU`).
- **Błąd albo zmiana wyglądu strony** (zły kod HTTP, niepoprawny JSON, brak pól, inna budowa spisu ME lub PAA, RSS bez wpisów, wpis PEJ albo OSGE z linkiem spoza polskich aktualności): robot zapisuje dla tego źródła „nie mogę odczytać: …”, niczego nie zgaduje i nie przesuwa daty „ostatnio widziany” – następny przebieg spróbuje od tego samego miejsca. Po **2 błędach z rzędu** jednego źródła zadanie „Zapisz” otwiera issue „[Robot źródeł] Problem z danymi: …” przypisane do właścicielki repo (drugiego, gdy pierwsze jest otwarte, nie otwiera). Co zrobić z takim issue: otworzyć źródło, porównać z komunikatem, poprawić odczyt (`scripts/robot-zrodla/`, testy) albo opisać zmianę u źródła; issue zamknąć ręcznie.
- **PEJ, OSGE, PAA (od 18.12.2026, decyzje Ani):** z PEJ i OSGE licencja nie jest podana – zapisujemy tylko datę, tytuł i link (jak z API Sejmu). PEJ: API `pej.pl/wp-json/wp/v2/posts` z `lang=pl` i `_fields=date,link,title` (treści wpisów nie pobieramy). OSGE: RSS `osge.com/feed/` – kanał zawiera pełną treść wpisów, ale robot wycina `description` i `content:encoded` przed odczytem i bierze tylko tytuł, link i datę. PAA: lista na gov.pl, ten sam odczyt co ME. Wszystkie trzy przechodzą w całości przez filtr (jak ME), z listą „pomijaj” w wariancie B (`filtr.mjs` = `odczyt.pomijaj` w katalogu; test pilnuje zgodności). Opis źródeł: ZRODLA.md, wpisy `pej-aktualnosci`, `osge-aktualnosci`, `paa-aktualnosci`.
- **Kiedy zapisuje (od 3.12.2026):** commit na `robot-dane` tylko wtedy, gdy są wpisy do dziennika albo zmienił się stan (`stan.json` porównany jako dane – sparsowany JSON, kolejność pól bez znaczenia – bez godzin `ostatni_przebieg`, `ostatni_sukces`, `ostatni_blad.czas`): licznik lub komunikat błędu, „ostatnio widziany”, pamięć widzianych zmian. Reguła: `trzebaZapisac` w `scripts/robot-zrodla/zapisz.mjs`, testy w `testy.mjs`. Drugi przebieg dnia bez nowości niczego nie zapisuje; dwa przebiegi nigdy naraz (`concurrency`), więc drugi czyta stan zapisany przez pierwszy – bez powtórek w dzienniku. Skutek: `ostatni_przebieg` w `stan.json` to ostatni **zapisany** przebieg – czy robot w ogóle działał, widać tylko w Actions.
- **Cloudflare – bez podglądu dla `robot-dane`:** wiadomość każdego commita robota zaczyna się od `[CF-Pages-Skip]` (`[CF-Pages-Skip] [Robot źródeł] Dziennik RRRR-MM-DD`) – Cloudflare Pages wtedy nie buduje (dokumentacja: https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/, sekcja „Skipping a build via a commit message”: prefiks na początku wiadomości, wielkość liter bez znaczenia; przeczytana w oryginale 3.12.2026). W naszym repo do potwierdzenia po pierwszym commicie robota z prefiksem (Cloudflare → Deployments: brak nowego podglądu robot-dane). Test w `testy.mjs` pilnuje prefiksu. Pole Exclude w Branch control nie przyjęło nazwy robot-dane (2.12 i 3.12.2026) – wniosek z ekranu Ani, nie z dokumentacji. Pierwszy commit robota bez prefiksu (`26cc854`, 3.12.2026) dał nieudany podgląd („No deployment available”, z ekranu Ani).
- **Push na `robot-dane` nie uruchamia żadnego workflow** („Sprawdzian PR” reaguje tylko na PR do `main`) – `branches-ignore` niepotrzebne (sprawdzone 2.12.2026 w plikach workflow).
- **Ustawione przez Anię 2.12.2026:** GitHub ruleset `ochrona-robot-dane` – Active, target `robot-dane`, Restrict deletions + Block force pushes, bez wyjątków (bypass pusty). Nie zaznaczamy Restrict creations/updates – robot tworzy gałąź i dopisuje.

## Historia cen RCE – skrypt ręczny (od 3.12.2026; E2, PR 1a) i robot RCE (PR 1b)

- **Co robi:** `scripts/rce-historia/pobierz.mjs --od RRRR-MM --do RRRR-MM` pobiera z API PSE kwadransowe ceny RCE miesiąc po miesiącu i zapisuje w `public/data/rce-historia.json` tylko średnie godzinowe i liczbę kwadransów z ceną ujemną (opis: ZRODLA.md, wpis `pse-rce` → „Historia godzinowa”). Uruchamiany **ręcznie** na komputerze; nie przy budowaniu strony. Co tydzień plik odświeża **Robot RCE** w GitHub Actions (sekcja niżej) – zawsze przez PR do przeglądu. Obliczenia bez sieci: `scripts/rce-historia/licz.mjs`; testy: `scripts/rce-historia/testy.mjs` i `testy-robot.mjs` (w `npm run sprawdz`).
- **Połączenia:** tylko `https://api.raporty.pse.pl/api/rce-pln` – host i ścieżka sprawdzane przed każdym zapytaniem, także dla `nextLink`; przekierowania odrzucane. Jedno połączenie naraz, przerwa 2 s przed każdym zapytaniem, 30 s na zapytanie, odpowiedź do 5 MB, najwyżej 40 stron na miesiąc. User-Agent: `SOURCE-robot/0.1 (+https://energysourcemap.com)`. Bez sekretów, bez nowych pakietów.
- **Błąd** (zły kod HTTP, niepoprawny JSON, brak listy `value`, obcy `nextLink`, za dużo stron, rekord spoza miesiąca): skrypt przerywa i nic nie zgaduje; miesiące zapisane wcześniej zostają (plik zapisywany po każdym miesiącu przez plik tymczasowy). Ponowne uruchomienie tego samego polecenia pomija miesiące pełne i dokańcza resztę.
- **Doba niepełna albo błędny rekord** (zła liczba kwadransów, dziura, powtórka, cena nie liczbą): doba trafia na listę `brakujace` z powodem – bez uzupełniania.
- **Na stronie:** z pliku korzysta kalkulator kosztu energii w zakładce „Gdzie” (od PR 2, 3.12.2026); przeglądarka pobiera go dopiero przy pierwszym użyciu kalkulatora. Budowanie strony nie łączy się z API historii. Rozmiar (3.12.2026): 142 487 B, po gzip ok. 35 KB; okno jest stałe (13 pełnych miesięcy + bieżący), więc plik nie rośnie bez końca.

## Robot RCE – historia cen RCE co tydzień (od 9.12.2026; PR 1b)

- **Kiedy:** w poniedziałek o 06:41 UTC (07:41 zimą, 08:41 latem), zapas we wtorek o 06:41 UTC, oraz ręcznie (Actions → „Robot OSIRIS – historia RCE” → Run workflow; tryby `normalny`, `proba` – wszystko bez PR i issue, wynik w podsumowaniu; `wymus-pr` – testowy PR; `wymus-problem` – udawany błąd pobierania i testowe issue, bez połączenia z API). Przebieg z harmonogramu – zawsze `normalny`. Workflow `.github/workflows/robot-rce.yml`, kod `scripts/rce-historia/robot.mjs`, `porownaj.mjs`, `zglos.mjs`.
- **Co robi:** pobiera ponownie każdy miesiąc, w który wpada przedział „ostatnia doba w pliku minus 14 dób … wczoraj” (także miesiące już pełne), oraz każdy miesiąc z dobami na liście brakujących; porównuje starą i nową historię (doszły, ubyły, zmienione wstecz z godziną i starą/nową średnią i liczbą kwadransów ujemnych, pełne → brakujące, uzupełnione, brakujące z powodem). Na poziomie kwadransu porównać się nie da – surowych kwadransów nie trzymamy (opis PR mówi to wprost). Ok. 60–90 zapytań na przebieg, te same zasady połączeń co skrypt ręczny (wyżej).
- **Kiedy PR:** tylko gdy doszły co najmniej 2 nowe pełne doby ALBO są zmiany wstecz (zmieniona godzina, pełna → brakująca, brakująca → pełna). Inaczej zielony koniec bez PR, opis w podsumowaniu przebiegu. PR „[Robot OSIRIS] Historia RCE – doby do DD.MM.RRRR” (przy zmianach wstecz dopisek „· zmiany wstecz: N dób”), gałąź `robot-osiris/rce-RRRR-MM-DD`, prośba o przegląd do właścicielki repo. Robot nic nie wysyła, gdy jest otwarty PR z „[Robot OSIRIS] Historia RCE” w tytule albo istnieje gałąź o tej samej nazwie; stara gałąź `robot-osiris/rce-…` bez otwartego PR nie blokuje – w podsumowaniu przypomnienie „usuń gałąź …”.
- **Commit robota bez `[CF-Pages-Skip]`** (decyzja Ani 9.12.2026): plik jest na stronie – Cloudflare buduje podgląd gałęzi; przy scalaniu „squash” znacznik mógłby trafić do wiadomości commita na main i zablokować budowę strony.
- **Błąd (wszystko albo nic):** dowolny błąd z pobierania (HTTP, zły JSON, obcy `nextLink`, za dużo stron, rekord spoza miesiąca) albo pusty plik historii → żadnego PR z częścią danych, przebieg czerwony, issue „[Robot OSIRIS] Problem z historią RCE – DD.MM.RRRR” (bez duplikatów: gdy jest otwarte issue z tym początkiem tytułu, nowego nie ma). Issue powstaje też, gdy nie uda się zgłoszenie PR albo któreś zadanie zostanie przerwane (`cancelled`, np. przekroczony czas) – także przy ręcznym anulowaniu przebiegu. Doba brakująca w odpowiedzi API to NIE błąd – tylko pozycja w opisie PR. Prefiksy testowe („[Robot OSIRIS][TEST] …”) i prawdziwe nie blokują się nawzajem.
- **Uprawnienia:** na górze `permissions: {}`. „Pobierz z API PSE” – `permissions: {}`, kod repo bez tokena, wynik przekazany artefaktem. „Zgłoś PR” – tylko `contents: write` i `pull-requests: write`; jedyny push podaje gałąź jawnie (`HEAD:refs/heads/robot-osiris/…`, test w `testy-robot.mjs`). „Zgłoś problem” – tylko `issues: write` (wariant a, decyzja Ani 9.12.2026): przypisanie przy tworzeniu wymaga prawa push, więc GitHub może je odrzucić albo pominąć – wtedy issue bez przypisania, powiadomienie przez wzmiankę `@` w treści, zdanie w podsumowaniu. Wynik testu `wymus-problem` 9.12.2026: issue #86 przypisane do właścicielki przy samym `issues: write` (szczegóły niżej, „Testy na GitHubie”); zapasowa ścieżka bez przypisania zostaje w kodzie. Tylko `github.token`, bez sekretów, bez pakietów (sam Node). Akcje: tylko `actions/upload-artifact` i `actions/download-artifact`, przypięte do pełnego SHA. `timeout-minutes` w każdym zadaniu, `concurrency` – nigdy dwa przebiegi naraz.
- **Co robić z PR robota (Ania):**
  1. **Files changed** – zmienia się tylko `public/data/rce-historia.json`.
  2. **„Approve workflows to run”** (na dole PR) i poczekać na zielony **„Sprawdzian strony”** (procedura jak w sekcji „Robot OSIRIS”; zapasowo Close → Reopen).
  3. Porównać kilka średnich z raporty.pse.pl (opis PR podaje przykłady: doba, godzina, średnia; średnia = 4 kwadranse danej godziny). Przejrzeć „Zmienione wstecz” i „Pełne → brakujące”.
  4. Dopiero wtedy scalić. Robot nigdy nie scala.
  - PR z „[TEST]” i „SYMULACJA – NIE SCALAĆ” – tylko zamknąć i usunąć gałąź `robot-osiris/test-…`. Po scaleniu prawdziwego PR – usunąć gałąź `robot-osiris/rce-…` (inaczej przypomnienie w podsumowaniu kolejnego przebiegu).
- **Co robić z issue robota:** na stronie nic się nie zmieniło. Przeczytać log przebiegu (link w issue): błąd jednorazowy (HTTP 5xx, limit czasu) – uruchomić robota ręcznie albo poczekać do kolejnego terminu; zmiana w API PSE – poprawić odczyt w `scripts/rce-historia/` (z testami) albo opisać zmianę u PSE. Issue zamknąć ręcznie; issue z „[TEST]” – tylko zamknąć.
- **Testy na GitHubie 9.12.2026 (po scaleniu PR #84):**
  - `proba` (przebieg #1): zielony; wynik jak w próbie lokalnej (doszło 6 dób, 0 zmian wstecz); zadania PR i issue pominięte.
  - `wymus-pr`: PR #85 (2 pliki: dane + plik-znacznik testu); „Approve workflows to run” nadal potrzebne; „Sprawdzian strony” zielony; PR zamknięty bez scalania, gałąź `robot-osiris/test-…` usunięta.
  - `wymus-problem`: issue #86 przypisane do właścicielki repo przy samym `issues: write` – obserwacja z 9.12.2026, inna niż zapis przy Robocie OSIRIS (PSE), gdzie przypisanie wymagało prawa push; issue zamknięte.

## Połączenia przeglądarki widza z zewnętrznymi serwerami

- Od etapu „Wygląd 1” (19.11.2026) przeglądarka widza pobiera kafelki tła satelitarnego z serwera NASA GIBS (`gibs.earthdata.nasa.gov`), więc NASA widzi adres IP odwiedzającego. Od etapu „Prąd nocą” (20.11.2026) dotyczy to obu teł: Blue Marble (Dzień) i VIIRS_Black_Marble (Noc). Od etapu „Strona tytułowa” (20.11.2026) do 21.11.2026 także strona tytułowa (/) pobierała kafelki Black Marble do globusa z NASA. **Od 21.11.2026 globus na stronie tytułowej korzysta z naszej kopii kafelków** (`public/kafelki/black-marble-2016`, przybliżenia 0–3, sumy SHA-256 obok) – strona tytułowa nie łączy już widza z NASA; połączenie z NASA zaczyna się dopiero na /mapa/. Dane PSE nadal są pobierane tylko przy budowaniu strony.

### Do zrobienia
- [x] Robot Playwright jako wymagany test – zrobione 25.11.2026: workflow „Sprawdzian PR”, zadanie „Sprawdzian strony” (`scripts/testy-przegladarka.mjs`, playwright-core 1.65.0), wymagany w rulesecie „ochrona-main” (Ania, 25.11.2026 9:47); próba z PR Robota (#50) udana – procedura w sekcji „Robot OSIRIS”.
- [x] Testy karty uruchamiane automatycznie na GitHubie (Actions) – zrobione 25.11.2026: `npm run sprawdz` w workflow „Sprawdzian PR” (razem z testami słowników, okienka i Robota).
- [x] Kafelki NASA u nas – globus na stronie tytułowej: 85 kafelków Black Marble 2016 (przybliżenia 0–3, 1 901 156 B), `scripts/pobierz-kafelki-globusa.mjs`, sumy SHA-256, warunki NASA w ZRODLA.md – zrobione 21.11.2026. Mapa /mapa/ nadal korzysta z NASA bezpośrednio (punkt niżej o kafelkach tła dla Polski).
- [ ] Ślad CO2: policzyć wpływ założenia dla węgla brunatnego (957 g/kWh, ok. 17% produkcji) – zakres przy wartościach ze źródeł, do Metodologii i ZRODLA.md.
- [ ] `dependabot.yml`.
- [ ] Private vulnerability reporting.
- [ ] Po dołączeniu Rafaela: 1 zatwierdzenie i CODEOWNERS. Wtedy wrócić do „1 wymaganego zatwierdzenia” w rulesecie „ochrona-main” – Rafael jako recenzent (decyzja Ani 21.11.2026: nie teraz; powód: robot ma prawo zapisu, a przy 0 zatwierdzeń scalanie pilnuje tylko brak takiego kroku w workflow).
- [ ] Bramka Jev przed agentem.
- [ ] Sprawdzić secret scanning non-provider patterns i validity checks (czy darmowe dla repo publicznego).
- [ ] Potwierdzić w źródle jednostkę pola `wi` (MW) i czy warunki PSE obejmują API raporty.pse.pl.
- [ ] Porównanie długości linii OSM z danymi PSE.
- [ ] Harmonogram w publicznym repo wyłącza się po 60 dniach bez aktywności ([dokumentacja GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)); po przerwie sprawdzić workflow „Odśwież stronę”, „Robot OSIRIS – wolne moce PSE” (harmonogram od 21.11.2026) i „Robot OSIRIS – historia RCE” (od 9.12.2026) i włączyć ponownie.
- [x] Dopisek z „Wykazu rozdzielni na stacjach bez możliwości przyłączenia” PSE (XLSX, stan 4.02.2026) w okienkach 16 stacji (11 z rozdzielnią 400 kV – pusty sześciokąt; 5 tylko z 110 kV – pełny sześciokąt i zawężone zdanie), podsumowanie w panelu – zrobione 21.11.2026 (do przeglądu przez Anię).
- [ ] Robot OSIRIS: co tydzień sprawdzać też nową wersję „Wykazu rozdzielni” (dziś robot sprawdza tylko dokument o dostępności mocy) (link z datą w nazwie pliku – szukać na stronie PSE, porównać SHA-256, `scripts/pse-moce/rozdzielnie.mjs` + sprawdzian, PR albo issue).
- [x] Robot OSIRIS etap B: harmonogram w środy (05:17 UTC) – zrobione 21.11.2026.
- [ ] Robot OSIRIS: issue o niedostępności pse.pl dopiero po 2 nieudanych tygodniach z rzędu (dziś pojedynczy nieudany przebieg kończy się czerwono i e-mailem z GitHuba, bez issue).
- [ ] W niedalekiej przyszłości profesjonalne tło satelitarne (rozważyć płatne źródło), gdy będzie potrzeba.
- [ ] Rozważyć kafelki tła dla Polski zapisane u nas (żeby przeglądarka widza nie łączyła się z NASA GIBS).
- [x] Mapa: kopia kafelków NASA dla /mapa/ (żeby nie było samego konturu Polski po przejściu) – zrobione 22.11.2026: nocą spód z naszej kopii (poziomy 0–3), NASA GIBS na wierzchu od przybliżenia 4.
- [x] Kafelki: długie zapamiętywanie w Cloudflare (_headers) – zrobione 22.11.2026, tylko `/kafelki/*`.
- [ ] Na później: kafelki Polski z poziomów 4+ u nas, kopia warstwy Dzień (Blue Marble), dopasowanie położenia i skali kuli między stroną tytułową a /mapa/ (wtedy też rozważyć długie zapamiętywanie `/obrazy/*`).
- [ ] Na później: podświetlanie całej linii 220/400 kV od stacji do stacji (łączenie odcinków OSM po nazwie) – dziś najechanie podświetla tylko jeden odcinek z OSM (decyzja Ani 23.11.2026).
- [ ] Na później: okienko C otwarte przyciskiem spoza mapy („?” przy pasku OZE, okienko Polski) – po zamknięciu krzyżykiem fokus ma wracać na element, który je otworzył (dziś po kliknięciu myszą wraca na mapę) (23.11.2026).
- [ ] Na później: po rozwinięciu stopki „Źródła i licencje” panel Karta Polski robi się bardzo niski (za mało miejsca nad stopką) – do poprawy przy układzie strony (23.11.2026).
- [ ] Na później: na telefonie przy kadrze Polski sześciokąt stacji EJ1 (Biebrowo, wolna moc PSE) przykrywa kropkę Baltic Power – dotknięcie otwiera okienko stacji, farmę widać dopiero po przybliżeniu (25.11.2026).
- [x] Test „czy skrypt mapy się uruchamia” w sprawdzianie PR – zrobione 25.11.2026: `scripts/sprawdz-skladnie.mjs` (`node --check`), `vite build` bez PSE i test w Chrome bez okna (błędy JS na 6 stronach, mapa i przyciski okien); lokalnie `npm run sprawdz`.
- [ ] Na później: na telefonie strona tytułowa i mapa przewijają się o 6 px (strona tytułowa EN przy 360 px – o 33 px); prawdopodobnie niewidoczne pole dotyku 44 px pod „Źródła i licencje” wystaje poza dół ekranu (pomiar 25.11.2026, było przed zmianą „praw autorskich”).
- [ ] Na później: przy niskim oknie komputera (poniżej ok. 625 px wysokości) linijka źródła w rozwiniętym okienku PSE jest widoczna dopiero po przewinięciu (25.11.2026).
- [ ] Na później: pełny widok poziomy telefonu i tablety 641–1023 px (dziś działa tam wygląd komputerowy; po obróceniu telefonu okna zajmują dużą część ekranu) (25.11.2026).
- [ ] Na później: okienko Polski mogłoby się pokazywać także po najechaniu na obrys Polski (Natural Earth – dane już są na mapie) (decyzja Ani 23.11.2026).
- [ ] Harmonogram GitHub Actions bywa opóźniany lub pomijany (20.11.2026: zamiast 5 uruchomień były 2, z opóźnieniem 2–3 h) – jeśli się powtarza, rozważyć Cloudflare Cron Triggers. **W toku (25.11.2026):** potwierdzone – 19–25.11 GitHub pominął 22 z 37 terminów „Odśwież stronę”; zegar Cloudflare w `cloudflare/zegar/` (Worker zakłada Ania ręcznie), Robot ma drugi termin w czwartek. 25.11.2026: pierwszy środowy przebieg Robota OSIRIS z harmonogramu (06:17) do 10:30 się nie odbył (w historii tylko ręczne przebiegi z 21.11) – sprawdzić ok. 13:00.
- [ ] Pulsowanie farm wiatrowych w rytm produkcji krajowej – dopiero po dodaniu farm lądowych; skala względem mocy zainstalowanej, nie maksimum doby.
- [ ] Okienko farmy zasłania kropki, a kropki blisko siebie nachodzą na siebie (np. Baltic Power pod pustą kropką Orlen Neptun VIII, 2,5 km – ten przypadek rozwiązany 25.11.2026: możliwe duplikaty widoczne dopiero od przybliżenia 9) – okienko powinno pokazywać wszystkie farmy w klikniętym miejscu, nie tylko tę z wierzchu.
- [x] Domena energysourcemap.com (27.11.2026): pełne adresy (`og:url`, hreflang – z `ADRES_SERWISU` w `scripts/jezyki.mjs`; `og:image` – `meta.og_obraz` w `src/teksty/pl.js` i `en.js`; zapasowa Karta – `POPRZEDNI` w `scripts/karta/pobierz.mjs`) wskazują nową domenę.
- [ ] Po wdrożeniu energysourcemap.com: odświeżyć podgląd linku w LinkedIn Post Inspector (PL i EN).
- [ ] Po scaleniu PR z domeną energysourcemap.com: przekierować osiris-ania-rafael.pages.dev → https://energysourcemap.com (301, ze ścieżką) – dopiero gdy zapasowa Karta pobiera już z nowego adresu.
- [ ] Osobna podstrona „Źródła” przy rozbudowie strony (zamiast zwijanej stopki „Źródła i licencje”).
- [ ] Polskie nazwy elektrowni zamiast nazw z GEM (np. „Belchatow power station” → „Elektrownia Bełchatów”).
- [ ] Moc farm wiatrowych poniżej 10 MW z innego źródła (np. URE) – GEM ich nie obejmuje.
- [ ] Karta Polski, paski mocy: znaleźć oficjalne źródło mocy zainstalowanej osobno dla wiatru (ląd/morze) i słońca (w tym dachy) – wtedy osobne paski zamiast jednego „wiatr, słońce i inne OZE” (Raport 2025 KSE, Tabela 1.1 ich nie rozdziela). Sprawdzone 27.11.2026: wpis PSE na X (16.10.2026: PV 28 231 MW, wiatr 11 794 MW) – odrzucony jako nieoficjalny (media społecznościowe, bez opisu); ARE „Energetyka w liczbach” podaje moc osiągalną PV i wiatru (nie zainstalowaną), licencja nie podana – oficjalnego źródła nadal brak.
- [ ] Ustalić z dokumentów (bez pisania do instytucji), czy produkcja PV w raportach PSE (`his-wlk-cal` `pv`, `his-gen-pal-sire` ES) obejmuje panele na dachach i czy jest mierzona, czy szacowana – dziś PSE tego nie opisuje (ZRODLA.md).
- [ ] F2.1 PGE (od 26.11.2026): co kwartał sprawdzić nowe wydanie PDF PGE (strona „Informacja o łącznej dostępnej mocy przyłączeniowej”, dziś `version=11`, stan na 30.09.2026) – ręcznie: SHA-256, odczyt tabeli „0.2”, liczby kontrolne w `scripts/testy-osd.mjs` dopiero po przeczytaniu PDF, PR do przeglądu przez Anię (ZRODLA.md).
- [ ] Na później (F2): grupy OSD na mapie (kółko „w rejonie” albo obrys) – dopiero po pomiarze, ile stacji PGE/Energi da się pewnie dopasować w OSM; bez kółek przy mieście z nazwy grupy (decyzja Ani 26.11.2026).
- [ ] Na później (F2): robot dla OSD (jak Robot OSIRIS dla PSE) – przed nim: adres PDF Energi na cdn-netpr.pl zmienia się przy każdym wydaniu, Stoen ma w robots.txt `Disallow: /files/`.
- [x] F2.2 Energa – zrobione 27.11.2026 (gałąź feat/f2-2-energa): dane `public/data/osd-energa.json` ze szkicu, decyzje Ani w CLAUDE.md, wpis w ZRODLA.md. Grupy 11, 36, 37 – poziom 3 (Ania 27.11.2026); grupa 21 – poziom 1. Dawny punkt: F2.2 Energa: szkic danych poza repo (`~/Projekty/osiris-podglad/f2-osd/energa/energa-odbiorcy-szkic.json`, 48 grup; poziom 3 dla gr. 7, 12, 31, 41, 44) – w wierszu „N stacji (model sieci na 2026 r.)”, czerwone stacje pełnym zdaniem przypisu Energi (abonenckie lub częściowo należące do ENERGA w zakresie rozdzielni 110 kV), uwagi gr. 23 (Kisielice*, Łęgowo* – gwiazdka bez objaśnienia) i gr. 36 („Kutno II Kotliska”).
- [ ] Potwierdzić w oficjalnym dokumencie PSE moc zainstalowaną farm wiatrowych (czerwiec 2026; podawane 11,16 GW / 11 191 MW) – do tego czasu liczba nie trafia na stronę.
- [x] Warstwa VIIRS_Black_Marble (nocne światła miast, NASA GIBS) – zrobione w etapie „Prąd nocą” (20.11.2026).
- [x] Kula na stronie tytułowej i na obrazkach pokazuje głównie Afrykę, Polska jest na krawędzi – rozważyć obrót, żeby Europa była bliżej środka. Zrobione 23.11.2026: środek widoku 37° na południe od Polski (wariant B), nowy plakat kuli.
- [ ] Po wdrożeniu nowych nazw obrazków (og-obraz-source.png / og-obraz-source-en.png, 27.11.2026; tytuły podglądu) odświeżyć podgląd linków w LinkedIn Post Inspector (https://www.linkedin.com/post-inspector/) – dla /, /en/, /mapa/ i /en/map/.
- [ ] Zmienić nazwę klasy panelu na mapie (np. karta-polski), żeby style mapy nie działały na karty strony tytułowej – naprawa u źródła.
- [ ] Telefon: Esc w otwartym objaśnieniu F1 (okienko C) zamyka objaśnienie i od razu zwija cały panel (Karta Polski od C2, okienko PSE od C3; obsługa Esc w `src/main.js` i `src/okienko.js`). Powinno zamknąć tylko objaśnienie – stwierdzone 25.11.2026.
- [ ] (25.11.2026) Po kilku dniach poprawnej pracy zegara Cloudflare (`cloudflare/zegar/`; sprawdzić listę wdrożeń Pages i logi Workera): usunąć `schedule` z workflow „Odśwież stronę” (zostawić `workflow_dispatch`), usunąć wtedy niepotrzebny sekret `CLOUDFLARE_DEPLOY_HOOK` i jego hook w Pages, poprawić teksty „co 4 godziny” (`met.skad`, `onas.jak`, komentarz w `src/karta-teksty.js`, CLAUDE.md).
- [ ] Kiedyś: budzenie Robota przez Worker Cloudflare (GitHub API) – droga B.
- [ ] Gdy Prezes URE uzgodni plan rozwoju sieci PSE 2027–2036 (dziś projekt po konsultacjach, kwiecień 2026): sprawdzić lata i przypisy 25 stacji w `public/data/plan-rozwoju-pse.json`, zmienić opis „projekt … przed uzgodnieniem z URE” (teksty `plan.*`) i wpis w ZRODLA.md (26.11.2026).
- [x] (zrobione 27.11.2026 – wariant C, ZRODLA.md) Nowe obrazki do udostępniania (dziś `public/og-obraz-source.png`, `og-obraz-source-en.png`) po zmianie nazwy na SOURCE i tytułu „ENERGIA W POLSCE” – osobny etap (decyzja Ani 26.11.2026); wtedy też nowy opis `meta.og_obraz_alt` (PL/EN – dziś opisuje stary obrazek z „Prąd w Polsce” / OSIRIS), sumy w ZRODLA.md i LinkedIn Post Inspector.
- [ ] Na później: twarda spacja przed „MW”, „kV” i „r.” na całej stronie (dziś tylko w nowych tekstach E1 – decyzja Ani 26.11.2026).
- [ ] Na później: komputer – po przewinięciu treści Karty Polski do samego końca znika „↓ więcej poniżej”, panel robi się niższy o 22 px i nagłówek Karty z zakładkami zjeżdża w dół (zmierzone 26.11.2026 na main, zakładka „Gdzie”, 1440×900: nagłówek 66 → 88 px). Przy wyszukiwarce E1 widać to częściej (krótki wynik).
- [x] (27.11.2026) CSP: Report-Only → Content-Security-Policy (ta sama treść). Przed zmianą żywa strona bez naruszeń: 6 stron (PL i EN) na komputerze i telefonie, z przełączeniem DZIEŃ/NOC, zakładkami Karty i wyszukiwarką „Gdzie”. Uwaga: lokalny podgląd (vite preview) nie stosuje `public/_headers` – CSP działa tylko na Cloudflare; po wdrożeniu sprawdzić konsolę na żywej stronie.
- [ ] CSP: style-src bez 'unsafe-inline' (hash albo przeniesienie stylów z atrybutów) – osobny krok.
- [ ] (27.11.2026) Co miesiąc ręcznie: nowa liczba ARE „Energetyka w liczbach” – wykres „Prosumenci energii odnawialnej – moc zainstalowana”, seria „El. fotowoltaiczne” (dymek ostatniego miesiąca; ARE może też poprawić poprzedni miesiąc). Zmienić liczbę i miesiąc w `mapa.slonce_prosumenci` i `stopka.prosumenci` (PL i EN) oraz wpis w ZRODLA.md („Moc paneli fotowoltaicznych prosumentów”). Na stronie dziś: 13 735 MW, koniec września 2026.
- [ ] (27.11.2026) Marzec 2027: nowy raport Prezesa URE o mikroinstalacjach za 2026 r. (art. 6a ustawy OZE, 75 dni po końcu roku) – zmienić liczbę URE (Tabela 3, PV prosumentów), datę raportu i link do PDF w `mapa.slonce_prosumenci` i `stopka.prosumenci` (PL i EN) oraz wpis w ZRODLA.md.
- [ ] (28.11.2026) Strona tytułowa: na najwęższych telefonach (320–355 px) i w niskich oknach 645–700 px (do ok. 365 px wysokości) przy otwartym opisie ramka zachodzi na „OTWÓRZ MAPĘ” (pomiar 28.11.2026: 320 px PL – o 30,7 px; EN 320–325 px – o 1–2 px; okna 645–700 px – o 0,4–6,4 px); złagodzone zamykaniem opisu dotknięciem poza ramką i klawiszem Esc (wariant 1, decyzja Ani 28.11.2026).
- [ ] (2.12.2026) Overpass: robots.txt Disallow: /api/ vs wiki (»regular scripts«) – rozstrzygnąć przed kolejnym pobraniem linii/lokalizacji stacji (zasady FOSSGIS i karty `osm-*` w `zrodla/katalog.json`).
- [ ] (2.12.2026) Osobny etap „stopka i podpis robota”: dosłowne zdanie podpisu EMODnet z metadanych („This data was downloaded from the EMODnet Portal … The data originator is CETMAR.”), link fixthemap przy OSM (wymóg FOSSGIS) i nowy User-Agent skryptów (SOURCE + adres strony zamiast `osiris-map-build/0.1`).
- [ ] (2.12.2026) Robot źródeł: linki w dzienniku prowadzą do API (api.sejm.gov.pl) – dodać linki dla ludzi (eli.gov.pl, sejm.gov.pl) razem z kartami tych hostów; po kilku tygodniach przejrzeć fałszywe trafienia filtra (klimat, emisj, dystrybu, taryf).
- [ ] (3.12.2026) Robot źródeł: filtr słowem „klimat” łapie rozporządzenia rolnicze (MRiRW) – 8 z 46 wpisów dziennika `2026-12.jsonl`; zawęzić filtr.
- [ ] (3.12.2026) Kalkulator (E2): gdyby kiedyś liczył opłatę mocową – potrzebna lista dni ustawowo wolnych od pracy (opłata tylko w dni robocze, 15 godzin od 7.00 – Informacja Prezesa URE nr 50/2026).
- [x] (3.12.2026) Historia RCE – PR 1b (tygodniowy robot): robot ponownie sprawdza kilka poprzednich dób i przy różnicy pokazuje ją w opisie PR (nie nadpisuje po cichu). Zrobione 9.12.2026 (gałąź feat/robot-rce): sekcja „Robot RCE” wyżej.
- [ ] (9.12.2026) Historia RCE: zapisywać przy dobie datę publikacji PSE (`publication_ts_utc`), żeby było widać, kiedy PSE poprawiło dane wstecz – zmiana formatu pliku, osobny etap.
- [ ] (30.12.2026) Formularz „Zamów Kartę lokalizacji” (Worker `cloudflare/formularz/`): osobna strona „Polityka prywatności” SOURCE (PL/EN) i pytanie do prawnika (plan, sekcja 8 – kto jest administratorem danych); Cloudflare Turnstile, jeśli przyjdzie spam; limit liczby zgłoszeń z jednego adresu IP, jeśli będzie potrzebny.
- [ ] (11.12.2026) Kalendarz – najbliższy termin: od 1.01.2027 Rybnik (lata 2026–2027) będzie najbliższym terminem przez cały 2027 r. (reguła: termin mija po końcu całego okresu); 1.01.2027 minie też termin umowy EPC (ej1-umowa-epc). Wrócić do reguły przed końcem 2026 r.
- [ ] (11.12.2026) Kalendarz – twarde spacje w dalszych zdaniach wpisów i wielkościach przy terminach (np. 6,40 zł/MWh, 0,2141 zł/kWh, 800 mln zł, 0,1925 zł/kWh netto) – przy D6.1b.
- [x] (11.12.2026) M2c – przenieść funkcje formatujące terminy kalendarza do czystego pliku wspólnego dla strony i serwera MCP (jedno źródło prawdy) – przed M3. Zrobione 11.12.2026 (gałąź feat/m2c-kalendarz-format): `src/kalendarz-format.js` (bez importów, język parametrem), słowniki i `src/jezyk.js` (LOKALE, nazwa miesiąca) na niego wskazują; przy budowaniu bez zmian w `/data/kalendarz-format.mjs`, sha256 w `/data/teksty-mcp.json` → `formatowanie_terminow` – serwer kopiuje plik przy swoim budowaniu i sprawdza sha256. Test: `scripts/testy-kalendarz-format.mjs`.
