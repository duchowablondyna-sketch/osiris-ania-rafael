// Robot źródeł – odczyt sześciu źródeł (karty: zrodla/katalog.json → sejm-api, eli, me-aktualnosci,
// pej-aktualnosci, osge-aktualnosci, paa-aktualnosci; trzy ostatnie od 18.12.2026).
// Każda funkcja najpierw pobiera WSZYSTKIE strony i sprawdza ich budowę, dopiero potem oddaje wpisy.
// Gdy coś się nie zgadza – rzuca BladZrodla („nie mogę odczytać: …”) i nic nie oddaje (robot nie zgaduje).
// Wpis: { klucz (jedna zmiana – do pomijania powtórek), id (rzecz – do „nowy”/„zmiana”), data (RRRR-MM-DD),
//         swiezy (rozpoczęte/ogłoszone w ostatnich 14 dniach), tytul, link, ocena: dane dla filtra }.
import { BladZrodla } from './pobierz.mjs';

export const KADENCJA_SEJMU = 10; // według dokumentacji API (2.12.2026); zmienić po wyborach
const API = 'https://api.sejm.gov.pl';
const GOV = 'https://www.gov.pl';
const ME_LISTA = `${GOV}/web/energia/aktualnosci`;
const PAA_LISTA = `${GOV}/web/paa/aktualnosci2`;
const PEJ_API = 'https://pej.pl/wp-json/wp/v2/posts';
const OSGE_RSS = 'https://osge.com/feed/';
export const DNI_SWIEZOSCI = 14;
const LIMIT_SEJM = 50; // domyślny limit z dokumentacji /processes
const STRON_SEJM = 20;
const LIMIT_ELI = 500; // maksimum z dokumentacji /changes/acts
const STRON_ELI = 10;
const STRON_GOV = 3; // ME i PAA
const STRON_PEJ = 3;
const NA_STRONE_PEJ = 20;

const DATA_CZAS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// Czas lokalny w Warszawie w formacie API (RRRR-MM-DDTHH:mm:ss, bez strefy – LocalDateTime).
export function czasWarszawa(data) {
  const cz = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(data).map((p) => [p.type, p.value]),
  );
  return `${cz.year}-${cz.month}-${cz.day}T${cz.hour}:${cz.minute}:${cz.second}`;
}
export const dzien = (data) => czasWarszawa(data).slice(0, 10);
export const dniWstecz = (teraz, dni) => new Date(teraz.getTime() - dni * 86_400_000);

// Od kiedy pytać: ostatnio widziana zmiana minus 1 dzień zapasu (rekordy pojawiają się z opóźnieniem;
// powtórki odrzuca klucz zmiany). Pierwszy przebieg: ostatnie 7 dni.
export function odKiedy(ostatnioWidziany, teraz) {
  if (!ostatnioWidziany) return czasWarszawa(dniWstecz(teraz, 7));
  const d = new Date(`${ostatnioWidziany}Z`);
  return new Date(d.getTime() - 86_400_000).toISOString().slice(0, 19);
}

const tekst = (v) => typeof v === 'string' && v.trim() !== '';
// Granica „z przyszłości” (1.01.2027): 22.12.2026 ELI podało changeDate z grudnia 2027 (błąd po ich stronie) – robot zapamiętał
// tę datę i pytał o zmiany od 21.12.2027, więc przez 10 dni nie widział nowych aktów, bez żadnego błędu. Daty późniejsze
// niż jutro (czas Warszawy) nie mogą być „ostatnio widziane”. Format jak w danych: sam dzień albo dzień i godzina.
export const granicaPrzyszlosci = (teraz) => czasWarszawa(new Date(teraz.getTime() + 86_400_000));
export const zPrzyszlosci = (data, teraz) => typeof data === 'string' && data > granicaPrzyszlosci(teraz);
const najnowszy = (lista, poprzedni, teraz) =>
  lista.filter((x) => !zPrzyszlosci(x, teraz)).reduce((m, x) => (x > m ? x : m), zPrzyszlosci(poprzedni, teraz) ? '' : (poprzedni ?? ''));

// ── API Sejmu: /processes – sortowanie nie działa według changeDate (próba 2.12.2026), więc:
//    modifiedSince + kolejne strony (offset) aż do pustej listy (decyzja Ani 2.12.2026).
export async function czytajSejm({ pobierz, stan, teraz }) {
  const od = odKiedy(stan.ostatnio_widziany, teraz);
  const granica = dzien(dniWstecz(teraz, DNI_SWIEZOSCI));
  const wszystkie = [];
  for (let strona = 0; ; strona++) {
    if (strona === STRON_SEJM) throw new BladZrodla(`więcej niż ${STRON_SEJM} stron wyników – nie przesuwam daty`);
    const adres = `${API}/sejm/term${KADENCJA_SEJMU}/processes?modifiedSince=${od}&limit=${LIMIT_SEJM}&offset=${strona * LIMIT_SEJM}`;
    const lista = await pobierz(adres, 'json');
    if (!Array.isArray(lista)) throw new BladZrodla('odpowiedź /processes nie jest listą');
    if (lista.length === 0) break;
    lista.forEach((p, i) => {
      if (!tekst(p?.number) || !tekst(p?.title) || !DATA_CZAS.test(p?.changeDate ?? '')) {
        throw new BladZrodla(`wpis ${strona * LIMIT_SEJM + i + 1} bez numeru, tytułu albo changeDate`);
      }
    });
    wszystkie.push(...lista);
  }
  return {
    od,
    ostatnio_widziany: najnowszy(wszystkie.map((p) => p.changeDate.slice(0, 19)), stan.ostatnio_widziany, teraz),
    wpisy: wszystkie.map((p) => ({
      klucz: `${p.number}|${p.changeDate}`,
      id: String(p.number),
      data: p.changeDate.slice(0, 10),
      swiezy: DATA.test(p.processStartDate ?? '') && p.processStartDate >= granica,
      tytul: p.title.trim(),
      link: `${API}/sejm/term${KADENCJA_SEJMU}/processes/${encodeURIComponent(p.number)}`,
      ocena: { zrodlo: 'sejm-api', tytul: p.title, opis: [p.titleFinal, p.description].filter(tekst).join('\n') },
    })),
  };
}

// ── ELI: /changes/acts?since=… – są tam też stare akty ze zmienionym opisem; „nowy” = ogłoszony
//    w ostatnich 14 dniach i jeszcze niewidziany. DU i MP (publisher).
export async function czytajEli({ pobierz, stan, teraz }) {
  const od = odKiedy(stan.ostatnio_widziany, teraz);
  const granica = dzien(dniWstecz(teraz, DNI_SWIEZOSCI));
  const wszystkie = [];
  for (let strona = 0; ; strona++) {
    if (strona === STRON_ELI) throw new BladZrodla(`więcej niż ${STRON_ELI} stron wyników – nie przesuwam daty`);
    const adres = `${API}/eli/changes/acts?since=${od}&limit=${LIMIT_ELI}&offset=${strona * LIMIT_ELI}`;
    const odp = await pobierz(adres, 'json');
    if (!Array.isArray(odp?.items)) throw new BladZrodla('odpowiedź /changes/acts bez listy items');
    odp.items.forEach((a, i) => {
      if (!/^(DU|MP)\/\d{4}\/\d+$/.test(a?.ELI ?? '') || !tekst(a?.title) || !DATA_CZAS.test(a?.changeDate ?? '')) {
        throw new BladZrodla(`akt ${strona * LIMIT_ELI + i + 1} bez ELI (DU/MP), tytułu albo changeDate`);
      }
    });
    wszystkie.push(...odp.items);
    if (odp.items.length < LIMIT_ELI) break;
  }
  return {
    od,
    ostatnio_widziany: najnowszy(wszystkie.map((a) => a.changeDate.slice(0, 19)), stan.ostatnio_widziany, teraz),
    wpisy: wszystkie.map((a) => {
      const ogloszony = [a.promulgation, a.announcementDate].find((d) => DATA.test(d ?? ''));
      return {
        klucz: `${a.ELI}|${a.changeDate}`,
        id: a.ELI,
        data: a.changeDate.slice(0, 10),
        swiezy: Boolean(ogloszony && ogloszony >= granica),
        tytul: a.title.trim(),
        link: `${API}/eli/acts/${a.ELI}`,
        ocena: {
          zrodlo: 'eli', tytul: a.title,
          hasla: [...(a.keywords ?? []), ...(a.keywordsNames ?? [])].filter(tekst),
          wydawcy: (a.releasedBy ?? []).filter(tekst),
        },
      };
    }),
  };
}

// ── Listy wpisów (ME, PAA, PEJ, OSGE): nowy wpis = adres, którego jeszcze nie było (status „nowy”).
//    Zmiany starszych wpisów nie są śledzone. Pierwszy przebieg: starsze niż 7 dni tylko zapamiętujemy.
//    Kolejne strony (gdzie są) tylko wtedy, gdy cała strona jest nowa – najwyżej `stron`.
const ENCJE = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const odkoduj = (s) => s
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (cale, e) => {
    if (e[0] === '#') {
      const kod = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(kod) && kod > 0 && kod < 0x110000 ? String.fromCodePoint(kod) : cale;
    }
    return ENCJE[e.toLowerCase()] ?? cale;
  })
  .replace(/\s+/g, ' ')
  .trim();

// Tytuł z HTML/XML do zwykłego tekstu: bez znaczników, encje odkodowane.
const czystyTytul = (s) => odkoduj(s.replace(/<[^>]*>/g, ''));

async function czytajListe({ id, stan, teraz, stron, strona }) {
  const widziane = stan.widziane ?? {};
  const pierwszy = !stan.ostatnio_widziany;
  const granica = dzien(dniWstecz(teraz, 7));
  const wszystkie = [];
  for (let n = 1; n <= stron; n++) {
    const lista = await strona(n);
    wszystkie.push(...lista);
    const wszystkieNowe = lista.every((w) => !(w.link in widziane));
    const najstarszy = lista.reduce((m, w) => (w.data < m ? w.data : m), lista[0].data);
    if (lista.koniec || !wszystkieNowe || (pierwszy && najstarszy < granica)) break;
  }
  return {
    od: pierwszy ? granica : stan.ostatnio_widziany,
    ostatnio_widziany: najnowszy(wszystkie.map((w) => w.data), stan.ostatnio_widziany, teraz),
    wpisy: wszystkie.map((w) => ({
      klucz: w.link,
      id: w.link,
      data: w.data,
      swiezy: true,
      // Pierwszy przebieg: starsze niż 7 dni tylko zapamiętujemy, nie wpisujemy do dziennika.
      tylkoZapamietaj: pierwszy && w.data < granica,
      tytul: w.tytul,
      link: w.link,
      ocena: { zrodlo: id, tytul: w.tytul },
    })),
  };
}

// ── gov.pl (Ministerstwo Energii, Państwowa Agencja Atomistyki): strona HTML (RSS brak).
//    Spis: div.art-prev > ul > li z span.date (DD.MM.RRRR), div.title > a[href]. 10 wpisów na stronę.
export function czytajListeGov(html) {
  const start = html.indexOf('<div class="art-prev');
  if (start === -1) throw new BladZrodla('na stronie nie ma spisu wpisów (div.art-prev) – zmienił się wygląd strony?');
  const koniec = html.indexOf('</ul>', start);
  if (koniec === -1) throw new BladZrodla('spis wpisów bez zakończenia listy – zmienił się wygląd strony?');
  const elementy = html.slice(start, koniec).split(/<li[\s>]/).slice(1);
  if (elementy.length === 0) throw new BladZrodla('spis wpisów jest pusty – zmienił się wygląd strony?');
  return elementy.map((li, i) => {
    const data = li.match(/<span class="date">\s*(\d{2})\.(\d{2})\.(\d{4})\s*<\/span>/);
    const tytul = li.match(/<div class="title">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!data || !tytul) throw new BladZrodla(`wpis ${i + 1}: brak daty DD.MM.RRRR albo tytułu z linkiem – zmienił się wygląd strony?`);
    const href = odkoduj(tytul[1]);
    const nazwa = czystyTytul(tytul[2]);
    if (!nazwa) throw new BladZrodla(`wpis ${i + 1}: pusty tytuł`);
    let link;
    try {
      link = new URL(href, GOV).href;
    } catch {
      throw new BladZrodla(`wpis ${i + 1}: niepoprawny link`);
    }
    return { data: `${data[3]}-${data[2]}-${data[1]}`, tytul: nazwa, link };
  });
}

const czytajGov = (id, adres) => async ({ pobierz, stan, teraz }) => czytajListe({
  id, stan, teraz, stron: STRON_GOV,
  strona: async (n) => czytajListeGov(await pobierz(n === 1 ? adres : `${adres}?page=${n}&size=10`, 'html')),
});
export const czytajMe = czytajGov('me-aktualnosci', ME_LISTA);
export const czytajPaa = czytajGov('paa-aktualnosci', PAA_LISTA);

// ── PEJ: API WordPressa (RSS brak – /feed/ przekierowuje na stronę główną, 18.12.2026). Tylko wpisy po polsku
//    (lang=pl – bez niego API miesza wpisy angielskie) i tylko 4 pola (_fields – bez treści wpisów).
//    Każdy link musi prowadzić do polskich aktualności – inaczej „nie mogę odczytać” (np. gdy lang=pl przestanie działać).
export const PEJ_LINK = 'https://pej.pl/dla-mediow/aktualnosc/';
export function czytajPostyPej(lista) {
  if (!Array.isArray(lista)) throw new BladZrodla('odpowiedź API PEJ nie jest listą');
  if (lista.length === 0) throw new BladZrodla('API PEJ oddało pustą listę wpisów');
  return lista.map((p, i) => {
    const tytul = typeof p?.title?.rendered === 'string' ? czystyTytul(p.title.rendered) : '';
    if (!DATA_CZAS.test(p?.date ?? '') || !tytul || typeof p?.link !== 'string') {
      throw new BladZrodla(`wpis ${i + 1}: brak daty, tytułu albo linku`);
    }
    if (!p.link.startsWith(PEJ_LINK)) throw new BladZrodla(`wpis ${i + 1}: link spoza polskich aktualności PEJ (${PEJ_LINK})`);
    return { data: p.date.slice(0, 10), tytul, link: p.link };
  });
}

export async function czytajPej({ pobierz, stan, teraz }) {
  return czytajListe({
    id: 'pej-aktualnosci', stan, teraz, stron: STRON_PEJ,
    strona: async (n) => {
      const lista = czytajPostyPej(await pobierz(`${PEJ_API}?lang=pl&per_page=${NA_STRONE_PEJ}&page=${n}&orderby=date&order=desc&_fields=date,link,title`, 'json'));
      // Mniej niż pełna strona = ostatnia (bez pytania o stronę, której nie ma).
      if (lista.length < NA_STRONE_PEJ) lista.koniec = true;
      return lista;
    },
  });
}

// ── OSGE: RSS https://osge.com/feed/ (10 najnowszych wpisów). Z każdego <item> tylko title, link i pubDate –
//    opis i treść wpisu (description, content:encoded) są usuwane przed odczytem. Data – dzień w Warszawie.
export const OSGE_LINK = 'https://osge.com/';
const tekstXml = (s) => czystyTytul(s.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1'));
export function czytajRssOsge(xml) {
  if (!/<rss[\s>]/.test(xml) || !xml.includes('<channel>')) throw new BladZrodla('to nie jest kanał RSS (brak <rss> i <channel>)');
  const elementy = xml.split('<item>').slice(1);
  if (elementy.length === 0) throw new BladZrodla('kanał RSS bez wpisów');
  return elementy.map((it, i) => {
    const bezTresci = it.split('</item>')[0]
      .replace(/<description>[\s\S]*?<\/description>/g, '')
      .replace(/<content:encoded>[\s\S]*?<\/content:encoded>/g, '');
    const pole = (nazwa) => bezTresci.match(new RegExp(`<${nazwa}>([\\s\\S]*?)</${nazwa}>`))?.[1];
    const tytul = tekstXml(pole('title') ?? '');
    const link = tekstXml(pole('link') ?? '');
    const kiedy = new Date(tekstXml(pole('pubDate') ?? ''));
    if (!tytul || !link || Number.isNaN(kiedy.getTime())) throw new BladZrodla(`wpis ${i + 1}: brak tytułu, linku albo daty (pubDate)`);
    if (!link.startsWith(OSGE_LINK) || link.startsWith(`${OSGE_LINK}en/`)) {
      throw new BladZrodla(`wpis ${i + 1}: link spoza polskiej części osge.com`);
    }
    return { data: dzien(kiedy), tytul, link };
  });
}

export async function czytajOsge({ pobierz, stan, teraz }) {
  return czytajListe({
    id: 'osge-aktualnosci', stan, teraz, stron: 1,
    strona: async () => czytajRssOsge(await pobierz(OSGE_RSS, 'xml')),
  });
}

export const ZRODLA = [
  { id: 'sejm-api', nazwa: 'API Sejmu – procesy legislacyjne', czytaj: czytajSejm },
  { id: 'eli', nazwa: 'ELI – Dziennik Ustaw i Monitor Polski', czytaj: czytajEli },
  { id: 'me-aktualnosci', nazwa: 'Ministerstwo Energii – aktualności', czytaj: czytajMe },
  { id: 'pej-aktualnosci', nazwa: 'Polskie Elektrownie Jądrowe – aktualności', czytaj: czytajPej },
  { id: 'osge-aktualnosci', nazwa: 'Orlen Synthos Green Energy – aktualności (RSS)', czytaj: czytajOsge },
  { id: 'paa-aktualnosci', nazwa: 'Państwowa Agencja Atomistyki – aktualności', czytaj: czytajPaa },
];
