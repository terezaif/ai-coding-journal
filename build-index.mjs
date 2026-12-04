#!/usr/bin/env node
// Builds index.html, the table of contents: one row per entry in entries/, newest first.
// Run: node build-index.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { css, footer } from './theme.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

const entries = readdirSync(join(here, 'entries')).filter((f) => f.endsWith('.md')).map((f) => {
  const name = basename(f, '.md');
  const raw = readFileSync(join(here, 'entries', f), 'utf8');
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { console.error(`${f}: no front matter`); process.exit(1); }
  const meta = Object.fromEntries(fm[1].split('\n').map((l) => { const at = l.indexOf(':'); return [l.slice(0, at).trim(), l.slice(at + 1).trim()]; }));
  if (!existsSync(join(here, `${name}.html`))) { console.error(`${name}.html is missing: run node build.mjs entries/${f} first`); process.exit(1); }
  const verdicts = [...raw.matchAll(/^verdict:\s*(\w+)/gm)].map((m) => m[1]);
  const n = (v) => verdicts.filter((x) => x === v).length;
  const [y, m, d] = meta.date.split('-').map(Number);
  return { name, meta, date: `${d} ${months[m - 1]} ${y}`, adopt: n('adopt'), tryN: n('try'), ignore: n('ignore'), total: verdicts.length };
}).sort((a, b) => b.meta.date.localeCompare(a.meta.date));

const regLines = readFileSync(join(here, 'experiments.md'), 'utf8').split('\n').filter((l) => l.startsWith('|'));
const regRows = regLines.slice(2).map(cells);
const statusOf = (r) => r[3].split(',')[0].trim();
const count = (s) => regRows.filter((r) => statusOf(r) === s).length;

const title = (t) => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const row = (e) => `
    <li><a class="row" href="${e.name}.html">
      <span class="num">${esc(e.meta.log)}</span>
      <span class="what">
        <span class="t">${title(e.meta.title)}</span>
        <span class="sub">${e.date} · covers ${esc(e.meta.window)}${e.meta.figure_title ? ` · figure: ${esc(e.meta.figure_title)}` : ''}</span>
      </span>
      <span class="counts"><span class="v v-adopt">${e.adopt} adopt</span><span class="v v-try">${e.tryN} try</span><span class="v v-ignore">${e.ignore} ignore</span></span>
    </a></li>`;

const stat = (n, label) => `<div class="stat"><div class="big">${n}</div><div class="lbl">${label}</div></div>`;
const reg = `<div class="tablewrap"><table><thead><tr>${cells(regLines[0]).slice(0, 4).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${regRows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="st st-${statusOf(r).replace(/\s+/g, '-')}">${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>`;

const tocCss = `
  .toc { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
  .row { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 18px 0; border-bottom: 1px solid var(--line); text-decoration: none; }
  .row:hover .t, .row:focus-visible .t { text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 5px; }
  .num { font-family: var(--display); font-size: 64px; line-height: .9; color: var(--accent); }
  .what { display: block; min-width: 0; }
  .t { display: block; font-family: var(--display); text-transform: uppercase; font-size: 34px; line-height: 1; font-weight: 700; }
  .t em { font-style: normal; color: var(--accent); }
  .sub { display: block; margin-top: 6px; font-family: var(--mono); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
  .counts { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  @media (max-width: 720px) { .row { grid-template-columns: 56px minmax(0, 1fr); } .num { font-size: 44px; } .t { font-size: 27px; } .counts { grid-column: 2; justify-content: flex-start; } }
`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tereza's AI Coding Journal: learning to work with AI coding agents</title>
<style>${css}${tocCss}</style>
</head>
<body>
<main>
  <header class="hero">
    <p class="kicker">A weekly journal · ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} so far</p>
    <h1>Tereza's AI Coding <em>Journal</em></h1>
    <div class="lead"><p>Each week an agent reads a fixed list of sources on working with AI coding agents and tells me what to adopt, try or ignore, judged against how I work today. Each entry records what it recommended, what I tried, and what happened.</p></div>
  </header>

  <div class="stats">${stat(entries.length, entries.length === 1 ? 'entry' : 'entries')}${stat(entries.reduce((s, e) => s + e.total, 0), 'recommended')}${stat(count('kept'), 'experiments kept')}${stat(count('trying'), 'still trying')}</div>

  <h2>Entries</h2>
  <ol class="toc">${entries.map(row).join('')}
  </ol>

  <h2>Experiments so far</h2>
  ${reg}

  ${footer()}
</main>
</body>
</html>
`;

writeFileSync(join(here, 'index.html'), html);
console.log(`wrote ${join(here, 'index.html')} (${entries.length} entries, ${regRows.length} experiments)`);
