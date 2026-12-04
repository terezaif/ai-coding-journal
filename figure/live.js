// Live code for the ratchet figure. build.mjs inlines it after the kit runtime, inside one function scope,
// so kit functions (iso, coil, extrude, solidSvg, axisVector) are called directly.
const C = __CONST__;

// ---------- the model: pure, and the only source of truth ----------
const RUNGS = C.RUNGS; // ["note", "rule", "check"], weakest to strongest
const TOPRUNG = RUNGS.length - 1;
const first = () => ({ rung: 0, cameBack: 0 });
// the defect came back: the fix climbs one rung and never slides back
const comeBack = (s) => ({ rung: Math.min(s.rung + 1, TOPRUNG), cameBack: s.cameBack + 1 });
const describe = (s) => `rung ${s.rung + 1}/${RUNGS.length} · ${RUNGS[s.rung]} · came back ×${s.cameBack}`;

const fig = document.querySelector('.iso-figure[data-fig="ratchet"]');
if (fig) {
  const P = C.P;
  const svg = fig.querySelector("svg");
  const plate = fig.querySelector(".iso-plate");
  const readout = fig.querySelector("[data-readout]");
  const q = (s) => svg.querySelector(s);
  const carEls = [...svg.querySelectorAll('[data-move="car"]')];
  const pawl = q("[data-pawl]");
  const boltEls = [...pawl.children].filter((el) => !el.hasAttribute("data-coil"));
  const coilBack = q('[data-coil="back"]'), coilFront = q('[data-coil="front"]');
  const weightEl = q("[data-weight]"), buttonEl = q("[data-button]");
  const armEl = q("[data-crank-arm]"), knobEl = q("[data-crank-knob]");
  const needle = q("[data-needle]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const move = (el, v) => {
    const [x, y] = axisVector(P, v);
    if (Math.abs(x) + Math.abs(y) < 0.005) el.removeAttribute("transform");
    else el.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  };
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  // ---------- what is shown ----------
  let model = first();   // truth
  let shown = first();   // what the parts have reached so far (the readout reads this)
  let phase = "idle", t = 0, pending = 0, idle = 0;
  let h = 0;             // carriage height above rung 1, world units
  let out = 0;           // how far the pawl bolt is pushed back
  let angle = 0.95;      // crank angle
  let wz = 0, alpha = 1; // weight: offset below the release arm, opacity
  let press = 0;         // release button travel
  let landed = -1;       // seconds since the weight landed (-1: not landed)
  let step = null;       // the transition being played: { from, to, dist, h0 }
  let note = "";
  let quiet = 1.4;       // seconds of stillness before the tour takes the next step
  let touring = true;

  // the bolt's target: a tooth passing by pushes it back; above the tooth it is free to snap in
  function boltTarget() {
    const tooth = Math.floor((h + 0.05) / C.PITCH);
    const u = h + 0.05 - tooth * C.PITCH;
    if (u < 0.35) return 0;
    const reach = (tooth + 1) % 7 === 0 ? C.OUT[1] : C.OUT[0];
    return u < 1.5 ? (reach * (u - 0.35)) / 1.15 : reach;
  }

  function advance(dt) {
    t += dt;
    if (landed >= 0) landed += dt;
    if (phase === "idle") {
      idle += dt;
      press += (0 - press) * (1 - Math.exp(-dt / 0.08));
      if (pending > 0) {
        pending--;
        const from = model;
        model = comeBack(model);
        step = { from, to: model, dist: C.HANG_Z - (C.LAND + h), h0: h };
        phase = "drop"; t = 0; landed = -1;
      } else if (touring && idle > quiet) {
        if (model.rung === TOPRUNG && model.cameBack > TOPRUNG) { phase = "reset"; t = 0; step = { h0: h, a0: angle }; }
        else pending = 1;
      }
    } else if (phase === "drop") {
      const fall = 0.075 * Math.sqrt(step.dist);
      press += ((t < 0.3 ? 1.5 : 0) - press) * (1 - Math.exp(-dt / 0.05));
      const f = Math.max(0, (t - 0.14) / fall);
      wz = -step.dist * Math.min(1, f * f);
      if (f >= 1) { landed = 0; shown = { rung: step.from.rung, cameBack: step.to.cameBack }; phase = "hold"; t = 0; }
    } else if (phase === "hold") {
      press += (0 - press) * (1 - Math.exp(-dt / 0.08));
      if (t > 0.55) { phase = step.to.rung > step.from.rung ? "climb" : "rest"; t = 0; step.a0 = angle; }
    } else if (phase === "climb") {
      const e = ease(t / 1.7);
      h = (step.from.rung + e) * C.RUNG_H;
      angle = step.a0 + e * Math.PI * 2;
      wz = -step.dist + (h - step.h0);
      if (t >= 1.7) { h = step.to.rung * C.RUNG_H; shown = step.to; phase = "rest"; t = 0; }
    } else if (phase === "rest") {
      if (t > 0.7) { phase = "swap"; t = 0; }
    } else if (phase === "swap") {
      // the caught weight fades; the next one appears under the release arm
      if (t < 0.4) alpha = 1 - ease(t / 0.4);
      else { wz = 0; alpha = ease((t - 0.45) / 0.4); }
      if (t >= 0.85) { alpha = 1; phase = "idle"; idle = 0; quiet = Math.max(quiet, 0.9); if (touring) quiet = 0.9; }
    } else if (phase === "reset") {
      // by hand: pull the pawl out, wind the carriage down to the first rung, let the pawl back in
      const e = ease((t - 0.35) / 2.0);
      h = step.h0 * (1 - e);
      angle = step.a0 - e * Math.PI * 2 * (step.h0 / C.RUNG_H);
      note = "reset · pawl released";
      if (t >= 2.6) { h = 0; model = first(); shown = model; note = ""; phase = "idle"; idle = 0; quiet = 1.2; }
    }
    // pawl bolt
    const target = phase === "reset" ? (t < 2.35 ? C.OUT[1] + 0.4 : 0) : boltTarget();
    if (phase === "reset") out += (target - out) * (1 - Math.exp(-dt / 0.07));
    else out = target > out ? target : out + (target - out) * (1 - Math.exp(-dt / 0.03));
    if (out < 0.01 && target === 0) out = 0;
  }

  function draw() {
    // the carriage settles a hair onto the pawl when the weight lands
    const x = landed >= 0 ? landed / 0.07 : 0;
    const dip = landed >= 0 && landed < 1 ? -0.9 * x * Math.exp(1 - x) : 0;
    for (const el of carEls) move(el, [0, 0, h + dip]);
    for (const el of boltEls) move(el, [out, 0, 0]);
    const c = coil(C.BOLT.shoulder + out, C.STOP_X, [C.BOLT.cy, C.BOLT.cz], 2.1, 5, "x", P);
    coilBack.setAttribute("d", c.back);
    coilFront.setAttribute("d", c.front);
    move(weightEl, [0, 0, wz + (landed >= 0 ? dip : 0)]);
    weightEl.setAttribute("opacity", alpha.toFixed(2));
    move(buttonEl, [0, 0, -press]);
    // crank arm (rebuilt: it turns about z) and its knob (moved)
    const { x: cx, y: cy, len, z, h: ah } = C.CRANK;
    const ux = Math.cos(angle), uy = Math.sin(angle), w = 1.3;
    const a = [cx - ux * w, cy - uy * w], b = [cx + ux * (len + w), cy + uy * (len + w)];
    const ring = [[a[0] + uy * w, a[1] - ux * w], [b[0] + uy * w, b[1] - ux * w], [b[0] - uy * w, b[1] + ux * w], [a[0] - uy * w, a[1] + ux * w]];
    armEl.innerHTML = solidSvg(extrude(ring, z, ah, P), { tone: "mid" });
    move(knobEl, [len * (ux - 1), len * uy, 0]);
    // dial needle: follows the carriage
    const [dx, dy, dz, r] = C.DIAL;
    const na = C.SWEEP[0] + C.SWEEP[1] * (h / (C.RUNG_H * TOPRUNG));
    const tip = iso([dx + Math.sin(na) * r, dy - Math.cos(na) * r, dz], P);
    const tail = iso([dx - Math.sin(na) * 2.2, dy + Math.cos(na) * 2.2, dz], P);
    needle.setAttribute("d", `M${tail[0].toFixed(1)} ${tail[1].toFixed(1)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`);
    say(note || describe(shown));
  }

  let said = "";
  function say(text) {
    if (text === said) return;
    said = text;
    if (readout) readout.textContent = text;
    if (!note) plate.setAttribute("aria-label", `The ratchet: ${text.replace(/ · /g, ", ").replace("×", "")} time${shown.cameBack === 1 ? "" : "s"}. Press to make the defect come back.`);
  }

  // ---------- loop: one per figure, stops offscreen and under reduced motion ----------
  let frame = 0, last = 0, visible = false;
  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    advance(dt);
    draw();
    frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };

  // reduced motion: no tour and no travel; each press jumps to the state the model gives
  function settle() {
    shown = model;
    h = model.rung * C.RUNG_H;
    out = 0; press = 0; alpha = 1; landed = -1; phase = "idle"; pending = 0; note = "";
    wz = model.cameBack ? -(C.HANG_Z - (C.LAND + h)) : 0;
    draw();
  }

  // ---------- interaction: "the defect came back" ----------
  let resume = 0;
  function act() {
    if (still.matches) { model = comeBack(model); settle(); return; }
    touring = false;
    if (pending < 3) pending++;
    clearTimeout(resume);
    resume = setTimeout(() => { touring = true; idle = 0; quiet = 0.6; }, 3600);
    run();
  }
  plate.addEventListener("click", act);
  plate.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) act(); }
  });

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  }, { rootMargin: "120px 0px" }).observe(svg);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
  still.addEventListener("change", () => (still.matches ? settle() : run()));
  draw();
}
