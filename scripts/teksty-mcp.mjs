// M2b (decyzje Ani 11.12.2026): zdania strony dla serwera MCP „SOURCE dla Claude'a” – publiczny plik /data/teksty-mcp.json,
// tworzony przy budowaniu (scripts/jezyki.mjs → generateBundle) wprost ze słowników src/teksty/pl.js i en.js oraz tłumaczeń
// cytatów (cytaty-pse.js, cytaty-osd.js). Jedno źródło prawdy: serwer nie ma własnej kopii tekstów. Plik nie trafia do repo.
// Zasady:
// - daty {{@dane:plik:pole}} (S1) wstawione przy budowaniu – te same co w stopce;
// - wartości zależne od pytania (MW, rok, data, cytat…) zostają jako {nazwa}; lista w „parametry” (nazwy z funkcji słownika);
//   miejsce, które strona wypełnia w przeglądarce (<span id="x">…</span>), też jest parametrem {x};
// - HTML zamieniony na zwykły tekst, adresy linków osobno w „linki”; twarde spacje zostają;
// - funkcje z logiką – poza plikiem: wzór musi dawać dokładnie to samo zdanie co funkcja, inaczej budowanie się zatrzymuje;
// - zapis terminów kalendarza (M2c, decyzje Ani 11.12.2026) – kod, nie zdania: src/kalendarz-format.js trafia bez zmian do
//   /data/kalendarz-format.mjs, a tu pole formatowanie_terminow (adres, sha256, wersja, eksporty). Serwer (osobne repo)
//   kopiuje ten plik przy swoim budowaniu i sprawdza sha256 – bez własnej kopii logiki.
// Test: scripts/testy-teksty-mcp.mjs.

import { createHash } from 'node:crypto';

export const WERSJA_TEKSTOW_MCP = 1;
export const PLIK_TEKSTOW_MCP = 'data/teksty-mcp.json';
// M2c: zapis terminów – ten sam plik co na stronie, opublikowany bez zmian.
export const ZRODLO_FORMATU_TERMINOW = 'src/kalendarz-format.js';
export const PLIK_FORMATU_TERMINOW = 'data/kalendarz-format.mjs';

// Opis pliku zapisu terminów dla serwera: adres, sha256 bajtów, wersja i lista eksportów modułu.
export function opisFormatuTerminow(kod, modul) {
  return {
    plik: `/${PLIK_FORMATU_TERMINOW}`,
    sha256: createHash('sha256').update(kod).digest('hex'),
    wersja: modul.WERSJA_FORMATU_TERMINOW,
    jezyki: Object.keys(modul.LOKALE),
    eksporty: Object.keys(modul).sort(),
  };
}

// Grupy kluczy (przedrostki) – wszystkie klucze słownika, które się od nich zaczynają.
export const PRZEDROSTKI_MCP = [
  'kal.', // treść wpisów kalendarza
  'karta.kal_tytul.', // tytuły wpisów kalendarza
  'karta.kal_t.', // nazwy terminów
  'karta.kal_h.', // terminy z historii wpisu
  'karta.kal_krotko.', // krótkie nazwy terminów (najbliższy termin)
  'karta.kal_status.', // status dokumentu
  'karta.kal_ilosc.', // jednostki wielkości przy terminach
  'plan.skrot.', // przypisy PSE do planu rozwoju – skrót
  'plan.przypis.', // przypisy PSE do planu rozwoju – pełne
  'plan.niepewne.', // stacje z niepewnym dopasowaniem do planu
  'slownik.', // słowniczek pojęć
];

// Pojedyncze klucze.
export const KLUCZE_MCP = [
  // Kalendarz – dopiski i przesunięte terminy
  'karta.kal_wstep',
  'karta.kal_wstepnie',
  'karta.kal_warunek_ke',
  'karta.kal_omowienie',
  'karta.kal_sprawdzone',
  'karta.kal_sprawdzone_opis',
  'karta.kal_przesuniecie',
  'karta.kal_przesuniecie_co',
  'karta.kal_przesuniete_uwaga',
  // Wolna moc – zastrzeżenia (PSE, PGE, Energa)
  'moce.szacunek',
  'moce.kazda_osobno',
  'moce.szacunek_okienko',
  'moce.wniosek_b',
  'gdzie.nie_sumujemy',
  'osd.objasnienie_grupy',
  'szukaj.opis',
  'szukaj.brak',
  'szukaj.brak_osd',
  'osd.szacunek',
  'osd.energa.szacunek',
  'osd.przetworzone',
  'osd.energa.przetworzone',
  // Plan rozwoju sieci PSE
  'plan.linia',
  'plan.krotko',
  'plan.zrodlo',
  'plan.cytat',
  'plan.okienko_tytul',
  // Linijki źródeł (stopka) – z datami z plików danych
  'stopka.moce',
  'stopka.wykaz',
  'stopka.osd_pge',
  'stopka.osd_energa',
  'stopka.rce',
  'stopka.kalkulator',
  // Ceny RCE
  'kalk.objasnienie',
  'kalk.zrodlo_przed',
  'kalk.zrodlo_po',
  // Ogólne
  'onas.czym',
  'mapa.slonce_prosumenci',
  'stopka.prosumenci',
];

// Wszystkie klucze pliku (kolejność słownika PL; potem pojedyncze spoza przedrostków).
export function kluczeMcp(slownik) {
  const zPrzedrostkow = Object.keys(slownik).filter((k) => PRZEDROSTKI_MCP.some((p) => k.startsWith(p)));
  return [...new Set([...zPrzedrostkow, ...KLUCZE_MCP])];
}

// HTML → zwykły tekst; miejsce wypełniane w przeglądarce (<span id="x">…</span>) → {x}.
const SLOT = /<span id="([\w-]+)">[\s\S]*?<\/span>/g;
export const doTekstu = (html) => html.replace(SLOT, (_, id) => `{${id}}`).replace(/<[^>]+>/g, '');
export const slotyStrony = (html) => [...html.matchAll(SLOT)].map((m) => m[1]);
export const linkiZHtml = (html) =>
  [...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ tekst: doTekstu(m[2]), url: m[1] }));

// Nazwy parametrów funkcji słownika: (mw, data) => … / p => …
export function parametryFunkcji(f, klucz) {
  const m = f.toString().match(/^\s*(?:\(([^)]*)\)|([\w$]+))\s*=>/);
  if (!m) throw new Error(`teksty MCP: „${klucz}” – nie rozpoznano parametrów funkcji`);
  const lista = (m[1] ?? m[2]).split(',').map((s) => s.trim()).filter(Boolean);
  if (lista.some((p) => !/^[\w$]+$/.test(p))) throw new Error(`teksty MCP: „${klucz}” – parametry bez prostych nazw (${lista.join(', ')})`);
  return lista;
}

export const wstaw = (wzor, wartosci) => Object.entries(wartosci).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), wzor);

// Jedno zdanie w jednym języku → { tekst, parametry, linki }. wypelnijDaty(tekst) wstawia daty {{@dane:…}}.
function wpis(wartosc, klucz, wypelnijDaty) {
  if (typeof wartosc === 'string') {
    const html = wypelnijDaty(wartosc);
    return { tekst: doTekstu(html), parametry: slotyStrony(html), linki: linkiZHtml(html) };
  }
  if (typeof wartosc === 'function') {
    const parametry = parametryFunkcji(wartosc, klucz);
    const html = wypelnijDaty(wartosc(...parametry.map((p) => `{${p}}`)));
    const tekst = doTekstu(html);
    // Wzór musi dawać dokładnie to samo zdanie co funkcja (inaczej funkcja ma logikę – poza plikiem, M2c).
    const proba = Object.fromEntries(parametry.map((p, i) => [p, `«W${i}»`]));
    const zFunkcji = doTekstu(wypelnijDaty(wartosc(...Object.values(proba))));
    if (parametry.some((p) => !tekst.includes(`{${p}}`)) || wstaw(tekst, proba) !== zFunkcji)
      throw new Error(`teksty MCP: „${klucz}” – funkcja nie jest prostym wzorem (ma logikę); nie wpisuj jej do listy MCP`);
    return { tekst, parametry: [...parametry, ...slotyStrony(html)], linki: linkiZHtml(html) };
  }
  throw new Error(`teksty MCP: „${klucz}” – brak w słowniku albo to nie napis ani funkcja`);
}

// Cały plik. slowniki = { pl, en }; cytaty = { pse, osd }; wypelnijDaty(tekst, jezyk); zbudowano, commit – opis budowania.
export function zbudujTekstyMcp({ slowniki, cytaty, wypelnijDaty, zbudowano, commit = null, formatowanieTerminow }) {
  if (!formatowanieTerminow?.sha256 || !formatowanieTerminow.eksporty?.includes('formatTerminu'))
    throw new Error('teksty MCP: brak opisu pliku zapisu terminów (formatowanie_terminow, M2c)');
  const teksty = {};
  for (const klucz of kluczeMcp(slowniki.pl)) {
    const p = wpis(slowniki.pl[klucz], klucz, (t) => wypelnijDaty(t, 'pl'));
    const e = wpis(slowniki.en[klucz], klucz, (t) => wypelnijDaty(t, 'en'));
    if (p.parametry.join() !== e.parametry.join()) throw new Error(`teksty MCP: „${klucz}” – inne parametry PL (${p.parametry}) i EN (${e.parametry})`);
    teksty[klucz] = {
      pl: p.tekst,
      en: e.tekst,
      ...(p.parametry.length && { parametry: p.parametry }),
      ...((p.linki.length || e.linki.length) && { linki: { pl: p.linki, en: e.linki } }),
    };
  }
  return {
    wersja: WERSJA_TEKSTOW_MCP,
    zbudowano,
    commit,
    zrodlo: 'Słowniki strony SOURCE (src/teksty/pl.js, src/teksty/en.js, cytaty-pse.js, cytaty-osd.js) – te same zdania co na energysourcemap.com',
    zasady: {
      parametry: 'W miejsce {nazwa} wstaw wartość z danych, sformatowaną jak na stronie (przykład w „formaty”).',
      daty_w_stopce: 'Daty „stan na” i „pobrano” w linijkach stopka.* są już wstawione z plików /data/ z tego samego budowania.',
      terminy: 'Terminy kalendarza („I kw. 2027 r.”, „Q1 2027”) – funkcje formatTerminu(termin, jezyk) i iloscTerminu(wielkosc, jezyk) z pliku formatowanie_terminow.plik (moduł JS, język "pl" albo "en"); kopiować przy budowaniu i sprawdzać sha256.',
    },
    formaty: { data: { pl: '30.11.2026', en: '30 Nov 2026' } },
    formatowanie_terminow: formatowanieTerminow,
    teksty,
    cytaty: { pse: cytaty.pse, osd: cytaty.osd },
  };
}
