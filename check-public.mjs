// Fails when anything in this folder contains a banned word from ../private/banned-words.txt, which is kept out of this repo.
// Run before every publish: node check-public.mjs (hooks/pre-push does it on every push)
// It fails closed: with no banned list it refuses to pass.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const listPath = join(here, '..', 'private', 'banned-words.txt');
const TEXT = new Set(['.yml', '.md', '.html', '.mjs', '.js', '.css', '.json', '.txt', '.svg']);
const SKIP_DIRS = new Set(['node_modules', 'shots', '.git', '_site']);

if (!existsSync(listPath)) {
  console.error(`check-public: no banned list at ${listPath}. Refusing to pass.`);
  process.exit(1);
}
const banned = readFileSync(listPath, 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
if (banned.length === 0) {
  console.error('check-public: the banned list is empty. Refusing to pass.');
  process.exit(1);
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (!SKIP_DIRS.has(name)) yield* files(p); }
    else if (TEXT.has(extname(name))) yield p;
  }
}

const hits = [];
let count = 0;
for (const file of files(here)) {
  count++;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const low = line.toLowerCase();
    for (const word of banned) {
      const at = low.indexOf(word.toLowerCase());
      if (at >= 0) hits.push(`${relative(here, file)}:${i + 1}: "${word}" in "${line.slice(Math.max(0, at - 30), at + word.length + 30).trim()}"`);
    }
  });
}

if (hits.length) {
  console.error(`check-public: ${hits.length} banned word(s) in ${count} files:`);
  for (const h of hits) console.error('  ' + h);
  process.exit(1);
}
console.log(`check-public: ok, ${count} files, ${banned.length} banned words, 0 hits`);
