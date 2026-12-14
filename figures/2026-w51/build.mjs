// Builds the sorter figure (every run ends somewhere: pull request, blocked or failed) with the anatomy kit.
// Run: node build.mjs   (writes out/figure.html, out/figure.css, out/figure.js and figure-preview.html)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const SKILL = join(homedir(), ".claude/skills/anatomy");
const k = await import(join(SKILL, "kit/iso-kit.mjs"));
const { kitScript } = await import(join(SKILL, "scripts/inline-kit.mjs"));
const HERE = dirname(fileURLToPath(import.meta.url));

// ---------- truth: the three ways a run ends in the entry's second item, and its limit of one job at a time ----------
const ENDS = ["pull request", "blocked", "failed"];
const TOUR = [0, 0, 1, 0, 2];                                 // the order the idle loop sends tickets in

// ---------- world plan (x to the right, y toward the viewer's left, z up) ----------
const BASE = { x: -92, y: -50, w: 184, d: 106, r: 8 };
const BELT = { x: -80, y: -10, w: 156, d: 20, r: 2 };
const BELT_Z = 30;                                            // the belt's top surface
const BIN_X = [-24, 12, 48];                                  // bin and pusher centres along the belt
const BIN = { y: 14, w: 26, d: 24, t: 1.5, z0: 2, z1: 18 };
const HOUSE = { y: -32, w: 18, d: 18, z0: 24, z1: 40 };
const PLATE = { y: -12.5, w: 16, d: 1.5, z0: 31, z1: 41 };
const STROKE = 19;                                            // how far a pusher plate travels
const PARCEL = { w: 14, d: 12, h: 9 };
const START_X = -72, LAND_Y = 26;
const GANTRY_X = -64;
const STOP = { x: 72, y: -10, w: 3, d: 20, r: 0.4 };
const LABEL = { x: -84, y: 43, w: 34, d: 9, r: 1.5 };

const W = 560, H = 440;
const fitPts = [...k.boxCorners(BASE, -17, 0), ...k.boxCorners({ x: GANTRY_X, y: -16, w: 4, d: 32 }, 0, 56)];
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
const box = (x, y, w, d, r = 0) => ({ x, y, w, d, r });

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
[[22, 45.6], [16, 47.6], [9, 49.6]].forEach(([len, yy], i) =>
  base.push(L(k.lineOnTop([LABEL.x + 5, yy], [LABEL.x + 5 + len, yy], 0.8, P), { tone: i ? "lo" : "mid", free: true })));
base.push(dots([[LABEL.x + 2.6, LABEL.y + 2.6, 0.8], [LABEL.x + LABEL.w - 2.6, LABEL.y + LABEL.d - 2.6, 0.8]], { size: 0.45 }));
// signal wire on the base: from the scanner's back post along the back to the last pusher stand
base.push(k.wireSvg(k.iso([GANTRY_X + 2, -18, 0], P), k.iso([BIN_X[2], -29, 0], P), { via: [k.iso([GANTRY_X + 2, -40, 0], P), k.iso([BIN_X[2], -40, 0], P)], tone: "lo", size: 1 }));
for (const cx of BIN_X.slice(0, 2)) base.push(k.wireSvg(k.iso([cx, -40, 0], P), k.iso([cx, -29, 0], P), { tone: "lo", size: 0.9 }));

// ---------- pushers: a stand, a housing, and a plate on two rods (the rods are drawn by the live code) ----------
const stands = [], plates = [];
BIN_X.forEach((cx, i) => {
  const foot = box(cx - 6, -29, 12, 12, 1.5), post = box(cx - 3, -26, 6, 6, 0.6);
  const house = box(cx - HOUSE.w / 2, HOUSE.y, HOUSE.w, HOUSE.d, 1.5);
  const face = HOUSE.y + HOUSE.d;
  const s = [];
  s.push(halo(foot, 0, 3));
  s.push(S(slab(foot, 0, 2, 3, 0.3), { tone: "lo" }));
  s.push(dots(k.corners(foot, 2).map(([x, y]) => [x, y, 2]), { size: 0.4 }));
  s.push(S(slab(post, 2, HOUSE.z0 - 2, 2, 0.2), { tone: "mid" }));
  s.push(S(slab(house, HOUSE.z0, HOUSE.z1 - HOUSE.z0, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(house, HOUSE.z0 + 4, P, 3), { tone: "faint" }) }));
  s.push(L(k.planOutline(k.insetPlan(house, 2.2), HOUSE.z1, P, 3), { tone: "faint" }));
  s.push(dots(k.corners(house, 3.6).map(([x, y]) => [x, y, HOUSE.z1]), { size: 0.4 }));
  // the cylinder's end cap on top, knurled
  s.push(S(cyl(cx, HOUSE.y + 9, 3.2, HOUSE.z1, 3, 22, 0.4), { tone: "hi" }));
  s.push(L(k.knurl(cx, HOUSE.y + 9, 3.2, HOUSE.z1 + 0.2, HOUSE.z1 + 2.6, 12, P, 0.2), { tone: "lo" }));
  s.push(dots([[cx, HOUSE.y + 9, HOUSE.z1 + 3]], { size: 0.5, tone: "hi" }));
  // glands where the two rods leave the front face
  s.push(dots([[cx - 4, face, 36], [cx + 4, face, 36]], { size: 0.8, tone: "mid" }));
  stands.push(`<g data-stand="${i}">${s.join("")}</g>`);
  const plate = box(cx - PLATE.w / 2, PLATE.y, PLATE.w, PLATE.d, 0.2);
  plates.push(`<path class="iso-line" data-tone="hi" data-free="" data-rods="${i}" stroke-width="1.3" d=""/>` +
    `<g data-plate="${i}">${S(slab(plate, PLATE.z0, PLATE.z1 - PLATE.z0, 1, 0.15), { tone: "hi" })}` +
    dots([[cx - 4, PLATE.y + PLATE.d, 36], [cx + 4, PLATE.y + PLATE.d, 36]], { size: 0.45 }) + `</g>`);
});

// ---------- belt: legs, a frame with a ruler on its front face, the belt with cleats, an end stop ----------
const belt = [];
const LEGS = [-70, -2, 66];
for (const y of [-9, 5]) for (const x of LEGS) {
  belt.push(S(slab(box(x - 3.5, y - 1.5, 7, 7, 1), 0, 1.6, 2, 0.2), { tone: "lo" }));
  belt.push(S(slab(box(x - 2, y, 4, 4, 0.4), 1.6, 20.4, 2, 0.2), { tone: "mid" }));
}
belt.push(S(slab(BELT, 22, 6, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(BELT, 25, P, 4), { tone: "faint" }) }));
// ruler ticks hang from the frame's upper front edge; a major tick every fifth
{
  let minor = "", major = "";
  for (let i = 0; i <= 36; i++) {
    const x = -76 + i * 4, big = i % 5 === 3;                 // majors land on -64, -44, -24, ... under each bin centre
    const d = seg([x, BELT.y + BELT.d, 28], [x, BELT.y + BELT.d, big ? 25.4 : 26.6]);
    if (big) major += d; else minor += d;
  }
  belt.push(L(minor, { tone: "lo" }), L(major, { tone: "hi" }));
}
const SURF = k.insetPlan(BELT, 1.2);
belt.push(S(slab(SURF, 28, 2, 4, 0.3), { tone: "lo" }));
{
  let cleats = "";
  for (let x = -72; x <= 68; x += 8) cleats += k.lineOnTop([x, SURF.y], [x, SURF.y + SURF.d], BELT_Z, P);
  belt.push(L(cleats, { tone: "faint" }));
}
const stop = [];
stop.push(S(slab(STOP, BELT_Z, 10, 2, 0.3), { tone: "hi" }));
stop.push(dots([[STOP.x + 1.5, STOP.y + 3, BELT_Z + 10], [STOP.x + 1.5, STOP.y + STOP.d - 3, BELT_Z + 10]], { size: 0.45 }));

// ---------- scanner gantry over the start of the belt: back post, then (after the ticket) head, bar and front post ----------
const gBack = [], gFront = [];
const POST_B = box(GANTRY_X, -16, 4, 4, 0.4), POST_F = box(GANTRY_X, 11, 4, 4, 0.4), BAR = box(GANTRY_X, -16, 4, 31, 0.4);
gBack.push(S(slab(box(GANTRY_X - 2, -18, 8, 8, 1), 0, 1.6, 2, 0.2), { tone: "lo" }));
gBack.push(S(slab(POST_B, 1.6, 48.4, 2, 0.2), { tone: "mid" }));
gFront.push(S(slab(box(GANTRY_X - 1.5, -4, 7, 8, 0.6), 45.5, 4.5, 2, 0.3), { tone: "hi" }));
gFront.push(dots([[GANTRY_X + 5.5, 0, 47.6]], { size: 0.6, tone: "hi" }));
gFront.push(S(slab(box(GANTRY_X - 2, 9, 8, 8, 1), 0, 1.6, 2, 0.2), { tone: "lo" }));
gFront.push(S(slab(POST_F, 1.6, 48.4, 2, 0.2), { tone: "mid" }));
gFront.push(S(slab(BAR, 50, 4, 2, 0.4), { tone: "mid" }));
gFront.push(L(k.lineOnTop([GANTRY_X + 2, -13], [GANTRY_X + 2, 12], 54, P), { tone: "faint", free: true }));
gFront.push(dots([[GANTRY_X + 2, -14, 54], [GANTRY_X + 2, 13, 54]], { size: 0.45 }));

// ---------- the ticket: built once at the start of the belt, moved by the live code ----------
const parcelPlan = box(START_X - PARCEL.w / 2, -PARCEL.d / 2, PARCEL.w, PARCEL.d, 0.6);
const parcelTop = BELT_Z + PARCEL.h;
const parcel =
  S(slab(parcelPlan, BELT_Z, PARCEL.h, 2, 0.3), { tone: "hi", lit: true }) +
  L(k.lineOnTop([START_X, -PARCEL.d / 2], [START_X, PARCEL.d / 2], parcelTop, P), { tone: "hi" }) +
  L(k.planOutline(box(START_X + 1.6, -4.2, 4.2, 5.4, 0.3), parcelTop, P, 2), { tone: "hi" }) +
  dots([[START_X + 3.7, -1.5, parcelTop]], { size: 0.45, tone: "hi" });
const slot = (i) => `<g data-parcel="${i}" opacity="0">${parcel}</g>`;

// ---------- bins: floor, back and left walls, then the ticket's slot, then right and front walls with a name plate ----------
const bins = [];
BIN_X.forEach((cx, i) => {
  const x0 = cx - BIN.w / 2, t = BIN.t, h = BIN.z1 - BIN.z0, yf = BIN.y + BIN.d;
  const plan = box(x0, BIN.y, BIN.w, BIN.d, 0.6);
  const b = [];
  b.push(halo(k.insetPlan(plan, -1.5), 0, 3));
  b.push(S(slab(k.insetPlan(plan, -1), 0, BIN.z0, 2, 0.3), { tone: "lo" }));
  b.push(S(slab(box(x0, BIN.y, BIN.w, t), BIN.z0, h, 1), { tone: "mid" }));                 // back wall
  b.push(S(slab(box(x0, BIN.y + t, t, BIN.d - 2 * t), BIN.z0, h, 1), { tone: "mid" }));     // left wall
  b.push(L(k.planOutline(box(x0 + t + 2, BIN.y + t + 2, BIN.w - 2 * t - 4, BIN.d - 2 * t - 4, 0.5), BIN.z0, P, 2), { tone: "faint" }));
  b.push(slot(i + 1));
  b.push(S(slab(box(x0 + BIN.w - t, BIN.y + t, t, BIN.d - 2 * t), BIN.z0, h, 1), { tone: "mid" }));   // right wall
  b.push(S(slab(box(x0, yf - t, BIN.w, t), BIN.z0, h, 1), { tone: "mid", inner: L(k.sideSeam(box(x0, yf - t, BIN.w, t), BIN.z1 - 2.4, P, 1), { tone: "faint" }) }));   // front wall with a rolled rim
  b.push(dots([[x0 + 1.6, yf - t / 2, BIN.z1], [x0 + BIN.w - 1.6, yf - t / 2, BIN.z1]], { size: 0.4 }));
  // name plate on the front wall: rule lines stand for the printed name, one more line per bin
  b.push(S(slab(box(cx - 7, yf, 14, 0.7, 0.2), 5.5, 7.5, 2), { tone: "lo", crease: "none" }));
  for (let n = 0; n <= i; n++) b.push(L(seg([cx - 5, yf + 0.7, 11.2 - n * 1.9], [cx + (n ? 2 : 5), yf + 0.7, 11.2 - n * 1.9]), { tone: n ? "lo" : "hi", free: true }));
  b.push(dots([[cx + 5.4, yf + 0.7, 6.8]], { size: 0.4 }));
  bins.push(`<g data-bin="${i}">${b.join("")}</g>`);
});

// ---------- assemble (back to front) ----------
const body = [
  `<g data-layer="base">${base.join("")}</g>`,
  `<g data-layer="stands">${stands.join("")}</g>`,
  `<g data-layer="gantry-back">${gBack.join("")}</g>`,
  `<g data-layer="belt">${belt.join("")}</g>`,
  `<g data-layer="plates">${plates.join("")}</g>`,
  `<g data-layer="stop">${stop.join("")}</g>`,
  slot(0),
  `<g data-layer="gantry-front">${gFront.join("")}</g>`,
  `<g data-layer="bins">${bins.join("")}</g>`,
].join("");

const svg = k.figureSvg({
  width: W, height: H, body,
  label: "An isometric bench-top parcel sorter. A belt on legs runs left to right under a scanner gantry and ends at a stop plate. Behind the belt stand three pushers, and in front of it three open bins. One ticket at a time rides the belt, a pusher shoves it off, and it drops into one of the three bins: pull request, blocked or failed.",
});
let plate = k.plateHtml({
  fig: "Fig 3",
  title: "The sorter",
  hint: "Click: send a ticket",
  readout: "",
  keys: [
    { mark: "lit", label: "A ticket: one run at a time" },
    { mark: "raised", label: "Three bins: pull request, blocked, failed" },
    { mark: "edge", label: "The end stop: nothing leaves without a name" },
  ],
  caption: "From this week's write-up on label-started runs: a run ends as a pull request, as one blocked for a person, or as a failure that removes its own claim. The counts here only tally this demo.",
  body: svg,
});
plate = plate
  .replace('<figure class="iso-figure">', '<figure class="iso-figure" data-fig="sorter">')
  .replace('<div class="iso-plate">', '<div class="iso-plate" tabindex="0" role="button" aria-label="The sorter. Press to send a ticket.">');

// ---------- constants for the live code ----------
const CONST = { P, ENDS, TOUR, BIN_X, START_X, LAND_Y, STROKE, BELT_Z, DROP: BELT_Z - BIN.z0, HALF_D: PARCEL.d / 2,
  ROD: { y0: HOUSE.y + HOUSE.d, y1: PLATE.y, z: 36, dx: 4 }, PLATE_FRONT: PLATE.y + PLATE.d };
const live = readFileSync(join(HERE, "live.js"), "utf8").replace("__CONST__", JSON.stringify(CONST));

// ---------- output fragments ----------
const FIG_CSS = `
.iso-figure[data-fig="sorter"] .iso-plate{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.iso-figure[data-fig="sorter"] .iso-plate:focus{outline:none}
.iso-figure[data-fig="sorter"] .iso-plate:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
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
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The sorter</title><style>${css}
*{box-sizing:border-box}html{color-scheme:dark}
body{margin:0;background:#0a0a0a;color:#8e8b84;font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.page{width:min(640px,100% - 32px);margin:48px auto 96px}
.figwrap .iso-figure{margin:0}
.figwrap.iso[data-theme]{${VARS}}
</style></head><body><main class="page"><div class="figwrap iso" data-theme="dark">${plate}</div></main><script>${js}</script></body></html>`;
writeFileSync(join(HERE, "figure-preview.html"), page);
console.log("built", { scale: P.scale.toFixed(3), bytes: plate.length, js: js.length });
