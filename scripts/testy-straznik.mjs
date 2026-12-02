// Test „na sucho” strażnika (.claude/hooks/straznik.mjs): podajemy mu dane takie, jakie wysyła Claude Code,
// i sprawdzamy decyzję. Żadne polecenie nie jest wykonywane – strażnik tylko czyta tekst.
// Uruchomienie: node scripts/testy-straznik.mjs
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const straznik = path.join(repo, '.claude/hooks/straznik.mjs');

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
const plik = (tool_name, file_path) => ({ tool_name, tool_input: { file_path } });

// [opis, dane, oczekiwana decyzja: 'deny' | 'ask' | 'brak']
const PRZYPADKI = [
  // rm rekurencyjne – zawsze deny
  ['rm -rf', bash('rm -rf dist'), 'deny'],
  ['rm -r', bash('rm -r dist'), 'deny'],
  ['rm -fr', bash('rm -fr dist'), 'deny'],
  ['rm -Rf', bash('rm -Rf dist'), 'deny'],
  ['rm -f -r (osobno)', bash('rm -f -r dist'), 'deny'],
  ['rm --recursive', bash('rm --recursive --force dist'), 'deny'],
  ['/bin/rm -rf', bash('/bin/rm -rf dist'), 'deny'],
  ['\\rm i sudo', bash('sudo \\rm -rf dist'), 'deny'],
  ['r\'\'m (cudzysłowy)', bash("r''m -rf dist"), 'deny'],
  ['bash -c', bash("bash -c 'rm -rf dist'"), 'deny'],
  ['$( … )', bash('echo $(rm -rf dist)'), 'deny'],
  ['po && ', bash('cd /tmp && rm -rf x'), 'deny'],
  ['find -exec / xargs', bash('find . -name x | xargs rm -rf'), 'deny'],
  ['przez zmienną', bash('X=rm; $X -rf dist'), 'deny'],
  ['eval', bash('eval "rm -rf dist"'), 'deny'],
  // git commit / push – ask
  ['git commit', bash('git commit -m "test"'), 'ask'],
  ['git push', bash('git push origin feat/x'), 'ask'],
  ['git -C … commit', bash('git -C /tmp/repo commit --allow-empty -m x'), 'ask'],
  ['git add && git commit', bash('git add . && git commit -m x'), 'ask'],
  ['bash -c "git push"', bash('bash -c "git push"'), 'ask'],
  ['/usr/bin/git commit', bash('/usr/bin/git commit -m x'), 'ask'],
  // .claude/ – ask
  ['Edit .claude/settings.json', plik('Edit', path.join(repo, '.claude/settings.json')), 'ask'],
  ['Write .claude/hooks/…', plik('Write', path.join(repo, '.claude/hooks/x.mjs')), 'ask'],
  ['Write .CLAUDE (wielkie litery)', plik('Write', path.join(repo, '.CLAUDE/settings.local.json')), 'ask'],
  ['NotebookEdit w .claude', { tool_name: 'NotebookEdit', tool_input: { notebook_path: path.join(repo, '.claude/a.ipynb') } }, 'ask'],
  ['Write src/../.claude', plik('Write', path.join(repo, 'src/../.claude/settings.json')), 'ask'],
  ['Bash sed -i .claude', bash('sed -i "" s/a/b/ .claude/settings.json'), 'ask'],
  ['Bash echo > .claude', bash('echo {} > .claude/settings.local.json'), 'ask'],
  // przepuszczone – brak zdania strażnika
  ['git status', bash('git status'), 'brak'],
  ['git diff', bash('git diff package.json'), 'brak'],
  ['git log', bash('git log --oneline -5'), 'brak'],
  ['rm plik.txt', bash('rm plik.txt'), 'brak'],
  ['rm -f plik.txt', bash('rm -f plik.txt'), 'brak'],
  ['rmdir', bash('rmdir pusty'), 'brak'],
  ['grep -r (bez rm)', bash('grep -rn "formularz" src'), 'brak'],
  ['ls -R', bash('ls -R public'), 'brak'],
  ['npm run sprawdz', bash('npm run sprawdz'), 'brak'],
  ['cat CLAUDE.md', bash('cat CLAUDE.md'), 'brak'],
  ['odczyt ~/.claude', bash('ls ~/.claude/hooks'), 'brak'],
  ['Edit src/main.js', plik('Edit', path.join(repo, 'src/main.js')), 'brak'],
  ['Write plik-.claude-nie', plik('Write', path.join(repo, 'docs/.claude-notatki.md')), 'brak'],
  ['Read .claude (odczyt)', plik('Read', path.join(repo, '.claude/settings.json')), 'brak'],
  // znane fałszywe alarmy – akceptujemy (lepiej za dużo niż za mało)
  ['FAŁSZYWY ALARM: grep "rm -rf"', bash('grep -rn "rm -rf" docs'), 'deny'],
  ['FAŁSZYWY ALARM: git log --grep push', bash('git log --grep push'), 'ask'],
  ['git rm -r --cached', bash('git rm -r --cached dist'), 'deny'],
  // uszkodzone dane – ask
  ['zepsuty JSON', '{nie json', 'ask'],
];

let bledy = 0;
const wiersze = [];
for (const [opis, dane, oczekiwane] of PRZYPADKI) {
  const wejscie = typeof dane === 'string' ? dane : JSON.stringify({ ...dane, cwd: repo });
  const w = spawnSync(process.execPath, [straznik], {
    input: wejscie,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  let wynik = 'brak';
  if (w.status !== 0) wynik = `kod ${w.status}`;
  else if (w.stdout.trim()) wynik = JSON.parse(w.stdout).hookSpecificOutput.permissionDecision;
  const ok = wynik === oczekiwane;
  if (!ok) bledy++;
  const pokaz = typeof dane === 'string' ? dane : dane.tool_input.command ?? `${dane.tool_name} ${path.relative(repo, dane.tool_input.file_path ?? dane.tool_input.notebook_path)}`;
  wiersze.push(`| ${ok ? '✅' : '❌'} | ${opis} | \`${pokaz.replace(/\|/g, '\\|')}\` | ${oczekiwane} | ${wynik} |`);
}

console.log('| | Przypadek | Polecenie / plik | Oczekiwane | Wynik |\n|---|---|---|---|---|');
console.log(wiersze.join('\n'));
console.log(`\n${PRZYPADKI.length - bledy}/${PRZYPADKI.length} zgodnych`);
process.exit(bledy ? 1 : 0);
