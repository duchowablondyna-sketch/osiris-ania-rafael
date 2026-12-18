# robot-dane – dziennik robota źródeł

Tę gałąź pisze tylko robot (`.github/workflows/robot-zrodla.yml` na main). Nie ma wspólnej historii z `main`
i nie jest stroną – nic stąd nie trafia na energysourcemap.com. Nie scalać do main.

- `dziennik/RRRR-MM.jsonl` – jeden plik na miesiąc. Pierwsza linia: nagłówek ze źródłami i licencjami.
  Potem jeden wpis na linię: `data`, `zrodlo`, `tytul`, `link`, `status` (nowy/zmiana), `filtr`.
  Bez treści dokumentów.
- `stan.json` – skąd robot zaczyna następnym razem (ostatnio widziana zmiana, błędy z rzędu,
  widziane zmiany i adresy z ostatnich 30 dni).

Źródła i licencje:
- API Sejmu RP (procesy legislacyjne) – licencja nie podana.
- ELI – Dziennik Ustaw i Monitor Polski (API Sejmu) – licencja nie podana.
- Ministerstwo Energii, aktualności (gov.pl) – teksty CC BY-SA 4.0.
- Polskie Elektrownie Jądrowe, aktualności (pej.pl) – licencja nie podana.
- Orlen Synthos Green Energy, aktualności (osge.com, RSS) – licencja nie podana.
- Państwowa Agencja Atomistyki, aktualności (gov.pl) – teksty CC BY-SA 4.0.

Z PEJ i OSGE (licencja nie podana) zapisujemy tylko datę, tytuł i link – jak z API Sejmu.

Karty źródeł: `zrodla/katalog.json`, opis: `ZRODLA.md`, bezpieczeństwo: `BEZPIECZENSTWO.md` (main).
