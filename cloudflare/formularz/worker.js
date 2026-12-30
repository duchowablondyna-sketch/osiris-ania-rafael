// Listonosz formularza „Zamów Kartę lokalizacji” (decyzje Ani 30.12.2026, droga B – bez zewnętrznych usług).
// Odbiera zgłoszenie z formularza na mapie (POST /api/karta, ta sama domena) i wysyła je mailem TYLKO na jeden
// zweryfikowany adres w Cloudflare Email Routing (zmienna ADRES_DO + ograniczenie w wiązaniu „send_email” w panelu).
// Niczego nie zapisuje. Bez pakietów, bez wranglera: ten plik to kopia do wglądu – kod wkleja się w panelu Cloudflare
// (jak cloudflare/zegar/). Wiązanie EMAIL (Send email) i zmienna ADRES_DO – tylko w panelu; adresu nie ma w repo.
// Do logu idzie tylko kod błędu – nigdy treść zgłoszenia ani adresy.

const NADAWCA = { email: 'formularz@energysourcemap.com', name: 'SOURCE – formularz' };
const DOZWOLONE_ZRODLA = ['https://energysourcemap.com', 'https://www.energysourcemap.com'];
const RODZAJE = ['zaklad', 'centrum', 'magazyn', 'zrodlo', 'inne'];
const MIN_CZAS_MS = 3000; // formularz wysłany szybciej niż 3 s po otwarciu – wypełnił go robot
const MAKS_BAJTOW = 20000;
const LIMITY = { imie: 200, email: 200, telefon: 50, mw: 20, miejsce: 200, rok: 10, uwagi: 3000 };
const EMAIL_WZOR = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

// Jedna linijka bez znaków nowej linii (temat maila, pola krótkie) i bez skrajnych spacji.
const linijka = (x) => String(x ?? '').replace(/[\r\n\t]+/g, ' ').trim();

// Sprawdza zgłoszenie. Wynik: { ok: true, pola } | { ok: false, blad } | { pulapka: true } (robot – udajemy sukces).
export function sprawdzZgloszenie(dane, teraz = Date.now()) {
  if (!dane || typeof dane !== 'object') return { ok: false, blad: 'format' };
  if (linijka(dane.strona_www)) return { pulapka: true };
  const t = Number(dane.t);
  if (!Number.isFinite(t) || teraz - t < MIN_CZAS_MS) return { pulapka: true };
  const pola = {};
  for (const [k, maks] of Object.entries(LIMITY)) {
    const w = k === 'uwagi' ? String(dane[k] ?? '').trim() : linijka(dane[k]);
    if (w.length > maks) return { ok: false, blad: `za_dlugie:${k}` };
    pola[k] = w;
  }
  if (!pola.imie) return { ok: false, blad: 'brak:imie' };
  if (!EMAIL_WZOR.test(pola.email)) return { ok: false, blad: 'email' };
  if (dane.zgoda !== true) return { ok: false, blad: 'brak:zgoda' };
  pola.rodzaj = RODZAJE.includes(dane.rodzaj) ? dane.rodzaj : '';
  pola.jezyk = dane.jezyk === 'en' ? 'en' : 'pl';
  return { ok: true, pola };
}

// Temat i treść maila (po polsku – mail idzie do zespołu SOURCE).
export function trescMaila(p) {
  const co = [p.mw && `${p.mw} MW`, p.miejsce].filter(Boolean).join(' · ');
  const subject = linijka(`Karta lokalizacji${co ? ` – ${co}` : ''} – ${p.imie}`).slice(0, 200);
  const wiersze = [
    'Nowe zgłoszenie z formularza „Zamów Kartę lokalizacji” (energysourcemap.com).',
    '',
    `Imię i nazwisko / firma: ${p.imie}`,
    `E-mail: ${p.email}`,
    `Telefon: ${p.telefon || '–'}`,
    `Potrzebna moc (MW): ${p.mw || '–'}`,
    `Miejsce lub region: ${p.miejsce || '–'}`,
    `Od kiedy (rok): ${p.rok || '–'}`,
    `Rodzaj inwestycji: ${p.rodzaj || '–'}`,
    `Język strony: ${p.jezyk}`,
    '',
    'Uwagi:',
    p.uwagi || '–',
    '',
    'Zgoda na przetwarzanie danych w celu odpowiedzi: tak.',
    'Odpowiedz na tego maila – trafi prosto do osoby, która wysłała zgłoszenie.',
  ];
  return { subject, text: wiersze.join('\n') };
}

const odpowiedz = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/karta') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    if (!DOZWOLONE_ZRODLA.includes(request.headers.get('Origin'))) return odpowiedz({ ok: false, blad: 'zrodlo' }, 403);
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return odpowiedz({ ok: false, blad: 'format' }, 415);
    const surowe = await request.text();
    if (surowe.length > MAKS_BAJTOW) return odpowiedz({ ok: false, blad: 'za_duze' }, 413);
    let dane;
    try {
      dane = JSON.parse(surowe);
    } catch {
      return odpowiedz({ ok: false, blad: 'format' }, 400);
    }
    const wynik = sprawdzZgloszenie(dane);
    if (wynik.pulapka) return odpowiedz({ ok: true }); // robot – nic nie wysyłamy, odpowiadamy jak przy sukcesie
    if (!wynik.ok) return odpowiedz({ ok: false, blad: wynik.blad }, 400);
    if (!env.ADRES_DO || !env.EMAIL) {
      console.error('Brak ustawienia ADRES_DO albo wiązania EMAIL');
      return odpowiedz({ ok: false, blad: 'ustawienia' }, 500);
    }
    const { subject, text } = trescMaila(wynik.pola);
    try {
      await env.EMAIL.send({ to: env.ADRES_DO, from: NADAWCA, replyTo: wynik.pola.email, subject, text });
      return odpowiedz({ ok: true });
    } catch (e) {
      console.error('Wysyłka nieudana', e?.code ?? 'bez kodu');
      return odpowiedz({ ok: false, blad: 'wysylka' }, 502);
    }
  },
};
