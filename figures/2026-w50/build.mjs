// Builds the test panel figure (one probe per rule: a total hides what a single lamp shows) with the anatomy kit.
// Run: node build.mjs   (writes out/figure.html, out/figure.css, out/figure.js and figure-preview.html)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const SKILL = join(homedir(), ".claude/skills/anatomy");
const k = await import(join(SKILL, "kit/iso-kit.mjs"));
const { kitScript } = await import(join(SKILL, "scripts/inline-kit.mjs"));
const HERE = dirname(fileURLToPath(import.meta.url));

// ---------- truth: the 60-session test reported in the entry's first item ----------
// Ten checks per run. With the instruction text the median total is 10; with a one-line file it is 9.
// The one check that changes is the rule the code does not show: 15 of 15 runs with the text, 3 of 15 without.
const CHECKS = 10, RULE = 1;                                  // RULE: index of the lamp for that check
const WITH = { total: 10, rule: 15 }, WITHOUT = { total: 9, rule: 3 }, RUNS = 15;

// ---------- world plan (x to the right, y toward the viewer's left, z up) ----------
const BASE = { x: -74, y: -42, w: 148, d: 88, r: 8 };
const CAB = { x: -64, y: -34, w: 128, d: 20, r: 2 };          // lamp cabinet at the back
const CAB_Z = [3, 44];
const FACE = CAB.y + CAB.d;                                   // the cabinet's front face (y)
const LAMP_X = (i) => -54 + i * 12, LAMP_Y = -24;
const DIAL = [-38, 18], DIAL_R = 10, DIAL_Z = 14;
const SWEEP = [-Math.PI * 0.75, Math.PI * 1.5];               // 0 at lower left, 10 at lower right
const READER = { x: 18, y: 4, w: 40, d: 24, r: 2 };           // card reader: two jaws on a foot
const SLOT = [15, 16.6];                                      // the slot between the jaws (y)
const CARD = { x: 24, y: SLOT[0] + 0.2, w: 28, d: 1.2, r: 0.2 };
const CARD_Z = [3, 37], LIFT = 9.5, JAW_TOP = 13;
const LABEL = { x: -20, y: 28, w: 34, d: 10, r: 1.5 };

const W = 560, H = 440;
const fitPts = [...k.boxCorners(BASE, -17, 0), ...k.boxCorners(CAB, 0, 52), ...k.boxCorners(CARD, 0, CARD_Z[1] + LIFT)];
const P = k.fitProjection(fitPts, W, H, { pad: 26, azimuth: 40 });

// ---------- helpers ----------
const S = (paths, o) => k.solidSvg(paths, o);
const L = (d, o) => k.lineSvg(d, o);
const dots = (pts, o) => k.dotsSvg(k.pointsAt(pts, P), o);
const slab = (plan, z, h, steps = 4, bevel = 0) => k.slabOf(plan, z, h, P, steps, bevel);
const cyl = (x, y, r, z, h, steps = 28, bevel = 0) => k.cylinder(x, y, r, z, h, P, steps, bevel);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const halo = (plan, z, h) => `<path class="iso-halo" d="${k.haloOf(plan, z, h, P)}"/>`;
const seg = (a, b) => k.segment(a, b, P);

// ---------- base ----------
const base = [];
base.push(halo(BASE, -17, 12));
for (const [x, y] of byDepth(k.corners(BASE, 16))) {
  base.push(S(cyl(x, y, 7, -17, 1.6, 28), { tone: "lo" }));
  base.push(S(cyl(x, y, 5.4, -15.4, 3.4, 28), { tone: "mid" }));
}
base.push(S(slab(BASE, -12, 12, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(BASE, -6, P, 8), { tone: "faint" }) }));
base.push(L(k.planOutline(k.insetPlan(BASE, 5), 0, P), { tone: "lo" }));
base.push(k.corners(BASE, 10).map(([x, y]) => L(k.ring(x, y, 2.2, 0, P, 14), { tone: "lo" })).join("") + dots(k.corners(BASE, 10).map(([x, y]) => [x, y, 0]), { size: 0.5 }));
// label plate with rule lines standing for printed text
base.push(S(slab(LABEL, 0, 0.8, 4), { tone: "lo", crease: "none" }));
base.push(L(k.planOutline(k.insetPlan(LABEL, 1.6), 0.8, P), { tone: "faint" }));
[[22, 31], [16, 33.5], [9, 36]].forEach(([len, yy], i) =>
  base.push(L(k.lineOnTop([LABEL.x + 5, yy], [LABEL.x + 5 + len, yy], 0.8, P), { tone: i ? "lo" : "mid", free: true })));
base.push(dots([[LABEL.x + 2.6, LABEL.y + 2.6, 0.8], [LABEL.x + LABEL.w - 2.6, LABEL.y + LABEL.d - 2.6, 0.8]], { size: 0.45 }));

// ---------- lamp cabinet ----------
const cab = [];
const CAB_FOOT = k.insetPlan(CAB, -2);
cab.push(halo(CAB_FOOT, 0, 4));
cab.push(S(slab(CAB_FOOT, 0, 3, 4, 0.4), { tone: "lo" }));
cab.push(S(slab(CAB, CAB_Z[0], CAB_Z[1] - CAB_Z[0], 4, 0.8), { tone: "mid", inner: L(k.sideSeam(CAB, 8, P, 4) + k.sideSeam(CAB, 40, P, 4), { tone: "faint" }) }));
cab.push(L(k.planOutline(k.insetPlan(CAB, 2.4), CAB_Z[1], P, 4), { tone: "faint" }));
cab.push(dots(k.corners(CAB, 4).map(([x, y]) => [x, y, CAB_Z[1]]), { size: 0.45 }));
// a shelf rail on the front face with ticks hanging from its lower edge: one major tick under every lamp
const RAIL = { x: -61, y: FACE, w: 122, d: 1.4, r: 0.3 };
{
  let minor = "", major = "";
  for (let i = 0; i <= 36; i++) {
    const x = -54 + i * 3, big = i % 4 === 0;
    const d = seg([x, FACE, 26], [x, FACE, big ? 23.8 : 24.8]);
    if (big) major += d; else minor += d;
  }
  cab.push(L(minor, { tone: "lo" }), L(major, { tone: "hi" }));
}
cab.push(S(slab(RAIL, 26, 1.6, 2, 0.3), { tone: "mid" }));
// one name plate per lamp on the front face, each with two rule lines and a rivet
for (let i = 0; i < CHECKS; i++) {
  const x = LAMP_X(i), yf = FACE + 0.7;
  cab.push(S(slab({ x: x - 3.6, y: FACE, w: 7.2, d: 0.7, r: 0.2 }, 30.5, 8.5, 2), { tone: i === RULE ? "hi" : "lo", crease: "none" }));
  cab.push(L(seg([x - 2.2, yf, 36.4], [x + 2.2, yf, 36.4]), { tone: i === RULE ? "hi" : "mid", free: true }));
  cab.push(L(seg([x - 2.2, yf, 34.4], [x + 0.8, yf, 34.4]), { tone: "lo", free: true }));
  cab.push(dots([[x, yf, 32]], { size: 0.4 }));
}
// two sockets low on the front face: the wires from the reader and to the meter end here
const SOCK = [[-38, 0], [38, 1]];
for (const [x] of SOCK) {
  cab.push(S(slab({ x: x - 4, y: FACE, w: 8, d: 2.2, r: 0.5 }, 9, 7, 2, 0.3), { tone: "lo" }));
  cab.push(dots([[x - 2, FACE + 2.2, 12.5], [x + 2, FACE + 2.2, 12.5]], { size: 0.4 }));
}
// vent: closed slots on the front face between the sockets
for (let i = 0; i < 7; i++) {
  const x = -15 + i * 5;
  cab.push(L(seg([x, FACE, 10], [x, FACE, 16]) + seg([x + 1.6, FACE, 10], [x + 1.6, FACE, 16]) + seg([x, FACE, 10], [x + 1.6, FACE, 10]) + seg([x, FACE, 16], [x + 1.6, FACE, 16]), { tone: "faint" }));
}
// lamps on the cabinet top: a bezel, a dark lens, and a bright lens over it. Only the rule lamp can go out.
const lamps = [];
for (let i = CHECKS - 1; i >= 0; i--) {
  const x = LAMP_X(i), z = CAB_Z[1];
  lamps.push(L(k.ring(x, LAMP_Y, 5, z, P, 28), { tone: "faint" }));
  lamps.push(S(cyl(x, LAMP_Y, 4.2, z, 1.6, 28, 0.3), { tone: "mid" }));
  lamps.push(L(k.knurl(x, LAMP_Y, 4.2, z + 0.2, z + 1.4, 14, P, 0.2), { tone: "lo" }));
  if (i === RULE) {
    lamps.push(S(cyl(x, LAMP_Y, 3, z + 1.6, 3.6, 24, 0.9), { tone: "lo" }));
    lamps.push(`<g data-rule-lamp>${S(cyl(x, LAMP_Y, 3, z + 1.6, 3.6, 24, 0.9), { tone: "hi", lit: true })}${dots([[x, LAMP_Y, z + 5.2]], { size: 0.7, tone: "hi" })}</g>`);
  } else {
    lamps.push(S(cyl(x, LAMP_Y, 3, z + 1.6, 3.6, 24, 0.9), { tone: "hi" }));
    lamps.push(dots([[x, LAMP_Y, z + 5.2]], { size: 0.55, tone: "hi" }));
  }
}

// ---------- wires on the base ----------
const wires = [];
wires.push(k.wireSvg(k.iso([SOCK[0][0], FACE + 2.2, 0], P), k.iso([DIAL[0], DIAL[1] - 14, 0], P), { tone: "lo", size: 1 }));
wires.push(k.wireSvg(k.iso([SOCK[1][0], FACE + 2.2, 0], P), k.iso([SOCK[1][0], READER.y - 2, 0], P), { tone: "lo", size: 1 }));
// the socket shells drop a short lead to the base
for (const [x] of SOCK) wires.push(L(seg([x, FACE + 2.2, 9], [x, FACE + 2.2, 0]), { tone: "lo" }));

// ---------- meter: one needle for the total ----------
function dialStation() {
  const [DX, DY] = DIAL;
  const p = [];
  p.push(halo({ x: DX - 14, y: DY - 14, w: 28, d: 28, r: 14 }, 0, 3));
  p.push(S(cyl(DX, DY, 14, 0, 2.4, 48, 0.5), { tone: "lo" }));
  p.push(dots([0, 1, 2, 3].map((i) => [DX + 12.4 * Math.sin(i * Math.PI / 2 + 0.6), DY - 12.4 * Math.cos(i * Math.PI / 2 + 0.6), 2.4]), { size: 0.45 }));
  p.push(S(cyl(DX, DY, 12, 2.4, 9, 56, 0.6), { tone: "mid", inner: L(k.sideArc(DX, DY, 12, 7, P, 40), { tone: "faint" }) }));
  p.push(L(k.knurl(DX, DY, 12, 7, 11.4, 40, P, 0.3), { tone: "lo" }));
  p.push(S(cyl(DX, DY, 11, 11.4, 2.6, 56, 0.4), { tone: "hi" }));
  p.push(L(k.ring(DX, DY, DIAL_R, DIAL_Z, P, 56), { tone: "lo" }));
  const t = k.radialTicks(DX, DY, DIAL_R, CHECKS, 5, DIAL_Z, [1.2, 2.2], P, SWEEP[0], SWEEP[1]);
  p.push(L(t.minor, { tone: "mid" }), L(t.major, { tone: "hi" }));
  p.push(`<path class="iso-line" data-tone="hi" data-free="" data-needle stroke-width="1.1" d=""/>`);
  p.push(dots([[DX, DY, DIAL_Z]], { size: 1.1, tone: "hi" }));
  return p.join("");
}

// ---------- card reader: a foot, a back jaw, the card, a front jaw ----------
const FOOT = k.insetPlan(READER, -2);
const JAW_B = { x: READER.x, y: READER.y, w: READER.w, d: SLOT[0] - READER.y, r: 1.2 };
const JAW_F = { x: READER.x, y: SLOT[1], w: READER.w, d: READER.y + READER.d - SLOT[1], r: 1.2 };
const readerBack = [];
readerBack.push(halo(FOOT, 0, 3));
readerBack.push(S(slab(FOOT, 0, 3, 4, 0.4), { tone: "lo" }));
readerBack.push(dots(k.corners(FOOT, 2.2).map(([x, y]) => [x, y, 3]), { size: 0.45 }));
readerBack.push(S(slab(JAW_B, 3, JAW_TOP - 3, 3, 0.5), { tone: "mid", inner: L(k.sideSeam(JAW_B, 8, P, 3), { tone: "faint" }) }));
readerBack.push(dots([[JAW_B.x + 3, JAW_B.y + 3, JAW_TOP], [JAW_B.x + JAW_B.w - 3, JAW_B.y + 3, JAW_TOP]], { size: 0.45 }));
readerBack.push(L(k.planOutline(k.insetPlan(JAW_B, 1.8), JAW_TOP, P, 3), { tone: "faint" }));
// slot end stop on the far (left) side
readerBack.push(S(slab({ x: READER.x, y: SLOT[0], w: 4, d: SLOT[1] - SLOT[0], r: 0 }, 3, JAW_TOP - 3, 1), { tone: "lo", crease: "none" }));
// the card: the instruction text. Built inserted, lifted by the live code.
const cf = CARD.y + CARD.d, cx0 = CARD.x, cx1 = CARD.x + CARD.w;
const card = [];
card.push(S(slab(CARD, CARD_Z[0], CARD_Z[1] - CARD_Z[0], 1, 0.15), { tone: "hi" }));
// printed lines (rule lines standing for text); the second line is the rule the code does not show
[[20, 33, "mid"], [22, 30.4, "hi"], [14, 27.8, "mid"], [18, 25.2, "mid"], [10, 22.6, "mid"], [16, 20, "mid"], [12, 17.4, "mid"]].forEach(([len, z, tone]) =>
  card.push(L(seg([cx0 + 3, cf, z], [cx0 + 3 + len, cf, z]), { tone, free: true })));
card.push(dots([[cx1 - 3.4, cf, 33.4]], { size: 0.6, tone: "hi" }));
const readerFront = [];
readerFront.push(S(slab({ x: READER.x + READER.w - 4, y: SLOT[0], w: 4, d: SLOT[1] - SLOT[0], r: 0 }, 3, JAW_TOP - 3, 1), { tone: "lo", crease: "none" }));
readerFront.push(S(slab(JAW_F, 3, JAW_TOP - 3, 3, 0.5), { tone: "mid", inner: L(k.sideSeam(JAW_F, 8, P, 3), { tone: "faint" }) }));
readerFront.push(L(k.planOutline(k.insetPlan(JAW_F, 1.8), JAW_TOP, P, 3), { tone: "faint" }));
readerFront.push(dots(k.corners(JAW_F, 3).map(([x, y]) => [x, y, JAW_TOP]), { size: 0.4 }));
// thumb screw that clamps the card
const TS = [READER.x + READER.w - 9, JAW_F.y + JAW_F.d / 2];
readerFront.push(S(cyl(TS[0], TS[1], 2.6, JAW_TOP, 4.4, 20), { tone: "hi" }));
readerFront.push(L(k.knurl(TS[0], TS[1], 2.6, JAW_TOP, JAW_TOP + 4.4, 12, P, 0.1), { tone: "lo" }));
readerFront.push(dots([[TS[0], TS[1], JAW_TOP + 4.4]], { size: 0.5, tone: "hi" }));

// ---------- assemble (back to front) ----------
const body = [
  `<g data-layer="base">${base.join("")}</g>`,
  `<g data-layer="cabinet">${cab.join("")}</g>`,
  `<g data-layer="lamps">${lamps.join("")}</g>`,
  `<g data-layer="wires">${wires.join("")}</g>`,
  `<g data-layer="dial">${dialStation()}</g>`,
  `<g data-layer="reader-back">${readerBack.join("")}</g>`,
  `<g data-card>${card.join("")}</g>`,
  `<g data-layer="reader-front">${readerFront.join("")}</g>`,
].join("");

const svg = k.figureSvg({
  width: W, height: H, body,
  label: "An isometric bench-top test panel. A cabinet at the back carries a row of ten lamps, one per check. In front, a round meter shows the total score and a card reader holds an instruction card. When the card is pulled up, the meter needle moves from ten to nine and one lamp, the second, goes dark.",
});
let plate = k.plateHtml({
  fig: "Fig 2",
  title: "The test panel",
  hint: "Click: pull the card",
  readout: "",
  keys: [
    { mark: "lit", label: "The rule the code does not show" },
    { mark: "raised", label: "The instruction text (card)" },
    { mark: "edge", label: "Total (meter) and ten checks (lamps)" },
  ],
  caption: "From a 60-session test: with the instruction text the median total was 10 of 10, without it 9. One check fell from 15 of 15 runs to 3. The meter barely moves. Only the lamp shows which rule was lost.",
  body: svg,
});
plate = plate
  .replace('<figure class="iso-figure">', '<figure class="iso-figure" data-fig="panel">')
  .replace('<div class="iso-plate">', '<div class="iso-plate" tabindex="0" role="button" aria-label="The test panel. Press to pull the instruction card.">');

// ---------- constants for the live code ----------
const CONST = { P, CHECKS, RUNS, WITH, WITHOUT, LIFT, DIAL: [DIAL[0], DIAL[1], DIAL_Z, DIAL_R - 1.6], SWEEP };
const live = readFileSync(join(HERE, "live.js"), "utf8").replace("__CONST__", JSON.stringify(CONST));

// ---------- output fragments ----------
const FIG_CSS = `
.iso-figure[data-fig="panel"] .iso-plate{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.iso-figure[data-fig="panel"] .iso-plate:focus{outline:none}
.iso-figure[data-fig="panel"] .iso-plate:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
`;
const css = k.ISO_CSS + FIG_CSS;
// escaped so the fragment can sit inside an inline script element
const js = `(() => {\n${kitScript()}\n${live}\n})();\n`.replace(/<\/(script)/gi, "<\\/$1");
mkdirSync(join(HERE, "out"), { recursive: true });
writeFileSync(join(HERE, "out", "figure.html"), plate);
writeFileSync(join(HERE, "out", "figure.css"), css);
writeFileSync(join(HERE, "out", "figure.js"), js);

// ---------- standalone preview (the journal's wrapper and variables on a black page) ----------
const VARS = `--anatomy-page:#0a0a0a;--anatomy-card:#131312;--anatomy-lit:#e5261c;--anatomy-strong:#f2f0ea;--anatomy-text:#8e8b84;--anatomy-muted:#8e8b84;--anatomy-hi:#efece4;--anatomy-mid:#96928a;--anatomy-lo:#5f5c55;--anatomy-faint:#3b3936;--anatomy-dot:#efece4;--anatomy-shade-0:#111110;--anatomy-shade-1:#181817;--anatomy-shade-2:#1f1e1d;--anatomy-shade-3:#262524;--anatomy-top:#2c2b29;--anatomy-face:#292726;--anatomy-lit-top:#5a1712;--anatomy-lit-shade:#36100d`;
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The test panel</title><style>${css}
*{box-sizing:border-box}html{color-scheme:dark}
body{margin:0;background:#0a0a0a;color:#8e8b84;font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.page{width:min(640px,100% - 32px);margin:48px auto 96px}
.figwrap .iso-figure{margin:0}
.figwrap.iso[data-theme]{${VARS}}
</style></head><body><main class="page"><div class="figwrap iso" data-theme="dark">${plate}</div></main><script>${js}</script></body></html>`;
writeFileSync(join(HERE, "figure-preview.html"), page);
console.log("built", { scale: P.scale.toFixed(3), bytes: plate.length, js: js.length });
