#!/usr/bin/env node
// Strażnik bezpieczeństwa OSIRIS – hook PreToolUse Claude Code.
// Dokumentacja: https://code.claude.com/docs/en/hooks (odczyt 2.12.2026).
//
// Zasady (decyzje Ani 2.12.2026):
//   1. Rekurencyjne usuwanie (rm -r / -R / -rf / -fr / --recursive, w każdej postaci) – zawsze "deny".
//   2. git commit i git push – "ask" (okno zgody Ani, z pełną treścią polecenia).
//   3. Zmiany w katalogu .claude/ projektu (Edit, Write, NotebookEdit, MultiEdit, Bash) – "ask".
// Najostrzejsza decyzja wygrywa (deny > ask). Brak dopasowania – brak odpowiedzi (Claude Code decyduje jak zwykle).
// Błąd odczytu danych wejściowych – "ask" (lepiej zapytać, niż przepuścić po cichu).
//
// Uwaga: wykrywanie celowo łapie za dużo (np. grep -r "rm -rf" też jest blokowany).
// To bariera ochronna, a nie mur – ostatnią ochroną main jest ruleset „ochrona-main” na GitHubie.

import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const NARZEDZIA_PLIKOW = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit']);

// Usuwa cudzysłowy i ukośniki wsteczne: r''m, "rm", \rm → rm; bash -c 'rm -rf x' → bash -c rm -rf x.
function normalizuj(polecenie) {
  return polecenie.replace(/\\\n/g, ' ').replace(/[\\'"]/g, '');
}

// Odcinki polecenia rozdzielone operatorami powłoki: ; & | ( ) ` { } < > i nowa linia ($( też, bo „(”).
function odcinki(tekst) {
  return tekst
    .split(/[;&|()`{}<>\n]/)
    .map((o) => o.trim().split(/\s+/).filter(Boolean))
    .filter((o) => o.length > 0);
}

const nazwaProgramu = (slowo) => slowo.split('/').pop();

function flagaRekurencji(slowo) {
  if (/^-[a-zA-Z]*[rR][a-zA-Z]*$/.test(slowo)) return true; // -r, -R, -rf, -fr, -Rf, -vr…
  if (slowo.startsWith('--') && slowo.length >= 3) {
    const nazwa = slowo.slice(2).split('=')[0].toLowerCase();
    return nazwa.length > 0 && 'recursive'.startsWith(nazwa); // --recursive, --rec…
  }
  return false;
}

function usuwanieRekurencyjne(polecenie) {
  const tekst = normalizuj(polecenie);
  for (const slowa of odcinki(tekst)) {
    const i = slowa.findIndex((s) => nazwaProgramu(s) === 'rm');
    if (i !== -1 && slowa.slice(i + 1).some(flagaRekurencji)) return true;
  }
  // Pośrednie wywołanie (zmienna, eval): X=rm; $X -rf … albo $(echo rm) -rf …
  const posrednie = /\$|\beval\b/.test(tekst);
  const jestRm = /(^|[^\w.-])rm([^\w.-]|$)/.test(tekst);
  const jestFlaga = tekst.split(/[\s;&|()`{}<>]+/).some(flagaRekurencji);
  return posrednie && jestRm && jestFlaga;
}

function gitCommitAlboPush(polecenie) {
  const tekst = normalizuj(polecenie);
  const git = /(^|[^\w.-])git([^\w.-]|$)/.test(tekst);
  const akcja = /(^|[^\w-])(commit|push)([^\w]|$)/.test(tekst);
  return git && akcja;
}

function katalogClaude(projekt) {
  return path.resolve(projekt, '.claude').toLowerCase(); // macOS: wielkość liter bez znaczenia
}

function sciezkaWClaude(sciezka, projekt) {
  if (typeof sciezka !== 'string' || sciezka === '') return false;
  const pelna = path.resolve(projekt, sciezka).toLowerCase();
  const kat = katalogClaude(projekt);
  return pelna === kat || pelna.startsWith(kat + path.sep);
}

function bashWClaude(polecenie, projekt) {
  let tekst = normalizuj(polecenie);
  // Katalog domowy ~/.claude to nie jest katalog projektu – pomijamy go.
  const dom = os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  tekst = tekst
    .replace(new RegExp(dom + '/\\.claude', 'gi'), ' ')
    .replace(/(~|\$HOME|\$\{HOME\})\/\.claude/gi, ' ');
  return /(^|[\s=:/(<>])\.claude(\/|$|[\s);&|<>])/i.test(tekst) || tekst.toLowerCase().includes(katalogClaude(projekt));
}

function decyzja(rodzaj, powod) {
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: rodzaj,
      permissionDecisionReason: powod,
    },
  };
}

const PODPIS = 'Strażnik bezpieczeństwa OSIRIS (.claude/hooks/straznik.mjs)';

// Zwraca obiekt JSON do wypisania albo null (brak zdania).
export function ocen(dane, projekt) {
  const narzedzie = dane?.tool_name;
  const wejscie = dane?.tool_input ?? {};

  if (narzedzie === 'Bash') {
    const polecenie = wejscie.command;
    if (typeof polecenie !== 'string') {
      return decyzja('ask', `${PODPIS}: nie udało się odczytać polecenia – potrzebna zgoda Ani.`);
    }
    if (usuwanieRekurencyjne(polecenie)) {
      return decyzja(
        'deny',
        `${PODPIS}: ZABLOKOWANE. Rekurencyjne usuwanie (rm -r, rm -rf, rm -fr, rm -R, --recursive – w każdej postaci) ` +
          `jest w tym projekcie zawsze zabronione: jedna pomyłka w ścieżce kasuje całe foldery, bez kosza. ` +
          `Usuń pliki pojedynczo (rm plik) albo poproś Anię, żeby zrobiła to sama.\nPolecenie: ${polecenie}`,
      );
    }
    const powody = [];
    if (gitCommitAlboPush(polecenie)) {
      powody.push('git commit / git push wymaga zgody Ani. Przeczytaj całe polecenie. Nigdy nie wybieraj „Always allow” ani „Yes, don’t ask again”.');
    }
    if (bashWClaude(polecenie, projekt)) {
      powody.push('polecenie dotyczy katalogu .claude/ (ustawienia i hooki Claude Code) – wymaga zgody Ani.');
    }
    if (powody.length > 0) {
      return decyzja('ask', `${PODPIS}: ${powody.join(' Do tego: ')}\nPolecenie: ${polecenie}`);
    }
    return null;
  }

  if (NARZEDZIA_PLIKOW.has(narzedzie)) {
    const sciezka = wejscie.file_path ?? wejscie.notebook_path;
    if (sciezka === undefined) {
      return decyzja('ask', `${PODPIS}: nie udało się odczytać ścieżki pliku (${narzedzie}) – potrzebna zgoda Ani.`);
    }
    if (sciezkaWClaude(sciezka, projekt)) {
      return decyzja(
        'ask',
        `${PODPIS}: zmiana w katalogu .claude/ (ustawienia i hooki Claude Code) wymaga zgody Ani.\nNarzędzie: ${narzedzie}\nPlik: ${sciezka}`,
      );
    }
  }
  return null;
}

async function main() {
  let surowe = '';
  for await (const kawalek of process.stdin) surowe += kawalek;
  let wynik;
  try {
    const dane = JSON.parse(surowe);
    const projekt = process.env.CLAUDE_PROJECT_DIR || dane.cwd || process.cwd();
    wynik = ocen(dane, projekt);
  } catch {
    wynik = decyzja('ask', `${PODPIS}: nie udało się odczytać danych od Claude Code – potrzebna zgoda Ani.`);
  }
  if (wynik) process.stdout.write(JSON.stringify(wynik));
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
