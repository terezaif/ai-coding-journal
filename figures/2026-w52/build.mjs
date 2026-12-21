// Builds the balance figure (the same tickets weighed with a process and without it) with the anatomy kit.
// Run: node build.mjs   (writes out/figure.html, out/figure.css, out/figure.js and figure-preview.html)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const SKILL = join(homedir(), ".claude/skills/anatomy");
const k = await import(join(SKILL, "kit/iso-kit.mjs"));
const { kitScript } = await import(join(SKILL, "scripts/inline-kit.mjs"));
const HERE = dirname(fileURLToPath(import.meta.url));

// ---------- truth: four tickets, each run once per setup (Björn Rochel, "2026 in review") ----------
// 1 = solved. With the pipeline three of four were solved, without it all four. Which one failed is not stated.
const RESULTS = { with: [1, 1, 0, 1], without: [1, 1, 1, 1] };

// ---------- world plan (x to the right, y toward the viewer's left, z up) ----------
const BASE = { x: -68, y: -36, w: 136, d: 72, r: 8 };
const PED = { x: -12, y: -10, w: 24, d: 20, r: 3 };
const COL_R = 3.6, COL_TOP = 110;
const BLOCK = { x: -4, y: -3, w: 8, d: 6, r: 0.6 };
const PIVZ = 116;                                   // beam underside, the knife edge
const BEAM = { x: -51, y: -2, w: 102, d: 4, r: 1 };
const BEAM_H = 4;
const ARM = 46;                                     // pivot to pan hanger
const PANZ = 44, PAN_R = 15, PAN_H = 1.6;
const ROD_Y = 13.2, ROD_R = 0.7;
const PLATE = { x: -13, y: 4.4, w: 26, d: 1.4, r: 0.3 };
const PLATE_Z = [6, 26];
const NEEDLE = { y: 6.6, len: 95 };
const TILT = 0.085;                                 // beam slope per ticket of difference
const SLOTS = [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]];
const WT = { r: 3.7, h: 3.6 };
const RACK = { x: 20, y: 17, w: 36, d: 12, r: 1.5 };
const LABEL = { x: -22, y: 20, w: 30, d: 10, r: 1.5 };
const LEVEL = [-50, 22];

const W = 560, H = 480;
const fitPts = [...k.boxCorners(BASE, -17, 0), ...k.boxCorners({ x: -62, y: -16, w: 124, d: 32, r: 1 }, 40, 128)];
const P = k.fitProjection(fitPts, W, H, { pad: 26, azimuth: 40 });

// ---------- helpers ----------
const S = (paths, o) => k.solidSvg(paths, o);
const L = (d, o) => k.lineSvg(d, o);
const dots = (pts, o) => k.dotsSvg(k.pointsAt(pts, P), o);
const slab = (plan, z, h, steps = 4, bevel = 0) => k.slabOf(plan, z, h, P, steps, bevel);
const cyl = (x, y, r, z, h, steps = 28, bevel = 0) => k.cylinder(x, y, r, z, h, P, steps, bevel);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const halo = (plan, z, h) => `<path class="iso-halo" d="${k.haloOf(plan, z, h, P)}"/>`;
const screws = (plan, inset, z, ringR = 1.6) =>
  k.corners(plan, inset).map(([x, y]) => L(k.ring(x, y, ringR, z, P, 14), { tone: "lo" })).join("") +
  dots(k.corners(plan, inset).map(([x, y]) => [x, y, z]), { size: 0.5 });

// ---------- base ----------
const base = [];
base.push(halo(BASE, -17, 12));
for (const [x, y] of byDepth(k.corners(BASE, 16))) {
  base.push(S(cyl(x, y, 7, -17, 1.6, 28), { tone: "lo" }));
  base.push(S(cyl(x, y, 5.4, -15.4, 3.4, 28), { tone: "mid" }));
}
base.push(S(slab(BASE, -12, 12, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(BASE, -6, P, 8), { tone: "faint" }) }));
base.push(L(k.planOutline(k.insetPlan(BASE, 5), 0, P), { tone: "lo" }));
base.push(screws(BASE, 10, 0, 2.2));
// shadows of the two pans on the base
for (const sx of [-ARM, ARM]) base.push(halo({ x: sx - 12, y: -12, w: 24, d: 24, r: 12 }, 0, 2));
// label plate with rule lines standing for printed text
base.push(S(slab(LABEL, 0, 0.8, 4), { tone: "lo", crease: "none" }));
base.push(L(k.planOutline(k.insetPlan(LABEL, 1.6), 0.8, P), { tone: "faint" }));
[[20, 23.4], [14, 26], [8, 28.4]].forEach(([len, yy], i) =>
  base.push(L(k.lineOnTop([LABEL.x + 4.5, yy], [LABEL.x + 4.5 + len, yy], 0.8, P), { tone: i ? "lo" : "mid", free: true })));
base.push(dots([[LABEL.x + 2.4, LABEL.y + 2.4, 0.8], [LABEL.x + LABEL.w - 2.4, LABEL.y + LABEL.d - 2.4, 0.8]], { size: 0.45 }));
// bubble level
base.push(S(cyl(LEVEL[0], LEVEL[1], 6, 0, 2.2, 32, 0.4), { tone: "mid" }));
base.push(L(k.ring(LEVEL[0], LEVEL[1], 4.2, 2.2, P, 28), { tone: "lo" }));
base.push(L(k.ring(LEVEL[0], LEVEL[1], 1.6, 2.2, P, 16), { tone: "hi" }));
base.push(dots([[LEVEL[0] + 0.3, LEVEL[1] - 0.2, 2.2]], { size: 0.5, tone: "hi" }));
// rack: four seats where the unused weights are kept
base.push(S(slab(RACK, 0, 2, 4, 0.4), { tone: "lo", inner: L(k.sideSeam(RACK, 1, P, 4), { tone: "faint" }) }));
[0, 1, 2, 3].forEach((i) => {
  const x = RACK.x + 5.4 + i * 8.4, y = RACK.y + 6;
  base.push(L(k.ring(x, y, 3, 2, P, 20), { tone: "lo" }));
  base.push(dots([[x, y, 2]], { size: 0.4 }));
});
// two knurled levelling screws at the back corners
for (const [x, y] of byDepth([[-54, -26], [54, -26]])) {
  base.push(S(cyl(x, y, 4, 0, 4, 24, 0.4), { tone: "mid" }));
  base.push(L(k.knurl(x, y, 4, 0.6, 4, 16, P), { tone: "lo" }));
  base.push(dots([[x, y, 4]], { size: 0.55, tone: "hi" }));
}

// ---------- column, knife block and the scale plate ----------
const column = [];
column.push(S(slab(PED, 0, 6, 6, 0.6), { tone: "lo", inner: L(k.sideSeam(PED, 3, P, 6), { tone: "faint" }) }));
column.push(dots(k.corners(PED, 3).map(([x, y]) => [x, y, 6]), { size: 0.5 }));
column.push(S(cyl(0, 0, 5.2, 6, 3, 28, 0.4), { tone: "mid" }));
column.push(S(cyl(0, 0, COL_R, 9, COL_TOP - 9, 28), { tone: "mid", inner: L(k.sideArc(0, 0, COL_R, 40, P, 18) + k.sideArc(0, 0, COL_R, 42, P, 18) + k.sideArc(0, 0, COL_R, 100, P, 18), { tone: "faint" }) }));
column.push(S(cyl(0, 0, 4.8, COL_TOP, 2.4, 28, 0.4), { tone: "mid" }));
column.push(S(slab(BLOCK, COL_TOP + 2.4, PIVZ - COL_TOP - 2.4, 2, 0.3), { tone: "hi" }));
// scale plate in front of the column: ticks hang from its top edge
column.push(S(slab(PLATE, PLATE_Z[0], PLATE_Z[1] - PLATE_Z[0], 2, 0.3), { tone: "mid" }));
{
  const yf = PLATE.y + PLATE.d, zt = PLATE_Z[1] - 0.2;
  let minor = "", major = "";
  for (let i = -4; i <= 4; i++) {
    const x = i * 2.5, big = i % 4 === 0;
    const d = k.segment([x, yf, zt], [x, yf, zt - (big ? 3.8 : 2.2)], P);
    if (big) major += d; else minor += d;
  }
  column.push(L(minor, { tone: "lo" }), L(major, { tone: "hi" }));
  column.push(dots([-10, 0, 10].map((x) => [x, yf, zt - 3.8]), { size: 0.5, tone: "hi" }));
  column.push(dots([[-11, yf, 9], [11, yf, 9]], { size: 0.45 }));
  // two rule lines standing for the maker's engraving
  column.push(L(k.segment([-6, yf, 13], [6, yf, 13], P), { tone: "lo", free: true }) + L(k.segment([-3.5, yf, 10.8], [3.5, yf, 10.8], P), { tone: "faint", free: true }));
}

// ---------- one pan with its stirrup: built at rest, moved up and down by the live code ----------
function pan(sx) {
  const back = [], front = [];
  back.push(S(cyl(sx, 0, 4, PANZ - 1.4, 1.4, 20), { tone: "lo" }));
  back.push(S(cyl(sx, 0, PAN_R, PANZ, PAN_H, 56, 0.6), { tone: "mid" }));
  back.push(L(k.ring(sx, 0, PAN_R - 1.8, PANZ + PAN_H, P, 48), { tone: "lo" }));
  const top = PANZ + PAN_H, rodH = PIVZ + BEAM_H - top;
  back.push(S(cyl(sx, -ROD_Y, 1.5, top, 1, 12), { tone: "mid", crease: "none" }));
  back.push(S(cyl(sx, -ROD_Y, ROD_R, top + 1, rodH - 1, 10), { tone: "hi", crease: "none" }));
  front.push(S(cyl(sx, ROD_Y, 1.5, top, 1, 12), { tone: "mid", crease: "none" }));
  front.push(S(cyl(sx, ROD_Y, ROD_R, top + 1, rodH - 1, 10), { tone: "hi", crease: "none" }));
  // crossbar of the stirrup rides on the beam end
  const BAR = { x: sx - 1.3, y: -ROD_Y - 1.6, w: 2.6, d: 2 * ROD_Y + 3.2, r: 1 };
  front.push(S(slab(BAR, PIVZ + BEAM_H, 1.6, 3, 0.3), { tone: "hi" }));
  front.push(dots([[sx, -ROD_Y, PIVZ + BEAM_H + 1.6], [sx, ROD_Y, PIVZ + BEAM_H + 1.6], [sx, 0, PIVZ + BEAM_H + 1.6]], { size: 0.45 }));
  return { back: back.join(""), front: front.join("") };
}
function weights(sx, side) {
  const lit = side === "L";
  const order = byDepth(SLOTS.map(([dx, dy], i) => [sx + dx, dy, i]));
  // tickets are numbered in the order they are weighed, whatever the paint order
  return order.map(([x, y, i]) => {
    const z = PANZ + PAN_H;
    const body = S(cyl(x, y, WT.r, z, WT.h, 24, 0.4), { tone: "hi", lit, inner: L(k.sideArc(x, y, WT.r, z + 1.2, P, 14), { tone: lit ? "lo" : "faint" }) }) +
      S(cyl(x, y, 1.3, z + WT.h, 1.5, 12), { tone: "hi", lit, crease: "none" }) +
      dots([[x, y, z + WT.h + 1.5]], { size: 0.4, tone: "hi" });
    return `<g data-wt="${side}${i}" opacity="0">${body}</g>`;
  }).join("");
}
const panL = pan(-ARM), panR = pan(ARM);

// ---------- beam: built level, sheared about the knife edge by the live code ----------
const beam = [];
beam.push(S(slab(BEAM, PIVZ, BEAM_H, 3, 0.5), { tone: "hi", inner: L(k.sideSeam(BEAM, PIVZ + 2, P, 3), { tone: "lo" }) }));
{
  // rider scale on the beam's front face: ticks hang from the top edge
  const yf = BEAM.y + BEAM.d, zt = PIVZ + BEAM_H - 0.15;
  let minor = "", major = "";
  for (let x = -40; x <= 40; x += 4) {
    if (Math.abs(x) < 6) continue;
    const big = x % 20 === 0;
    const d = k.segment([x, yf, zt], [x, yf, zt - (big ? 1.9 : 1.1)], P);
    if (big) major += d; else minor += d;
  }
  beam.push(L(minor, { tone: "lo" }), L(major, { tone: "mid" }));
}
beam.push(S(cyl(0, 0, 3.4, PIVZ + BEAM_H, 2, 24, 0.3), { tone: "mid" }));
beam.push(dots([[0, 0, PIVZ + BEAM_H + 2]], { size: 0.6, tone: "hi" }));
for (const x of [-34, 34]) {
  beam.push(S(cyl(x, 0, 2.2, PIVZ + BEAM_H, 2.6, 16, 0.3), { tone: "mid" }));
  beam.push(L(k.knurl(x, 0, 2.2, PIVZ + BEAM_H + 0.3, PIVZ + BEAM_H + 2.6, 9, P), { tone: "lo" }));
}

const needle = `<path class="iso-line" data-tone="hi" data-free="" data-needle stroke-width="1.1" d=""/>` +
  dots([[0, NEEDLE.y, PIVZ]], { size: 1, tone: "hi" });

// ---------- assemble (back to front) ----------
const body = [
  `<g data-layer="base">${base.join("")}</g>`,
  `<g data-layer="column">${column.join("")}</g>`,
  `<g data-move="L">${panL.back}</g>`, `<g data-weights="L">${weights(-ARM, "L")}</g>`,
  `<g data-move="R">${panR.back}</g>`, `<g data-weights="R">${weights(ARM, "R")}</g>`,
  `<g data-beam>${beam.join("")}</g>`,
  `<g data-layer="needle">${needle}</g>`,
  `<g data-move="L">${panL.front}</g>`,
  `<g data-move="R">${panR.front}</g>`,
].join("");

const svg = k.figureSvg({
  width: W, height: H, body,
  label: "An isometric two-pan beam balance on a bench base. Each solved ticket puts a weight on a pan: the left pan for runs with a process, the right pan for runs without it. The beam tips toward the heavier pan and a pointer on a scale plate shows which side is ahead.",
});
let plate = k.plateHtml({
  fig: "Fig 4",
  title: "The balance",
  hint: "Click: weigh the next ticket",
  readout: "",
  keys: [
    { mark: "lit", label: "Solved with the process (left pan)" },
    { mark: "raised", label: "Solved without it (right pan)" },
    { mark: "edge", label: "Pointer: which side is ahead" },
  ],
  caption: "The same four tickets go to both setups, and each solved ticket puts a weight on its pan. The numbers are Björn Rochel's: three solved with his pipeline, four without it.",
  body: svg,
});
plate = plate
  .replace('<figure class="iso-figure">', '<figure class="iso-figure" data-fig="balance">')
  .replace('<div class="iso-plate">', '<div class="iso-plate" tabindex="0" role="button" aria-label="The balance. Press to weigh the next ticket.">');

// ---------- constants for the live code ----------
const CONST = { P, RESULTS, ARM, PIVZ, TILT, NEEDLE, DROP: 26 };
const live = readFileSync(join(HERE, "live.js"), "utf8").replace("__CONST__", JSON.stringify(CONST));

// ---------- output fragments ----------
const FIG_CSS = `
.iso-figure[data-fig="balance"] .iso-plate{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.iso-figure[data-fig="balance"] .iso-plate:focus{outline:none}
.iso-figure[data-fig="balance"] .iso-plate:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
`;
const css = k.ISO_CSS + FIG_CSS;
// escaped so the fragment can sit inside an inline script element
const js = `(() => {\n${kitScript()}\n${live}\n})();\n`.replace(/<\/(script)/gi, "<\\/$1");
mkdirSync(join(HERE, "out"), { recursive: true });
writeFileSync(join(HERE, "out", "figure.html"), plate);
writeFileSync(join(HERE, "out", "figure.css"), css);
writeFileSync(join(HERE, "out", "figure.js"), js);

// ---------- standalone preview (the journal's wrapper and variables on a black page) ----------
const LIGHT = process.argv.includes("--light");
const VARS = `--anatomy-page:#0a0a0a;--anatomy-card:#131312;--anatomy-lit:#e5261c;--anatomy-strong:#f2f0ea;--anatomy-text:#8e8b84;--anatomy-muted:#8e8b84;--anatomy-hi:#efece4;--anatomy-mid:#96928a;--anatomy-lo:#5f5c55;--anatomy-faint:#3b3936;--anatomy-dot:#efece4;--anatomy-shade-0:#111110;--anatomy-shade-1:#181817;--anatomy-shade-2:#1f1e1d;--anatomy-shade-3:#262524;--anatomy-top:#2c2b29;--anatomy-face:#292726;--anatomy-lit-top:#5a1712;--anatomy-lit-shade:#36100d`;
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The balance</title><style>${css}
*{box-sizing:border-box}html{color-scheme:${LIGHT ? "light" : "dark"}}
body{margin:0;background:${LIGHT ? "#f2f2ef" : "#0a0a0a"};color:#8e8b84;font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.page{width:min(640px,100% - 32px);margin:48px auto 96px}
.figwrap .iso-figure{margin:0}
${LIGHT ? "" : `.figwrap.iso[data-theme]{${VARS}}`}
</style></head><body><main class="page"><div class="figwrap iso" data-theme="${LIGHT ? "light" : "dark"}">${plate}</div></main><script>${js.replace(/<\/(script)/gi, "<\\/$1")}</script></body></html>`;
writeFileSync(join(HERE, LIGHT ? "figure-preview-light.html" : "figure-preview.html"), page);
console.log("built", { scale: P.scale.toFixed(3), bytes: plate.length, js: js.length });
