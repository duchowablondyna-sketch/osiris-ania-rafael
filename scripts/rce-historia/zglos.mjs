// Robot RCE (PR 1b, decyzje Ani 9.12.2026) – zgłoszenia: PR z nowym plikiem historii albo issue przy błędzie.
// NIGDY nie scala – nie ma takiego polecenia. Uruchamiany w GitHub Actions; w testach z podmienionym `uruchom`
// (bez sieci, bez gh i bez git).
//
//   node scripts/rce-historia/zglos.mjs pr --wynik <katalog> --repo <katalog repo> --tryb <tryb>
//   node scripts/rce-historia/zglos.mjs problem --wynik <katalog> --tryb <tryb> --pobierz <wynik zadania> --zglos-pr <wynik zadania>
//
// PR (zadanie „Zgłoś PR”: contents: write, pull-requests: write):
//   – nic nie wysyła, gdy jest OTWARTY PR z „[Robot OSIRIS] Historia RCE” w tytule albo istnieje gałąź o tej samej
//     nazwie (ta sama data); stara gałąź robot-osiris/rce-… bez otwartego PR nie blokuje – przypomnienie w podsumowaniu;
//   – gałąź robot-osiris/rce-RRRR-MM-DD (ostatnia doba w nowym pliku), jedyny push – na tę gałąź;
//   – commit bez znacznika pomijania budowy Cloudflare (Ania chce podglądu gałęzi; przy scalaniu „squash” znacznik
//     mógłby zablokować budowę main);
//   – tryb wymus-pr: gałąź robot-osiris/test-…, „[Robot OSIRIS][TEST]”, plik-znacznik i nagłówek „SYMULACJA – NIE SCALAĆ”.
// Issue (zadanie „Zgłoś problem”: tylko issues: write):
//   – „[Robot OSIRIS] Problem z historią RCE – DD.MM.RRRR”, w trybach testowych „[Robot OSIRIS][TEST] …”; bez duplikatów
//     (otwarte issue z tym samym początkiem tytułu); prefiks testowy i prawdziwy nie blokują się nawzajem;
//   – przypisane do właścicielki repo + wzmianka @; gdy gh odrzuci przypisanie – issue bez przypisania (wzmianka zostaje).
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { dataPL, tytulPR, PREFIKS_PR } from './porownaj.mjs';

export const PLIK_DANYCH = 'public/data/rce-historia.json';
export const ZNACZNIK_TESTU = 'robot-osiris-test/ZNACZNIK-TESTU.md';
export const GALAZ_ROBOTA = 'robot-osiris/';
export const PREFIKS_ISSUE = '[Robot OSIRIS] Problem z historią RCE';
export const PREFIKS_ISSUE_TEST = '[Robot OSIRIS][TEST] Problem z historią RCE';
const NAGLOWEK_SYMULACJI = '> **SYMULACJA – tryb wymus-pr, NIE SCALAĆ.** Testowy PR Robota OSIRIS: zamknij bez scalania i usuń gałąź `robot-osiris/test-…`.\n\n';

const dzisISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
const domyslneUruchom = (cwd) => (cmd, args) => execFileSync(cmd, args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });

function raportuj(log, podsumowanie) {
  return (tekst) => {
    log(tekst);
    if (podsumowanie) appendFileSync(podsumowanie, `${tekst}\n\n`);
  };
}

// ── PR ─────────────────────────────────────────────────────────────────────────────────────────────────

export function zglosPR({ wynikDir, repo, tryb, uruchom, log = console.log, podsumowanie = null, recenzent = process.env.RECENZENT, repoGh = process.env.GITHUB_REPOSITORY, runId = process.env.GITHUB_RUN_ID ?? String(Date.now()) }) {
  const run = uruchom ?? domyslneUruchom(repo);
  const raport = raportuj(log, podsumowanie);
  const wynik = JSON.parse(readFileSync(join(wynikDir, 'wynik.json'), 'utf-8'));
  const symulacja = tryb === 'wymus-pr';
  if (wynik.stan === 'blad') throw new Error('wynik z błędem – PR nie powstaje (zasada wszystko albo nic)');
  if (!symulacja && wynik.stan !== 'zmiany') {
    raport(`Robot OSIRIS: stan „${wynik.stan}” – nie otwieram PR.`);
    return { akcja: 'nic' };
  }
  const t = tytulPR({ ostatnia: wynik.ostatnia, zmianWstecz: wynik.zmian_wstecz, test: symulacja });
  const galaz = symulacja ? `${GALAZ_ROBOTA}test-${runId}` : `${GALAZ_ROBOTA}rce-${wynik.ostatnia}`;
  const przypomnienia = [];

  if (!symulacja) {
    const otwarte = JSON.parse(run('gh', ['pr', 'list', '-R', repoGh, '--state', 'open', '--limit', '200', '--json', 'number,title,headRefName']) || '[]');
    const galezie = run('git', ['ls-remote', '--heads', 'origin']).split('\n')
      .map((l) => l.split('\t')[1]?.replace('refs/heads/', '')).filter(Boolean);
    const blokujacyPR = otwarte.find((p) => p.title.startsWith(PREFIKS_PR));
    if (blokujacyPR) {
      raport(`Jest otwarty PR #${blokujacyPR.number} „${blokujacyPR.title}” – nic nie wysyłam (najpierw scal albo zamknij tamten).`);
      return { akcja: 'juz-zgloszone', powod: 'otwarty-pr' };
    }
    if (galezie.includes(galaz)) {
      raport(`Gałąź ${galaz} już istnieje na GitHubie – nic nie wysyłam. Jeśli jej PR jest zamknięty albo scalony: usuń gałąź ${galaz}.`);
      return { akcja: 'juz-zgloszone', powod: 'galaz' };
    }
    const zPR = new Set(otwarte.map((p) => p.headRefName));
    for (const g of galezie.filter((g) => g.startsWith(`${GALAZ_ROBOTA}rce-`) && !zPR.has(g)).sort()) {
      przypomnienia.push(`Przypomnienie: usuń gałąź ${g} (bez otwartego PR).`);
    }
  }

  run('git', ['switch', '-q', '-c', galaz]);
  copyFileSync(join(wynikDir, 'rce-historia.json'), join(repo, PLIK_DANYCH));
  run('git', ['add', PLIK_DANYCH]);
  const opisPlik = join(wynikDir, 'opis-pr.md');
  let opis = readFileSync(join(wynikDir, 'opis.md'), 'utf-8');
  if (symulacja) {
    mkdirSync(join(repo, 'robot-osiris-test'), { recursive: true });
    writeFileSync(
      join(repo, ZNACZNIK_TESTU),
      '# SYMULACJA – tryb wymus-pr, NIE SCALAĆ\n\nTen plik dodał Robot OSIRIS (historia RCE) tylko po to, żeby testowy PR zawsze miał co pokazać.\n' +
        `Przebieg: ${runId} · data: ${dzisISO()}\nZamknij PR bez scalania – ten plik nie powinien trafić na main.\n`,
    );
    run('git', ['add', ZNACZNIK_TESTU]);
    opis = NAGLOWEK_SYMULACJI + opis;
  }
  writeFileSync(opisPlik, opis);
  const zmiany = run('git', ['diff', '--cached', '--name-only']).trim();
  if (!zmiany) {
    raport('Robot OSIRIS: nic do zapisania – plik historii identyczny jak na main. Nie otwieram PR (to nie jest błąd).');
    return { akcja: 'nic-do-zapisania' };
  }
  if (!galaz.startsWith(GALAZ_ROBOTA)) throw new Error(`gałąź spoza ${GALAZ_ROBOTA}: ${galaz}`);
  run('git', ['-c', 'user.name=Robot OSIRIS', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit', '-q', '-m', t, '-m', 'Źródło: PSE S.A., raporty.pse.pl (raport rce-pln). Obliczenia: scripts/rce-historia/. Robot nigdy nie scala – scala Ania.']);
  run('git', ['push', '-q', 'origin', `HEAD:refs/heads/${galaz}`]);
  const adres = run('gh', ['pr', 'create', '-R', repoGh, '--base', 'main', '--head', galaz, '--title', t, '--body-file', opisPlik]).trim();
  try {
    run('gh', ['pr', 'edit', '-R', repoGh, galaz, '--add-reviewer', recenzent ?? '']);
  } catch {
    raport(`Nie udało się dodać prośby o przegląd dla ${recenzent}.`);
  }
  raport(`Robot OSIRIS: PR „${t}” z gałęzi ${galaz}: ${adres}`);
  for (const p of przypomnienia) raport(p);
  return { akcja: 'pr', tytul: t, galaz, adres, przypomnienia };
}

// ── Issue ──────────────────────────────────────────────────────────────────────────────────────────────

const ETAPY = { pobierz: 'pobieranie z API PSE (zadanie „Pobierz z API PSE”)', 'zglos-pr': 'zgłoszenie PR (zadanie „Zgłoś PR”)' };

export function trescIssue({ tryb, etap, wynikZadania, komunikat, osoba, przebieg }) {
  const test = tryb.startsWith('wymus');
  const L = [];
  if (osoba) L.push(`@${osoba} – Robot OSIRIS zgłasza problem z historią cen RCE, potrzebna Twoja decyzja.`, '');
  if (test) L.push(`> **SYMULACJA – tryb ${tryb}.** To nie jest prawdziwy błąd. Sprawdź, czy issue jest przypisane do Ciebie, i zamknij je.`, '');
  L.push(`**Co się nie udało:** ${ETAPY[etap] ?? etap} – wynik zadania: \`${wynikZadania}\``);
  L.push(`**Komunikat:** ${komunikat ? '`' + komunikat.replace(/[`\r\n]/g, ' ') + '`' : 'brak (zadanie przerwane przed zapisem wyniku, np. przekroczony czas) – patrz log przebiegu'}`);
  if (przebieg) L.push(`**Przebieg:** ${przebieg}`);
  L.push('');
  L.push('Na stronie nic się nie zmieniło: zasada wszystko albo nic – żadnego PR z częścią danych, `public/data/rce-historia.json` na main bez zmian.');
  L.push('');
  L.push('**Co zrobić** (BEZPIECZENSTWO.md → „Robot RCE”):');
  L.push('- przeczytać log przebiegu;');
  L.push('- błąd jednorazowy (HTTP 5xx, limit czasu, sieć) – uruchomić robota ręcznie (Actions → „Robot OSIRIS – historia RCE” → Run workflow, tryb normalny) albo poczekać do następnego terminu;');
  L.push('- zmiana w API PSE (inne pola, zły JSON, obcy nextLink) – poprawić odczyt w `scripts/rce-historia/` (z testami) albo opisać zmianę u PSE;');
  L.push('- błąd przy zgłoszeniu PR – sprawdzić gałęzie `robot-osiris/rce-…` i uprawnienia workflow;');
  L.push('- zamknąć issue ręcznie.');
  return L.join('\n') + '\n';
}

export function zglosProblem({ wynikDir, tryb, etap, wynikZadania, uruchom, log = console.log, podsumowanie = null, osoba = process.env.RECENZENT, repoGh = process.env.GITHUB_REPOSITORY, przebieg = process.env.PRZEBIEG, dzis = dzisISO() }) {
  const run = uruchom ?? domyslneUruchom(process.cwd());
  const raport = raportuj(log, podsumowanie);
  const test = tryb.startsWith('wymus');
  const prefiks = test ? PREFIKS_ISSUE_TEST : PREFIKS_ISSUE;
  const t = `${prefiks} – ${dataPL(dzis)}`;

  const otwarte = JSON.parse(run('gh', ['issue', 'list', '-R', repoGh, '--state', 'open', '--limit', '200', '--json', 'number,title']) || '[]');
  const jest = otwarte.find((i) => i.title.startsWith(prefiks));
  if (jest) {
    raport(`Jest już otwarte issue #${jest.number} „${jest.title}” – nowego nie tworzę.`);
    return { akcja: 'juz-zgloszone', numer: jest.number };
  }

  let komunikat = null;
  const plikWyniku = wynikDir ? join(wynikDir, 'wynik.json') : null;
  if (plikWyniku && existsSync(plikWyniku)) {
    try {
      komunikat = JSON.parse(readFileSync(plikWyniku, 'utf-8')).komunikat ?? null;
    } catch { /* uszkodzony wynik – issue i tak powstaje */ }
  }
  const trescPlik = join(wynikDir && existsSync(wynikDir) ? wynikDir : process.cwd(), 'opis-issue.md');
  writeFileSync(trescPlik, trescIssue({ tryb, etap, wynikZadania, komunikat, osoba, przebieg }));

  const bazowe = ['issue', 'create', '-R', repoGh, '--title', t, '--body-file', trescPlik];
  let adres;
  let przypisane = false;
  if (osoba) {
    try {
      adres = run('gh', [...bazowe, '--assignee', osoba]).trim();
      przypisane = true;
    } catch (e) {
      raport(`GitHub odrzucił przypisanie (${String(e?.message ?? e).split('\n')[0].slice(0, 200)}) – tworzę issue bez przypisania; powiadomienie przez wzmiankę @${osoba} w treści.`);
    }
  } else raport('Uwaga: brak loginu właścicielki (RECENZENT) – issue bez przypisania i bez wzmianki.');
  if (!adres) adres = run('gh', bazowe).trim();
  if (przypisane) {
    // Bez prawa push GitHub potrafi pominąć przypisanie po cichu – sprawdzamy i piszemy w podsumowaniu.
    const lista = run('gh', ['issue', 'view', adres, '-R', repoGh, '--json', 'assignees', '--jq', '.assignees[].login']).trim().split('\n');
    if (!lista.includes(osoba)) {
      przypisane = false;
      raport(`Issue bez przypisania – GitHub po cichu pominął assignee ${osoba} (token z samym issues: write); powiadomienie przez wzmiankę @${osoba} w treści.`);
    }
  }
  raport(`Robot OSIRIS: otwarte issue „${t}”${przypisane ? ` – przypisane do ${osoba}` : ' – bez przypisania'}: ${adres}`);
  return { akcja: 'issue', tytul: t, adres, przypisane };
}

// ── Uruchomienie z workflow ────────────────────────────────────────────────────────────────────────────

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [rodzaj, ...reszta] = process.argv.slice(2);
  const { values: a } = parseArgs({
    args: reszta,
    options: { wynik: { type: 'string' }, repo: { type: 'string' }, tryb: { type: 'string' }, pobierz: { type: 'string' }, 'zglos-pr': { type: 'string' } },
  });
  const podsumowanie = process.env.GITHUB_STEP_SUMMARY || null;
  if (rodzaj === 'pr' && a.wynik && a.repo && a.tryb) {
    zglosPR({ wynikDir: a.wynik, repo: a.repo, tryb: a.tryb, podsumowanie });
  } else if (rodzaj === 'problem' && a.tryb) {
    // Który etap zawiódł: najpierw pobieranie, potem zgłoszenie PR.
    const pobieranieZle = a.pobierz === 'failure' || a.pobierz === 'cancelled';
    zglosProblem({
      wynikDir: a.wynik, tryb: a.tryb, podsumowanie,
      etap: pobieranieZle ? 'pobierz' : 'zglos-pr',
      wynikZadania: pobieranieZle ? a.pobierz : a['zglos-pr'],
    });
  } else {
    console.error('Użycie: zglos.mjs pr --wynik … --repo … --tryb … | zglos.mjs problem --wynik … --tryb … --pobierz … --zglos-pr …');
    process.exit(2);
  }
}
