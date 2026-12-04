// Builds the ratchet figure (the memory loop: note -> rule -> check) with the anatomy kit.
// Run: node build.mjs   (writes out/figure.html, out/figure.css, out/figure.js and figure-preview.html)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const SKILL = join(homedir(), ".claude/skills/anatomy");
const k = await import(join(SKILL, "kit/iso-kit.mjs"));
const { kitScript } = await import(join(SKILL, "scripts/inline-kit.mjs"));
const HERE = dirname(fileURLToPath(import.meta.url));

// ---------- truth: three rungs, weakest to strongest ----------
const RUNGS = ["note", "rule", "check"];

// ---------- world plan (units ~ px; x to the right, y toward the viewer's left, z up) ----------
const BASE = { x: -54, y: -42, w: 112, d: 86, r: 8 };
const PED = { x: -14, y: -34, w: 28, d: 20, r: 2 };          // column pedestal
const COL = { x: -10, y: -30, w: 20, d: 12, r: 1 };          // the rack column
const COL_Z = [6, 160];
const PITCH = 5, RUNG_H = 35;                                // 7 teeth per rung
const CZ1 = 40, CAR_H = 8;                                   // carriage bottom at rung 1, its thickness
const TOOTH = { y: -28, d: 8, h: 1.8, w: 3, stopW: 4.5 };    // teeth on the column's +x face
const TOOTH_TOP0 = CZ1 + CAR_H;                              // the rung-1 stop tooth: the pawl rests on its top
const POST = { x: -38, y: -20, w: 8, d: 2, r: 0.3 };         // ruler post
const GEAR = { x: 12, y: -10, w: 38, d: 24, r: 2.5 };        // crank gearbox
const GEAR_TOP = 14;
const ROD = [24, 2, 2];                                      // lift rod x, y, r
const CRANK = { x: 40, y: 2, len: 6, z: GEAR_TOP + 3.5, h: 1.6 };
const DIAL = [-33, 24], DIAL_R = 10, DIAL_Z = 14;
const SWEEP = [-Math.PI / 3, (2 * Math.PI) / 3];
const LABEL = { x: 8, y: 26, w: 36, d: 12, r: 1.5 };
const ARM = { x: -6, y: -30, w: 12, d: 36, r: 1.5 };         // release arm on top of the column
const DROP = [0, -4];                                        // where the weight hangs and lands
const HANG_Z = 145;                                          // weight body bottom while it hangs

const W = 560, H = 480;
const fitPts = [...k.boxCorners(BASE, -17, 0), ...k.boxCorners(ARM, 160, 171), ...k.boxCorners(POST, 0, 158)];
const P = k.fitProjection(fitPts, W, H, { pad: 26, azimuth: 40 });

// ---------- helpers ----------
const S = (paths, o) => k.solidSvg(paths, o);
const L = (d, o) => k.lineSvg(d, o);
const dots = (pts, o) => k.dotsSvg(k.pointsAt(pts, P), o);
const slab = (plan, z, h, steps = 4, bevel = 0) => k.slabOf(plan, z, h, P, steps, bevel);
const cyl = (x, y, r, z, h, steps = 28, bevel = 0) => k.cylinder(x, y, r, z, h, P, steps, bevel);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const screws = (plan, inset, z, ringR = 1.6) =>
  k.corners(plan, inset).map(([x, y]) => L(k.ring(x, y, ringR, z, P, 14), { tone: "lo" })).join("") +
  dots(k.corners(plan, inset).map(([x, y]) => [x, y, z]), { size: 0.5 });
const halo = (plan, z, h) => `<path class="iso-halo" d="${k.haloOf(plan, z, h, P)}"/>`;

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
// label plate with rule lines standing for printed text
base.push(S(slab(LABEL, 0, 0.8, 4), { tone: "lo", crease: "none" }));
base.push(L(k.planOutline(k.insetPlan(LABEL, 1.6), 0.8, P), { tone: "faint" }));
[[22, 30], [16, 33], [9, 36]].forEach(([len, yy], i) =>
  base.push(L(k.lineOnTop([LABEL.x + 5, yy], [LABEL.x + 5 + len, yy], 0.8, P), { tone: i ? "lo" : "mid", free: true })));
base.push(dots([[LABEL.x + 2.6, LABEL.y + 2.6, 0.8], [LABEL.x + LABEL.w - 2.6, LABEL.y + LABEL.d - 2.6, 0.8]], { size: 0.45 }));
// signal wire on the base: dial -> column pedestal
base.push(k.wireSvg(k.iso([DIAL[0], DIAL[1] - 14, 0], P), k.iso([-8, PED.y + PED.d, 0], P), { via: [k.iso([DIAL[0], -4, 0], P), k.iso([-8, -4, 0], P)], tone: "lo", size: 1 }));

// ---------- ruler post: ticks hang from its left edge, a flag at each rung ----------
const post = [];
const POST_FOOT = { x: POST.x - 2, y: POST.y - 3, w: POST.w + 4, d: POST.d + 6, r: 1.2 };
post.push(S(slab(POST_FOOT, 0, 2.4, 3, 0.4), { tone: "lo" }));
post.push(dots([[POST_FOOT.x + 1.8, POST_FOOT.y + POST_FOOT.d - 1.6, 2.4], [POST_FOOT.x + POST_FOOT.w - 1.8, POST_FOOT.y + POST_FOOT.d - 1.6, 2.4]], { size: 0.45 }));
const POST_TOP = 156;
post.push(S(slab(POST, 2.4, POST_TOP - 2.4, 2, 0.3), { tone: "mid" }));
{
  const yf = POST.y + POST.d, x0 = POST.x + 0.25;
  let minor = "", major = "";
  for (let z = TOOTH_TOP0 - 6 * PITCH, i = -6; z <= POST_TOP - 4; z += PITCH, i++) {
    const big = ((i % 7) + 7) % 7 === 0;
    const d = k.segment([x0, yf, z], [x0 + (big ? 4.2 : 2.4), yf, z], P);
    if (big) major += d; else minor += d;
  }
  post.push(L(minor, { tone: "lo" }), L(major, { tone: "hi" }));
}
RUNGS.forEach((_, i) => {
  const z = TOOTH_TOP0 + i * RUNG_H;
  post.push(S(slab({ x: POST.x + POST.w, y: POST.y, w: 2.8, d: POST.d, r: 0.3 }, z - 1.6, 1.6, 2), { tone: "hi", crease: "none" }));
});
post.push(S(slab({ x: POST.x - 0.8, y: POST.y - 0.8, w: POST.w + 1.6, d: POST.d + 1.6, r: 0.5 }, POST_TOP, 1.6, 2, 0.3), { tone: "mid" }));
post.push(dots([[POST.x + 2, POST.y + 1, POST_TOP + 1.6], [POST.x + POST.w - 2, POST.y + 1, POST_TOP + 1.6]], { size: 0.4 }));

// ---------- column with its rack ----------
const column = [];
column.push(S(slab(PED, 0, 6, 4, 0.6), { tone: "lo", inner: L(k.sideSeam(PED, 3, P, 4), { tone: "faint" }) }));
column.push(dots(k.corners(PED, 2.6).map(([x, y]) => [x, y, 6]), { size: 0.5 }));
column.push(S(slab(COL, COL_Z[0], COL_Z[1] - COL_Z[0], 3, 0.5), { tone: "mid", inner: L(k.sideSeam(COL, 14, P, 3) + k.sideSeam(COL, 152, P, 3), { tone: "faint" }) }));
// guide way on the column face that the carriage slides on
const WAY = { x: -3, y: COL.y + COL.d, w: 6, d: 1.2, r: 0.3 };
column.push(S(slab(WAY, 10, 146, 2, 0.3), { tone: "mid" }));
column.push(dots([28, 63, 98, 133].map((z) => [0, WAY.y + WAY.d, z]), { size: 0.45 }));
const STOP_K = [0, 7, 14];
for (let i = -5; i <= 20; i++) {
  const top = TOOTH_TOP0 + i * PITCH, stop = STOP_K.includes(i);
  column.push(S(slab({ x: COL.x + COL.w, y: TOOTH.y, w: stop ? TOOTH.stopW : TOOTH.w, d: TOOTH.d, r: 0.3 }, top - TOOTH.h, TOOTH.h, 2), { tone: stop ? "hi" : "mid", crease: stop ? "lo" : "faint" }));
}

// ---------- gearbox with the crank (the lever that lifts the carriage) ----------
const gear = [];
const GEAR_FOOT = k.insetPlan(GEAR, -2);
gear.push(halo(GEAR_FOOT, 0, 3));
gear.push(S(slab(GEAR_FOOT, 0, 2, 4, 0.4), { tone: "lo" }));
gear.push(dots(k.corners(GEAR_FOOT, 2.2).map(([x, y]) => [x, y, 2]), { size: 0.45 }));
gear.push(S(slab(GEAR, 2, GEAR_TOP - 2, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(GEAR, 9.5, P, 4), { tone: "faint" }) }));
gear.push(L(k.planOutline(k.insetPlan(GEAR, 2.2), GEAR_TOP, P, 4), { tone: "faint" }));
gear.push(dots(k.corners(GEAR, 3.6).map(([x, y]) => [x, y, GEAR_TOP]), { size: 0.4 }));
for (const yy of [-6, -3.2]) gear.push(L(k.planOutline({ x: 18, y: yy, w: 9, d: 1.4, r: 0.7 }, GEAR_TOP, P, 3), { tone: "lo" }));
// gland bushing for the lift rod
gear.push(S(cyl(ROD[0], ROD[1], 3.6, GEAR_TOP, 2, 24, 0.3), { tone: "mid" }));
const GLAND_Z = GEAR_TOP + 2;
// lift rod: one long rod that moves with the carriage, clipped at the gland by a clip that stays put
const [gx, gy] = k.iso([ROD[0], ROD[1], GLAND_Z], P);
const rodClip = `<clipPath id="ratchet-rod"><path d="M${(gx - 40).toFixed(1)} ${(gy - 600).toFixed(1)}H${(gx + 40).toFixed(1)}V${gy.toFixed(1)}H${(gx - 40).toFixed(1)}Z"/><path d="${k.ring(ROD[0], ROD[1], ROD[2], GLAND_Z, P, 28)}"/></clipPath>`;
const rodLen = CZ1 - GLAND_Z + 2 * RUNG_H + 6;
const rod = `${rodClip}<g clip-path="url(#ratchet-rod)"><g data-move="car">${S(cyl(ROD[0], ROD[1], ROD[2], CZ1 - rodLen, rodLen, 20), { tone: "hi", crease: "none" })}</g></g>`;
// crank: hub, then the arm and knob that the live code turns
const crank = [];
crank.push(S(cyl(CRANK.x, CRANK.y, 4.4, GEAR_TOP, 3.5, 28, 0.4), { tone: "mid", inner: L(k.sideArc(CRANK.x, CRANK.y, 4.4, GEAR_TOP + 1.6, P, 20), { tone: "faint" }) }));
crank.push(`<g data-crank-arm></g>`);
const knob = [
  S(cyl(CRANK.x + CRANK.len, CRANK.y, 2.3, CRANK.z + CRANK.h, 7.5, 20, 0.3), { tone: "hi" }),
  L(k.knurl(CRANK.x + CRANK.len, CRANK.y, 2.3, CRANK.z + CRANK.h, CRANK.z + CRANK.h + 7.5, 12, P), { tone: "lo" }),
  dots([[CRANK.x + CRANK.len, CRANK.y, CRANK.z + CRANK.h + 7.5]], { size: 0.5, tone: "hi" }),
].join("");
crank.push(`<g data-crank-knob>${knob}</g>`);

// ---------- dial gauge: the needle points at the current rung ----------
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
  const t = k.radialTicks(DX, DY, DIAL_R, 14, 7, DIAL_Z, [1.4, 3], P, SWEEP[0], SWEEP[1]);
  p.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "hi" }));
  p.push(`<path class="iso-line" data-tone="hi" data-free="" data-needle stroke-width="1.1" d=""/>`);
  p.push(dots([[DX, DY, DIAL_Z]], { size: 1.1, tone: "hi" }));
  return p.join("");
}

// ---------- carriage (the fix): built at rung 1, moved up by the live code ----------
// back part: the left ear and its gib hug the column's far side, so they are painted before the column
const EAR_L = { x: -18, y: -26, w: 7.4, d: 8, r: 0.8 };
const carBack = [
  S(slab(EAR_L, CZ1, CAR_H, 2, 0.4), { tone: "hi", lit: true }),
  S(slab({ x: -14, y: -25.4, w: 3.2, d: 6.8, r: 0.5 }, CZ1 + CAR_H, 2.6, 2, 0.3), { tone: "hi" }),
  dots([[-12.4, -23.6, CZ1 + CAR_H + 2.6], [-12.4, -20.4, CZ1 + CAR_H + 2.6]], { size: 0.4 }),
].join("");
// front part: an L-shaped plate (platform plus the right ear that carries the pawl)
const TOP = CZ1 + CAR_H;
const CAR_RING = [[-18, 10], [32, 10], [32, -30], [15, -30], [15, -18], [-18, -18]];
const car = [];
car.push(S(k.extrude(CAR_RING, CZ1, CAR_H, P, { convex: false, bevel: 0.8 }), { tone: "hi", lit: true, crease: "lo", inner: L(k.ringSeam(CAR_RING, CZ1 + 2.4, P), { tone: "lo" }) }));
// landing pad where the weight sits, rivets along the front edge
car.push(L(k.ring(DROP[0], DROP[1], 9.6, TOP, P, 40), { tone: "lo" }));
car.push(S(cyl(DROP[0], DROP[1], 8.2, TOP, 1, 40, 0.4), { tone: "hi", lit: true }));
car.push(dots([0, 1, 2, 3, 4, 5].map((i) => [DROP[0] + 7 * Math.cos(i * Math.PI / 3 + 0.3), DROP[1] + 7 * Math.sin(i * Math.PI / 3 + 0.3), TOP + 1]), { size: 0.35 }));
car.push(dots([-14, -8, -2, 4, 10, 16, 22, 28].map((x) => [x, 8.2, TOP]), { size: 0.4 }));
car.push(dots([[29.6, 7.6, TOP], [29.6, -15, TOP], [-15.6, -15.6, TOP]], { size: 0.5, tone: "hi" }));
// pointer finger that reads the ruler post
const FINGER = { x: -32, y: -17.5, w: 24, d: 3, r: 0.6 };
car.push(S(slab(FINGER, TOP, 1.4, 2, 0.3), { tone: "hi" }));
car.push(dots([[-15, -16, TOP + 1.4], [-10.5, -16, TOP + 1.4]], { size: 0.4 }));
// the pawl: a spring-loaded bolt on the right ear. Its tip sits in a tooth gap; a tooth pushes it back
// against the coil spring as the carriage climbs, and it snaps in again above every tooth.
const BOLT = { tip: 11.4, shoulder: 19, y: -26.5, d: 5, h: 2.8, cy: -24, cz: TOP + 1.9 };
const STOPB = { x: 26.5, y: -27.5, w: 5, d: 7, r: 0.8 };
car.push(S(slab({ x: 15.5, y: -28.7, w: 5, d: 1.6, r: 0.4 }, TOP, 1.7, 2), { tone: "mid" }));            // far guide cheek
car.push(`<g data-pawl>${S(slab({ x: BOLT.tip, y: BOLT.y, w: BOLT.shoulder - BOLT.tip, d: BOLT.d, r: 0.5 }, TOP, BOLT.h, 2, 0.3), { tone: "hi", crease: "lo" })}` +
  `<path class="iso-line" data-tone="lo" data-coil="back" d=""/>` +
  S(slab({ x: BOLT.shoulder, y: BOLT.cy - 0.8, w: STOPB.x - BOLT.shoulder + 0.4, d: 1.6, r: 0.6 }, BOLT.cz - 0.8, 1.6, 2), { tone: "mid", crease: "none" }) +
  `<path class="iso-line" data-tone="hi" data-coil="front" d=""/></g>`);
car.push(S(slab({ x: 15.5, y: -21.3, w: 5, d: 1.6, r: 0.4 }, TOP, 1.7, 2), { tone: "mid" }));            // near guide cheek
car.push(S(slab(STOPB, TOP, 5.6, 2, 0.4), { tone: "mid" }));
car.push(dots([[STOPB.x + 1.3, STOPB.y + 1.3, TOP + 5.6], [STOPB.x + STOPB.w - 1.3, STOPB.y + STOPB.d - 1.3, TOP + 5.6]], { size: 0.4 }));

// ---------- the weight (the defect) and the release arm ----------
const weight = [
  S(cyl(DROP[0], DROP[1], 6.5, HANG_Z, 7, 32, 0.5), { tone: "hi", inner: L(k.sideArc(DROP[0], DROP[1], 6.5, HANG_Z + 1.6, P, 24), { tone: "faint" }) }),
  L(k.knurl(DROP[0], DROP[1], 6.5, HANG_Z + 1.6, HANG_Z + 7, 22, P, 0.35), { tone: "lo" }),
  S(cyl(DROP[0], DROP[1], 1.8, HANG_Z + 7, 3, 14), { tone: "hi", crease: "none" }),
].join("");
const arm = [];
const claw = S(cyl(DROP[0], DROP[1], 3.2, HANG_Z + 10, 5, 20), { tone: "mid", inner: L(k.sideArc(DROP[0], DROP[1], 3.2, HANG_Z + 12, P, 14), { tone: "faint" }) });
arm.push(S(slab(ARM, 160, 5, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(ARM, 162.5, P, 3), { tone: "faint" }) }));
arm.push(dots([[-3.4, -27, 165], [3.4, -27, 165], [-3.4, -21, 165], [3.4, -21, 165]], { size: 0.5 }));
arm.push(L(k.ring(DROP[0], DROP[1], 3.4, 165, P, 20), { tone: "lo" }));
const button = [
  S(cyl(DROP[0], DROP[1], 2.4, 165, 4.5, 18, 0.3), { tone: "hi" }),
  L(k.knurl(DROP[0], DROP[1], 2.4, 165, 169.5, 10, P), { tone: "lo" }),
].join("");

// ---------- assemble (back to front) ----------
const body = [
  `<g data-layer="base">${base.join("")}</g>`,
  `<g data-layer="post">${post.join("")}</g>`,
  `<g data-move="car">${carBack}</g>`,
  `<g data-layer="column">${column.join("")}</g>`,
  `<g data-layer="gear">${gear.join("")}</g>`,
  rod,
  `<g data-layer="crank">${crank.join("")}</g>`,
  `<g data-layer="dial">${dialStation()}</g>`,
  `<g data-move="car" data-carriage>${car.join("")}</g>`,
  `<g data-weight>${weight}</g>`,
  `<g data-layer="claw">${claw}</g>`,
  `<g data-layer="arm">${arm.join("")}<g data-button>${button}</g></g>`,
].join("");

const svg = k.figureSvg({
  width: W, height: H, body,
  label: "An isometric bench-top ratchet stand. A carriage rides a vertical toothed rack with three stops: note, rule and check. A small weight drops onto the carriage from a release arm, a spring-loaded pawl holds it, and a crank lifts the carriage one stop. It never slides back. A ruler post and a dial show the current stop.",
});
let plate = k.plateHtml({
  fig: "Fig 1",
  title: "The ratchet",
  hint: "Click: the defect comes back",
  readout: "",
  keys: [
    { mark: "lit", label: "The fix (carriage)" },
    { mark: "raised", label: "The defect (weight)" },
    { mark: "edge", label: "Rungs: note, rule, check" },
  ],
  caption: "Each time the same defect comes back, the fix climbs one rung. The pawl is why it cannot slide back: a test beats a rule, and a rule beats a note.",
  body: svg,
});
plate = plate
  .replace('<figure class="iso-figure">', '<figure class="iso-figure" data-fig="ratchet">')
  .replace('<div class="iso-plate">', '<div class="iso-plate" tabindex="0" role="button" aria-label="The ratchet. Press to make the defect come back.">');

// ---------- constants for the live code ----------
const CONST = {
  P, RUNGS, CZ1, RUNG_H, PITCH, TOP, LAND: TOP + 1,
  HANG_Z, DROP,
  BOLT, STOP_X: STOPB.x, OUT: [TOOTH.w + 10 - BOLT.tip + 0.4, TOOTH.stopW + 10 - BOLT.tip + 0.4],
  CRANK, DIAL: [DIAL[0], DIAL[1], DIAL_Z, DIAL_R - 1.6], SWEEP,
};
const live = readFileSync(join(HERE, "live.js"), "utf8").replace("__CONST__", JSON.stringify(CONST));

// ---------- output fragments ----------
const FIG_CSS = `
.iso-figure[data-fig="ratchet"] .iso-plate{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.iso-figure[data-fig="ratchet"] .iso-plate:focus{outline:none}
.iso-figure[data-fig="ratchet"] .iso-plate:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
`;
const css = k.ISO_CSS + FIG_CSS;
// escaped so the fragment can sit inside an inline script element
const js = `(() => {\n${kitScript()}\n${live}\n})();\n`.replace(/<\/(script)/gi, "<\\/$1");
mkdirSync(join(HERE, "out"), { recursive: true });
writeFileSync(join(HERE, "out", "figure.html"), plate);
writeFileSync(join(HERE, "out", "figure.css"), css);
writeFileSync(join(HERE, "out", "figure.js"), js);

// ---------- standalone preview (the day-2 wrapper and variables on a black page) ----------
const LIGHT = process.argv.includes("--light");
const VARS = `--anatomy-page:#0a0a0a;--anatomy-card:#131312;--anatomy-lit:#e5261c;--anatomy-strong:#f2f0ea;--anatomy-text:#8e8b84;--anatomy-muted:#8e8b84;--anatomy-hi:#efece4;--anatomy-mid:#96928a;--anatomy-lo:#5f5c55;--anatomy-faint:#3b3936;--anatomy-dot:#efece4;--anatomy-shade-0:#111110;--anatomy-shade-1:#181817;--anatomy-shade-2:#1f1e1d;--anatomy-shade-3:#262524;--anatomy-top:#2c2b29;--anatomy-face:#292726;--anatomy-lit-top:#5a1712;--anatomy-lit-shade:#36100d`;
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The ratchet</title><style>${css}
*{box-sizing:border-box}html{color-scheme:${LIGHT ? "light" : "dark"}}
body{margin:0;background:${LIGHT ? "#f2f2ef" : "#0a0a0a"};color:#8e8b84;font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.page{width:min(640px,100% - 32px);margin:48px auto 96px}
.figwrap .iso-figure{margin:0}
${LIGHT ? "" : `.figwrap.iso[data-theme]{${VARS}}`}
</style></head><body><main class="page"><div class="figwrap iso" data-theme="${LIGHT ? "light" : "dark"}">${plate}</div></main><script>${js.replace(/<\/(script)/gi, "<\\/$1")}</script></body></html>`;
writeFileSync(join(HERE, LIGHT ? "figure-preview-light.html" : "figure-preview.html"), page);
console.log("built", { scale: P.scale.toFixed(3), bytes: plate.length, js: js.length });
