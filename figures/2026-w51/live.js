// Live code for the sorter figure. build.mjs inlines it after the kit runtime, inside one function scope,
// so kit functions (iso, axisVector) are called directly.
const C = __CONST__;

// ---------- the model: pure, and the only source of truth ----------
// One ticket at a time. A run is sent, rides the belt, and ends in exactly one of C.ENDS.
const first = () => ({ sent: 0, tally: C.ENDS.map(() => 0), run: null });
const send = (m) => (m.run ? m : { ...m, sent: m.sent + 1, run: { end: C.TOUR[m.sent % C.TOUR.length] } });
const finish = (m) => (m.run ? { ...m, tally: m.tally.map((n, i) => n + (i === m.run.end ? 1 : 0)), run: null } : m);
const lastEnd = (m) => C.TOUR[(m.sent - 1) % C.TOUR.length];
// landed: the run has reached its bin but the ticket is still lying there, so it already counts
const describe = (m, where, landed = false) => {
  const counts = "bins " + C.ENDS.map((_, i) => m.tally[i] + (landed && m.run && m.run.end === i ? 1 : 0)).join(" / ");
  return m.sent ? `run ${m.sent}: ${where} · ${counts}` : `waiting · ${counts}`;
};

const fig = document.querySelector('.iso-figure[data-fig="sorter"]');
if (fig) {
  const P = C.P;
  const svg = fig.querySelector("svg");
  const plate = fig.querySelector(".iso-plate");
  const readout = fig.querySelector("[data-readout]");
  const parcels = [0, 1, 2, 3].map((i) => svg.querySelector(`[data-parcel="${i}"]`));
  const plates = [0, 1, 2].map((i) => svg.querySelector(`[data-plate="${i}"]`));
  const rods = [0, 1, 2].map((i) => svg.querySelector(`[data-rods="${i}"]`));
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const SPEED = 46, PUSH = 0.42, FALL = 0.42, REST = 0.9, FADE = 0.35, GAP = 1.3;

  let model = first();
  // the ticket's pose: where it is along the belt (x), how far it was pushed (y), how far it fell (z), and how visible
  let pose = { phase: "idle", x: C.START_X, y: 0, z: 0, show: 0, t: 0, where: "" };
  const reach = [0, 0, 0];   // each pusher's extension
  let idle = 0, note = 0;

  function start() {
    if (model.run) { note = 1.2; return; }
    model = send(model);
    pose = { phase: "belt", x: C.START_X, y: 0, z: 0, show: 0, t: 0, where: "on the belt" };
  }

  function advance(dt) {
    note = Math.max(0, note - dt);
    const run = model.run;
    const target = [0, 0, 0];
    if (run) {
      const goal = C.BIN_X[run.end];
      pose.t += dt;
      if (pose.phase === "belt") {
        pose.show = Math.min(1, pose.show + dt / 0.25);
        pose.x = Math.min(goal, pose.x + SPEED * dt);
        if (pose.x >= goal) { pose.phase = "push"; pose.t = 0; }
      } else if (pose.phase === "push") {
        target[run.end] = 1;
        // the plate's front face pushes the ticket's back face once it reaches it
        const front = C.PLATE_FRONT + reach[run.end] * C.STROKE;
        pose.y = Math.max(0, front + C.HALF_D);
        if (pose.t >= PUSH && reach[run.end] > 0.985) { pose.phase = "fall"; pose.t = 0; pose.y0 = pose.y; }
      } else if (pose.phase === "fall") {
        const t = Math.min(1, pose.t / FALL);
        pose.y = pose.y0 + (C.LAND_Y - pose.y0) * t;
        pose.z = -C.DROP * t * t;
        pose.where = "falling";
        if (t >= 1) { pose.phase = "rest"; pose.t = 0; pose.where = C.ENDS[run.end]; }
      } else if (pose.phase === "rest") {
        if (pose.t >= REST) { pose.phase = "fade"; pose.t = 0; }
      } else if (pose.phase === "fade") {
        pose.show = Math.max(0, 1 - pose.t / FADE);
        if (pose.t >= FADE) { model = finish(model); pose.phase = "idle"; idle = 0; }
      }
    } else {
      idle += dt;
      if (idle > GAP) start();
    }
    for (let i = 0; i < 3; i++) reach[i] += (target[i] - reach[i]) * (1 - Math.exp(-dt / (target[i] ? 0.09 : 0.16)));
  }

  function draw() {
    const run = model.run;
    const inBin = run && (pose.phase === "fall" || pose.phase === "rest" || pose.phase === "fade");
    const active = run ? (inBin ? run.end + 1 : 0) : -1;
    const [tx, ty] = axisVector(P, [pose.x - C.START_X, pose.y, pose.z]);
    parcels.forEach((el, i) => {
      if (i === active) {
        el.setAttribute("opacity", pose.show.toFixed(2));
        el.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`);
      } else if (el.getAttribute("opacity") !== "0") el.setAttribute("opacity", "0");
    });
    for (let i = 0; i < 3; i++) {
      const e = reach[i] * C.STROKE;
      const [px, py] = axisVector(P, [0, e, 0]);
      if (Math.abs(px) + Math.abs(py) < 0.005) plates[i].removeAttribute("transform");
      else plates[i].setAttribute("transform", `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
      let d = "";
      for (const side of [-1, 1]) {
        const a = iso([C.BIN_X[i] + side * C.ROD.dx, C.ROD.y0, C.ROD.z], P);
        const b = iso([C.BIN_X[i] + side * C.ROD.dx, C.ROD.y1 + e, C.ROD.z], P);
        d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
      }
      rods[i].setAttribute("d", d);
    }
    const landed = !!run && (pose.phase === "rest" || pose.phase === "fade");
    const where = run && !landed ? pose.where : (model.sent ? C.ENDS[lastEnd(model)] : "");
    say(note > 0 && run && !landed ? `run ${model.sent}: one at a time` : describe(model, where, landed));
  }

  let said = "";
  function say(text) {
    if (text === said) return;
    said = text;
    if (readout) readout.textContent = text;
    plate.setAttribute("aria-label", `The sorter: ${text.replace(/ · /g, ", ")} (${C.ENDS.join(", ")}). Press to send a ticket.`);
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

  // reduced motion: no travel; each press finishes the last run and shows the next ticket lying in its bin
  function settle() {
    model = finish(model);
    reach.fill(0);
    if (model.sent) {
      const end = C.TOUR[(model.sent - 1) % C.TOUR.length];
      pose = { phase: "idle", x: C.BIN_X[end], y: C.LAND_Y, z: -C.DROP, show: 1, t: 0, where: "" };
    }
    draw();
    if (model.sent) {
      const end = C.TOUR[(model.sent - 1) % C.TOUR.length];
      const [tx, ty] = axisVector(P, [pose.x - C.START_X, pose.y, pose.z]);
      parcels[end + 1].setAttribute("opacity", "1");
      parcels[end + 1].setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`);
    }
  }

  // ---------- interaction: send a ticket. While one is on its way, the press is refused: one at a time ----------
  function act() {
    if (still.matches) { model = finish(send(finish(model))); settle(); return; }
    start();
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
