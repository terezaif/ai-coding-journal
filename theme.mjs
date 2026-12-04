// The shared look of every log page: the day 2 palette and type.
export const css = `
  :root {
    --bg: #0a0a0a; --ink: #f2f0ea; --muted: #8e8b84; --line: #2a2928; --card: #131312; --soft: #1a1918;
    --accent: #e5261c; --on-accent: #ffffff;
    --display: "DIN Condensed", "Impact", "Haettenschweiler", "Arial Narrow Bold", "Arial Narrow", sans-serif;
    --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; }
  html { color-scheme: dark; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 1040px; margin: 0 auto; padding: 32px 20px 64px; }
  a { color: var(--ink); text-decoration-color: var(--accent); text-underline-offset: 3px; }
  code { background: var(--soft); color: var(--accent); padding: 1px 4px; border-radius: 2px; font-family: var(--mono); font-size: 13px; }
  .kicker, .tag, .stat .lbl, th, .series { font-family: var(--mono); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
  .kicker { margin: 0 0 10px; }
  h1 { font-family: var(--display); font-size: clamp(44px, 7vw, 84px); line-height: .92; text-transform: uppercase; letter-spacing: .005em; margin: 0 0 14px; font-weight: 700; }
  h1 em { font-style: normal; color: var(--accent); }
  h2 { font-family: var(--display); text-transform: uppercase; letter-spacing: .03em; font-weight: 700; font-size: 26px; color: var(--accent); margin: 40px 0 12px; }
  .lead { font-size: 17px; max-width: 800px; margin: 0 0 26px; }
  .top { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: 22px; align-items: start; }
  .top aside h2 { margin-top: 0; }
  .figcap { margin: 0 0 18px; color: var(--ink); }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  main > .stats { grid-template-columns: repeat(4, 1fr); }
  .stat { background: var(--card); border: 1px solid var(--line); border-radius: 2px; padding: 12px 14px; }
  .stat .big { font-family: var(--display); font-size: 40px; line-height: 1; }
  .items { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .item { background: var(--card); border: 1px solid var(--line); border-radius: 2px; padding: 14px 16px; }
  .item h3 { font-family: var(--display); text-transform: uppercase; letter-spacing: .02em; font-size: 23px; line-height: 1.02; margin: 10px 0 8px; font-weight: 700; }
  .item p { margin: 0 0 8px; }
  .item .src { color: var(--muted); font-size: 14px; margin: 0; }
  .item .src a { color: var(--muted); }
  .tags { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .v { font-family: var(--mono); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: 2px 8px; border-radius: 2px; border: 1px solid var(--accent); }
  .v-adopt { background: var(--accent); color: var(--on-accent); }
  .v-try { color: var(--accent); }
  .v-ignore { border-color: var(--line); color: var(--muted); }
  .tag.did { color: var(--ink); }
  .prose { max-width: 800px; }
  .prose p { margin: 0 0 12px; }
  .prose ul { margin: 0 0 14px; padding-left: 20px; }
  .prose li { margin-bottom: 8px; }
  .tablewrap { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  th, td { text-align: left; padding: 8px 10px 8px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-weight: 400; }
  .st { font-family: var(--mono); font-size: 12px; text-transform: uppercase; letter-spacing: .05em; white-space: nowrap; color: var(--muted); }
  .st-kept { color: var(--ink); }
  .st-trying { color: var(--accent); }
  details { background: var(--card); border: 1px solid var(--line); border-radius: 2px; padding: 10px 14px; margin-top: 36px; }
  summary { cursor: pointer; font-family: var(--mono); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; }
  details .prose { margin-top: 10px; }
  .series { margin-top: 32px; padding-top: 14px; border-top: 1px solid var(--line); }
  .figwrap.iso[data-theme] { --anatomy-page: var(--bg); --anatomy-card: var(--card); --anatomy-lit: var(--accent); --anatomy-strong: var(--ink); --anatomy-text: var(--muted); --anatomy-muted: var(--muted);
    --anatomy-hi: #efece4; --anatomy-mid: #96928a; --anatomy-lo: #5f5c55; --anatomy-faint: #3b3936; --anatomy-dot: #efece4;
    --anatomy-shade-0: #111110; --anatomy-shade-1: #181817; --anatomy-shade-2: #1f1e1d; --anatomy-shade-3: #262524; --anatomy-top: #2c2b29; --anatomy-face: #292726;
    --anatomy-lit-top: #5a1712; --anatomy-lit-shade: #36100d; }
  .figwrap .iso-figure { margin: 0; }
  @media (max-width: 860px) { .top { grid-template-columns: 1fr; } main > .stats { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 640px) { .items { grid-template-columns: 1fr; } }
`;

// The footer line every page ends with. `extra` is appended inside the paragraph.
export const footer = (extra = "") => `<p class="series">A weekly journal of staying up to date and improving my AI workflows. Inspired by <a href="https://advent.craftlions.ai/2026/day/1/">door 1 of Advent of AI</a>.${extra}</p>`;
