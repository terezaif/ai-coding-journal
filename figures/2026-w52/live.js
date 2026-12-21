// Live code for the balance figure. build.mjs inlines it after the kit runtime, inside one function scope,
// so kit functions (iso, axisVector) are called directly.
const C = __CONST__;

// ---------- the model: pure, and the only source of truth ----------
const R = C.RESULTS;               // { with: [1,1,0,1], without: [1,1,1,1] }, 1 = solved
const N = R.with.length;
const sum = (a, n) => a.slice(0, n).reduce((s, v) => s + v, 0);
const score = (n) => ({ n, w: sum(R.with, n), wo: sum(R.without, n) });
const lift = (s) => s.w - s.wo;    // solved with the process minus solved without it
const describe = (s) => s.n === 0 ? `ticket 0/${N} · pans empty`
  : `ticket ${s.n}/${N} · with ${s.w} · without ${s.wo} · lift ${lift(s) > 0 ? "+" : ""}${lift(s)}`;

const fig = document.querySelector('.iso-figure[data-fig="balance"]');
if (fig) {
  const P = C.P;
  const svg = fig.querySelector("svg");
  const plate = fig.querySelector(".iso-plate");
  const readout = fig.querySelector("[data-readout]");
  const q = (s) => svg.querySelector(s);
  const moveL = [...svg.querySelectorAll('[data-move="L"]')], moveR = [...svg.querySelectorAll('[data-move="R"]')];
  const wt = { L: [], R: [] };
  for (let i = 0; i < N; i++) { wt.L.push(q(`[data-wt="L${i}"]`)); wt.R.push(q(`[data-wt="R${i}"]`)); }
  const beamEl = q("[data-beam]"), needle = q("[data-needle]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const ex = axisVector(P, [1, 0, 0]), ey = axisVector(P, [0, 1, 0]), ez = axisVector(P, [0, 0, 1]);
  const det = ex[0] * ey[1] - ey[0] * ex[1];
  const piv = iso([0, 0, C.PIVZ], P);
  const move = (el, dz) => {
    if (Math.abs(dz) < 0.004) el.removeAttribute("transform");
    else el.setAttribute("transform", `translate(${(ez[0] * dz).toFixed(2)} ${(ez[1] * dz).toFixed(2)})`);
  };
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  // ---------- what is shown ----------
  let n = 0;                 // tickets weighed so far (truth)
  let tau = 0, vel = 0;      // beam slope: positive when the right pan is lower
  // each weight: 0 = on the rack (hidden), 1 = resting on its pan
  const on = { L: Array(N).fill(0), R: Array(N).fill(0) };
  let pending = 0, idle = 0, quiet = 1.6, touring = true, clearing = false;

  const want = (side, i) => (i < n && (side === "L" ? R.with[i] : R.without[i]) ? 1 : 0);

  function advance(dt) {
    idle += dt;
    let moving = false;
    for (const side of ["L", "R"]) for (let i = 0; i < N; i++) {
      const target = want(side, i), v = on[side][i];
      if (v !== target) {
        const nv = target ? Math.min(1, v + dt / 0.42) : Math.max(0, v - dt / 0.35);
        on[side][i] = nv; moving = true;
      }
    }
    if (clearing && !moving) clearing = false;
    // the beam follows the weights that have landed
    const landed = (side) => on[side].reduce((s, v) => s + (v >= 1 ? 1 : 0), 0);
    const target = C.TILT * (landed("R") - landed("L"));
    vel += (46 * (target - tau) - 5.2 * vel) * dt;
    tau += vel * dt;
    if (!moving && pending > 0 && !clearing) {
      pending--;
      if (n >= N) { n = 0; clearing = true; } else n++;
      idle = 0;
    } else if (!moving && touring && idle > quiet) {
      pending = 1; quiet = n >= N - 1 ? 2.6 : 1.3;
    }
  }

  function draw() {
    const dzL = C.ARM * tau, dzR = -C.ARM * tau;
    for (const el of moveL) move(el, dzL);
    for (const el of moveR) move(el, dzR);
    for (const side of ["L", "R"]) for (let i = 0; i < N; i++) {
      const v = on[side][i], el = wt[side][i];
      const fall = want(side, i) ? (1 - v) * (1 - v) * C.DROP : 0;   // falls in, fades out in place
      move(el, (side === "L" ? dzL : dzR) + fall);
      el.setAttribute("opacity", ease(want(side, i) ? v * 2.5 : v).toFixed(2));
    }
    // the beam: a shear about the knife edge, z' = z - tau * x
    const tx = [ex[0] - tau * ez[0], ex[1] - tau * ez[1]];
    const a = (tx[0] * ey[1] - ey[0] * ex[1]) / det, c = (ey[0] * ex[0] - tx[0] * ey[0]) / det;
    const b = (tx[1] * ey[1] - ey[1] * ex[1]) / det, d = (ey[1] * ex[0] - tx[1] * ey[0]) / det;
    const e = piv[0] - (a * piv[0] + c * piv[1]), f = piv[1] - (b * piv[0] + d * piv[1]);
    if (Math.abs(tau) < 0.0004) beamEl.removeAttribute("transform");
    else beamEl.setAttribute("transform", `matrix(${a.toFixed(5)} ${b.toFixed(5)} ${c.toFixed(5)} ${d.toFixed(5)} ${e.toFixed(3)} ${f.toFixed(3)})`);
    // the pointer hangs from the beam and swings toward the lighter pan
    const th = Math.atan(tau), len = C.NEEDLE.len;
    const top = iso([0, C.NEEDLE.y, C.PIVZ], P);
    const tip = iso([-Math.sin(th) * len, C.NEEDLE.y, C.PIVZ - Math.cos(th) * len], P);
    needle.setAttribute("d", `M${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${top[0].toFixed(1)} ${top[1].toFixed(1)}`);
    say(describe(score(n)));
  }

  let said = "";
  function say(text) {
    if (text === said) return;
    said = text;
    if (readout) readout.textContent = text;
    plate.setAttribute("aria-label", `The balance: ${text.replace(/ · /g, ", ")}. Press to weigh the next ticket.`);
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
    for (const side of ["L", "R"]) for (let i = 0; i < N; i++) on[side][i] = want(side, i);
    const s = score(n);
    tau = C.TILT * (s.wo - s.w); vel = 0; pending = 0; clearing = false;
    draw();
  }

  // ---------- interaction: "weigh the next ticket" ----------
  let resume = 0;
  function act() {
    if (still.matches) { n = n >= N ? 0 : n + 1; settle(); return; }
    touring = false;
    if (pending < 2) pending++;
    clearTimeout(resume);
    resume = setTimeout(() => { touring = true; idle = 0; quiet = 1.2; }, 3600);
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
