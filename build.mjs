// Builds one log page from a Markdown entry, the experiments register and the week's figure.
//   node build.mjs entries/2026-w49.md [--no-figure]
// The figure is read from figures/<entry name>/out. With no such folder the page is built without one.
// Writes <entry name>.html next to this file: one file, no dependencies.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

import { css, footer } from "./theme.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const noFigure = args.includes('--no-figure');
const entryArg = args.find((a) => !a.startsWith('--'));
if (!entryArg) { console.error('usage: node build.mjs entries/<name>.md [--no-figure]'); process.exit(1); }
const entryPath = join(here, entryArg);
const name = basename(entryPath, '.md');

// ---------- a small Markdown reader: headings, paragraphs, lists, tables, inline marks ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(s) {
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  out = out.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}
function blocks(lines) {
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) items.push(lines[i++].slice(2));
      html.push('<ul>' + items.map((t) => `<li>${inline(t)}</li>`).join('') + '</ul>');
    } else if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      html.push(table(rows));
    } else {
      const para = [];
      while (i < lines.length && lines[i].trim() && !lines[i].startsWith('- ') && !lines[i].startsWith('|')) para.push(lines[i++]);
      html.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return html.join('\n');
}
function cells(row) { return row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); }
function table(rows) {
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  const statusAt = head.findIndex((h) => h.toLowerCase() === 'status');
  const td = (c, i) => i === statusAt ? `<td><span class="st st-${c.split(',')[0].trim().replace(/\s+/g, '-')}">${inline(c)}</span></td>` : `<td>${inline(c)}</td>`;
  return `<div class="tablewrap"><table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>` +
    body.map((r) => `<tr>${r.map(td).join('')}</tr>`).join('') + '</tbody></table></div>';
}

// ---------- read the entry ----------
const raw = readFileSync(entryPath, 'utf8');
const fm = raw.match(/^---\n([\s\S]*?)\n---\n/);
if (!fm) { console.error('entry has no front matter'); process.exit(1); }
const meta = Object.fromEntries(fm[1].split('\n').map((l) => { const at = l.indexOf(':'); return [l.slice(0, at).trim(), l.slice(at + 1).trim()]; }));
for (const key of ['log', 'title', 'date', 'window']) if (!meta[key]) { console.error(`front matter needs "${key}"`); process.exit(1); }

const sections = [];
let current = { title: null, lines: [] };
for (const line of raw.slice(fm[0].length).split('\n')) {
  if (line.startsWith('## ')) { sections.push(current); current = { title: line.slice(3).trim(), lines: [] }; }
  else current.lines.push(line);
}
sections.push(current);
const intro = sections.find((s) => s.title === null);
const section = (t) => sections.find((s) => s.title === t);
const need = (t) => { const s = section(t); if (!s) { console.error(`entry needs a "## ${t}" section`); process.exit(1); } return s; };

// items: "### title", then "key: value | key: value", then text, then a last line of links
const VERDICTS = ['adopt', 'try', 'ignore'];
const items = [];
{
  let item = null;
  for (const line of need('Recommended this week').lines) {
    if (line.startsWith('### ')) { item = { title: line.slice(4).trim(), lines: [] }; items.push(item); }
    else if (item) item.lines.push(line);
  }
  for (const it of items) {
    const lines = it.lines.filter((l) => l.trim());
    it.meta = Object.fromEntries(lines[0].split('|').map((p) => { const at = p.indexOf(':'); return [p.slice(0, at).trim(), p.slice(at + 1).trim()]; }));
    if (!VERDICTS.includes(it.meta.verdict)) { console.error(`item "${it.title}" needs verdict: adopt, try or ignore`); process.exit(1); }
    it.source = lines[lines.length - 1];
    if (!it.source.startsWith('[')) { console.error(`item "${it.title}" must end with a source link`); process.exit(1); }
    it.text = lines.slice(1, -1);
  }
}
const tries = items.filter((i) => i.meta.verdict === 'try').length;
if (tries > 4) { console.error(`${tries} "try" verdicts: the recipe allows at most four`); process.exit(1); }

// ---------- the register ----------
const regLines = readFileSync(join(here, 'experiments.md'), 'utf8').split('\n').filter((l) => l.startsWith('|'));
const regRows = regLines.slice(2).map(cells);
const statusOf = (r) => r[3].split(',')[0].trim();
const count = (s) => regRows.filter((r) => statusOf(r) === s).length;

// ---------- the figure ----------
let fig = null;
const out = join(here, 'figures', name, 'out');
if (!noFigure && !existsSync(out)) { console.log(`no figures/${name}/out: building without a figure`); }
if (!noFigure && existsSync(out)) {
  for (const f of ['figure.html', 'figure.css', 'figure.js']) if (!existsSync(join(out, f))) { console.error(`missing figures/${name}/out/${f}: run node figures/${name}/build.mjs, or pass --no-figure`); process.exit(1); }
  fig = { html: readFileSync(join(out, 'figure.html'), 'utf8'), css: readFileSync(join(out, 'figure.css'), 'utf8'), js: readFileSync(join(out, 'figure.js'), 'utf8') };
}

// ---------- the page ----------
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const [y, m, d] = meta.date.split('-').map(Number);
const dateText = `${d} ${months[m - 1]} ${y}`;
const plainTitle = meta.title.replace(/\*/g, '');
const acted = items.filter((i) => ['tried', 'done'].includes(i.meta.did)).length;

const itemHtml = (it) => `
    <article class="item">
      <div class="tags"><span class="v v-${it.meta.verdict}">${it.meta.verdict}</span>${it.meta.gap ? `<span class="tag">gap: ${esc(it.meta.gap)}</span>` : ''}${it.meta.did ? `<span class="tag did">${esc(it.meta.did)}</span>` : ''}</div>
      <h3>${inline(it.title)}</h3>
      <p>${inline(it.text.join(' '))}</p>
      <p class="src">${inline(it.source)}</p>
    </article>`;

const stat = (n, label) => `<div class="stat"><div class="big">${n}</div><div class="lbl">${label}</div></div>`;
const stats = `<div class="stats">${stat(items.length, 'recommended')}${stat(acted, 'acted on')}${stat(count('kept'), 'experiments kept')}${stat(count('trying'), 'still trying')}</div>`;

const figBlock = fig ? `
  <div class="top">
    <div class="figwrap iso" data-theme="dark">${fig.html}</div>
    <aside>
      <h2 class="figtitle">Fig ${Number(meta.log)}: ${esc(meta.figure_title || '')}</h2>
      <p class="figcap">${inline(meta.figure_caption || '')}</p>
      ${stats}
    </aside>
  </div>` : `
  ${stats}`;


const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tereza's AI Coding Journal ${esc(meta.log)}: ${esc(plainTitle)}</title>
<style>${css}${fig ? '\n' + fig.css : ''}</style>
</head>
<body>
<main>
  <header class="hero">
    <p class="kicker"><a href="index.html">Tereza's AI Coding Journal</a> · Entry ${esc(meta.log)} · ${dateText} · covers ${esc(meta.window)}</p>
    <h1>${inline(meta.title)}</h1>
    <div class="lead">${blocks(intro.lines)}</div>
  </header>
${figBlock}

  <h2>Recommended this week</h2>
  <div class="items">${items.map(itemHtml).join('')}
  </div>

  <h2>What I tried</h2>
  <div class="prose">${blocks(need('What I tried').lines)}</div>

  <h2>What happened</h2>
  <div class="prose">${blocks(need('What happened').lines)}</div>

  <h2>Experiments so far</h2>
  ${table(regLines.map((l) => { const c = cells(l); return '| ' + c.slice(0, 4).join(' | ') + ' |'; }))}

  <details>
    <summary>How this journal is made</summary>
    <div class="prose">${blocks(need('How this journal is made').lines)}</div>
  </details>

  ${footer(` <a href="index.html">All entries</a>`)}
</main>
${fig ? `<script>\n${fig.js}\n</script>` : ''}
</body>
</html>
`;

const outPath = join(here, `${name}.html`);
writeFileSync(outPath, html);
console.log(`wrote ${outPath} (${items.length} items, ${regRows.length} experiments${fig ? ', with figure' : ', no figure'})`);
