// Nagłówki bezpieczeństwa (decyzja Ani 26.11.2026): sprawdzian pliku public/_headers (Cloudflare Pages).
// Lokalny „vite preview” nie czyta _headers – nagłówki na żywo sprawdzamy na podglądzie Cloudflare (curl -I).
// Uruchom: node --test scripts/testy-naglowki.mjs (także w npm run sprawdz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLIK_TEKSTOW_MCP, PLIK_FORMATU_TERMINOW } from './teksty-mcp.mjs';

const PLIK = resolve(import.meta.dirname, '..', 'public/_headers');

// Plik _headers: wiersz bez wcięcia = ścieżka, wiersze z wcięciem = „Nazwa: wartość” dla tej ścieżki.
function reguly(tekst) {
  const wynik = new Map();
  let sciezka = null;
  for (const wiersz of tekst.split('\n')) {
    if (!wiersz.trim() || wiersz.trim().startsWith('#')) continue;
    if (!/^\s/.test(wiersz)) {
      sciezka = wiersz.trim();
      wynik.set(sciezka, new Map());
      continue;
    }
    const i = wiersz.indexOf(':');
    assert.ok(sciezka && i > 0, `zły wiersz: „${wiersz}”`);
    wynik.get(sciezka).set(wiersz.slice(0, i).trim().toLowerCase(), wiersz.slice(i + 1).trim());
  }
  return wynik;
}

test('public/_headers istnieje', () => {
  assert.ok(existsSync(PLIK));
});

test('/*: HSTS bez preload, X-Frame-Options DENY, Permissions-Policy, CSP włączone (od 27.11.2026)', () => {
  const r = reguly(readFileSync(PLIK, 'utf-8')).get('/*');
  assert.ok(r, 'brak reguły /*');
  assert.match(r.get('strict-transport-security'), /^max-age=31536000; includeSubDomains$/);
  assert.ok(!/preload/i.test(r.get('strict-transport-security')), 'HSTS bez preload');
  assert.equal(r.get('x-frame-options'), 'DENY');
  const pp = r.get('permissions-policy');
  for (const f of ['camera', 'microphone', 'geolocation', 'fullscreen']) assert.match(pp, new RegExp(`(^|, )${f}=\\(\\)`), `Permissions-Policy: ${f}`);
  // 27.11.2026: Report-Only → Content-Security-Policy (żywa strona: 0 naruszeń na 6 stronach, komputer i telefon).
  const csp = r.get('content-security-policy');
  assert.ok(csp, 'brak Content-Security-Policy');
  assert.ok(!r.has('content-security-policy-report-only'), 'została też wersja Report-Only');
  for (const d of ["default-src 'self'", "script-src 'self'", "frame-ancestors 'none'", "object-src 'none'"]) assert.ok(csp.includes(d), `CSP: ${d}`);
  assert.match(csp, /connect-src [^;]*https:\/\/gibs\.earthdata\.nasa\.gov/);
});

test('/kafelki/*: reguła długiego przechowywania została bez zmian', () => {
  const r = reguly(readFileSync(PLIK, 'utf-8')).get('/kafelki/*');
  assert.ok(r, 'brak reguły /kafelki/*');
  assert.equal(r.get('cache-control'), 'public, max-age=31536000, immutable');
});

// S2 (decyzja Ani 11.12.2026): kodowanie plików /data/ – bez charset Safari pokazuje polskie litery jako krzaczki.
// Cloudflare: Content-Type z _headers zastępuje domyślny, ale gdy ten sam nagłówek pasuje do dwóch reguł – wartości
// sklejają się przecinkiem. Dlatego do każdego pliku z /data/ ma pasować dokładnie jedna reguła z Content-Type.
// Wzór ścieżki jak w Cloudflare: * – dowolne znaki (jedna gwiazdka), :nazwa – jeden odcinek adresu.
const pasuje = (wzor, adres) =>
  new RegExp(`^${wzor.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:\w+/g, '[^/]+')}$`).test(adres);

test('/data/*.json, /data/*.geojson i /data/*.mjs: Content-Type z charset=utf-8', () => {
  const r = reguly(readFileSync(PLIK, 'utf-8'));
  assert.equal(r.get('/data/*.json')?.get('content-type'), 'application/json; charset=utf-8', 'reguła /data/*.json');
  assert.equal(r.get('/data/*.geojson')?.get('content-type'), 'application/geo+json; charset=utf-8', 'reguła /data/*.geojson');
  // M2c (decyzja Ani 11.12.2026): moduł zapisu terminów dla serwera MCP.
  assert.equal(r.get('/data/*.mjs')?.get('content-type'), 'text/javascript; charset=utf-8', 'reguła /data/*.mjs');
});

test('każdy plik z /data/ (także teksty-mcp.json i kalendarz-format.mjs z budowania): dokładnie jedna reguła z Content-Type, z charset=utf-8', () => {
  const r = reguly(readFileSync(PLIK, 'utf-8'));
  const pliki = [...readdirSync(resolve(import.meta.dirname, '..', 'public/data')), PLIK_TEKSTOW_MCP.replace(/^data\//, ''), PLIK_FORMATU_TERMINOW.replace(/^data\//, '')];
  assert.ok(pliki.length > 10, `za mało plików w public/data (${pliki.length})`);
  for (const plik of pliki) {
    const adres = `/data/${plik}`;
    const zTypem = [...r].filter(([wzor, n]) => n.has('content-type') && pasuje(wzor, adres));
    assert.equal(zTypem.length, 1, `${adres}: reguł z Content-Type ${zTypem.length} (${zTypem.map(([w]) => w).join(', ') || 'żadnej'}) – ma być dokładnie jedna`);
    const typ = zTypem[0][1].get('content-type');
    assert.match(typ, /; charset=utf-8$/, `${adres}: Content-Type bez charset=utf-8 („${typ}”)`);
    assert.ok(typ.startsWith(plik.endsWith('.geojson') ? 'application/geo+json' : plik.endsWith('.mjs') ? 'text/javascript' : 'application/json'), `${adres}: zły typ „${typ}”`);
  }
  // Inne pliki strony (HTML, kafelki) – bez Content-Type z _headers (zostaje typ od Cloudflare).
  for (const adres of ['/', '/mapa/', '/kafelki/0/0/0.png', '/fonts/outfit-latin-300-normal.woff2']) {
    assert.deepEqual([...r].filter(([w, n]) => n.has('content-type') && pasuje(w, adres)).map(([w]) => w), [], `${adres}: Content-Type z _headers`);
  }
});
