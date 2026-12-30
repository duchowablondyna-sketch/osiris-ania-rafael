# Listonosz formularza „Zamów Kartę lokalizacji”

Decyzje Ani 30.12.2026 (droga B – bez zewnętrznych usług formularzy). Formularz na mapie (duża karta „zamow”,
`src/formularz-karty.js`) wysyła zgłoszenie (JSON) na `https://energysourcemap.com/api/karta`. Ten Worker:

- przyjmuje tylko `POST /api/karta` z nagłówkiem `Origin` naszej strony (inne adresy – 404, inne metody – 405, inne strony – 403);
- odsiewa roboty: ukryte pole `strona_www` i formularz wysłany szybciej niż 3 s po otwarciu → odpowiada „ok”, nic nie wysyła;
- sprawdza pola (imię, e-mail, zgoda; limity długości; temat bez nowych linii);
- wysyła maila przez wiązanie **Send email** (`EMAIL`) z `formularz@energysourcemap.com` **tylko** na adres ze zmiennej
  `ADRES_DO` (zweryfikowany adres w Email Routing); „Odpowiedz” w Gmailu idzie do zgłaszającego (`replyTo`);
- niczego nie zapisuje; do logu – tylko kod błędu.

Bez wranglera i bez pakietów: kod wkleja się w panelu Cloudflare (jak `cloudflare/zegar/`). Adres odbiorcy jest tylko w panelu.

## Ustawienia w panelu (raz)

1. Workers & Pages → Create → Worker → nazwa `source-formularz` → Deploy → Edit code → wkleić `worker.js` → Deploy.
2. Settings → Bindings → Add → **Send email**: nazwa zmiennej `EMAIL`, ograniczenie do jednego adresu docelowego (zweryfikowany
   adres z Email Routing).
3. Settings → Variables and Secrets → Add → typ **Text**: `ADRES_DO` = ten sam zweryfikowany adres.
4. Settings → Domains & Routes → Add → **Route**: `energysourcemap.com/api/karta`, strefa `energysourcemap.com`.
5. Test: formularz na żywej stronie → mail w Gmailu (etykieta SOURCE). Logi: Worker → Observability.

Podgląd gałęzi (`*.pages.dev`) nie ma trasy `/api/karta` – tam formularz pokaże komunikat z adresem kontaktowym.
