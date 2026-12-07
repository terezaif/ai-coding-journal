// Live code for the test panel figure. build.mjs inlines it after the kit runtime, inside one function scope,
// so kit functions (iso, axisVector) are called directly.
const C = __CONST__;

// ---------- the model: pure, and the only source of truth ----------
const first = () => ({ cardIn: true });
const toggle = (s) => ({ cardIn: !s.cardIn });
const numbers = (s) => (s.cardIn ? C.WITH : C.WITHOUT);
const describe = (s) => `card ${s.cardIn ? "in" : "out"} · total ${numbers(s).total}/${C.CHECKS} · rule ${numbers(s).rule}/${C.RUNS} runs`;

const fig = document.querySelector('.iso-figure[data-fig="panel"]');
if (fig) {
  const P = C.P;
  const svg = fig.querySelector("svg");
  const plate = fig.querySelector(".iso-plate");
  const readout = fig.querySelector("[data-readout]");
  const cardEl = svg.querySelector("[data-card]");
  const lampEl = svg.querySelector("[data-rule-lamp]");
  const needle = svg.querySelector("[data-needle]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  let model = first();
  let out = 0;            // card travel, 0 (in) to 1 (out)
  let glow = 1;           // the rule lamp, 1 (on) to 0 (dark)
  let total = C.WITH.total; // what the needle shows
  let idle = 0, quiet = 2.2, touring = true;

  function advance(dt) {
    const target = model.cardIn ? 0 : 1;
    // the card moves first; the lamp and the needle follow what the card's contacts report
    out += (target - out) * (1 - Math.exp(-dt / 0.16));
    const contact = out < 0.5;
    glow += ((contact ? 1 : 0) - glow) * (1 - Math.exp(-dt / (contact ? 0.12 : 0.3)));
    const want = contact ? C.WITH.total : C.WITHOUT.total;
    total += (want - total) * (1 - Math.exp(-dt / 0.25));
    idle += dt;
    if (touring && idle > quiet) { model = toggle(model); idle = 0; quiet = 2.6; }
  }

  function draw() {
    const [x, y] = axisVector(P, [0, 0, C.LIFT * ease(out)]);
    if (Math.abs(x) + Math.abs(y) < 0.005) cardEl.removeAttribute("transform");
    else cardEl.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    lampEl.setAttribute("opacity", glow.toFixed(2));
    const [dx, dy, dz, r] = C.DIAL;
    const a = C.SWEEP[0] + C.SWEEP[1] * (total / C.CHECKS);
    const tip = iso([dx + Math.sin(a) * r, dy - Math.cos(a) * r, dz], P);
    const tail = iso([dx - Math.sin(a) * 2.2, dy + Math.cos(a) * 2.2, dz], P);
    needle.setAttribute("d", `M${tail[0].toFixed(1)} ${tail[1].toFixed(1)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`);
    say(describe({ cardIn: out < 0.5 }));
  }

  let said = "";
  function say(text) {
    if (text === said) return;
    said = text;
    if (readout) readout.textContent = text;
    plate.setAttribute("aria-label", `The test panel: ${text.replace(/ · /g, ", ")}. Press to ${model.cardIn ? "pull" : "put back"} the instruction card.`);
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
    out = model.cardIn ? 0 : 1;
    glow = model.cardIn ? 1 : 0;
    total = numbers(model).total;
    draw();
  }

  // ---------- interaction: pull the card, or put it back ----------
  let resume = 0;
  function act() {
    model = toggle(model);
    if (still.matches) { settle(); return; }
    touring = false;
    clearTimeout(resume);
    resume = setTimeout(() => { touring = true; idle = 0; quiet = 2.6; }, 5000);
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
