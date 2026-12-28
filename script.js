// script.js: the three live figures. Each is one drawing and one slider.
// They solve simplified versions of the models, fresh every time a slider moves.
{
  const g = 9.81;

  /* ---------- Small helpers for drawing ---------- */
  const at = (points) => points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
  const line = (points, kind) => `<path class="${kind}" d="M${at(points)}"/>`;
  const words = (x, y, text, more = "") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${more}>${text}</text>`;
  const dot = (x, y, r, kind) => `<circle class="${kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
  // A measuring line with a tick at each end
  function measure([x1, y1], [x2, y2]) {
    const n = Math.hypot(x2 - x1, y2 - y1), tx = -(y2 - y1) / n * 4, ty = (x2 - x1) / n * 4;
    return `<path class="size" d="M${x1} ${y1}L${x2} ${y2}M${x1 - tx} ${y1 - ty}L${x1 + tx} ${y1 + ty}M${x2 - tx} ${y2 - ty}L${x2 + tx} ${y2 + ty}"/>`;
  }
  const digits = (n, d = 2) => Number(n.toPrecision(d)).toLocaleString("en-NZ");

  /* ---------- 1. Rockets ----------
     Each rocket gets the thrust its letter needs, but the thrust is slightly wrong in size and aim.
     Feedback steers it back like a critically damped spring of frequency omega. */
  const SUN = 5.93e-3;                       // the Sun's gravity at 1 AU, m/s^2, pulling left
  const STROKE = 8e4;                        // seconds for each stroke
  const TALL = 1e7, WIDE = 6e6, GAP = 3e6;   // letter height, width and spacing, m
  const corner = { TL: [0, TALL], TR: [WIDE, TALL], ML: [0, TALL / 2], MR: [WIDE, TALL / 2], BL: [0, 0], BR: [WIDE, 0] };
  const rockets = [
    { route: "TR TL ML BL BR", size: -.024, aim: -.016 },             // C
    { route: "BL ML TL TR MR ML MR BR", size: .004, aim: .029 },      // A: flies its bar twice
    { route: "TL ML BL BR", size: .024, aim: -.016 },                 // L
  ].map((r, n) => ({ ...r, route: r.route.split(" ").map((c) => [corner[c][0] + n * (WIDE + GAP), corner[c][1]]) }));

  // Where the plan puts the rocket at time t, starting and ending every stroke at rest
  function plan(route, t) {
    const i = Math.min(Math.floor(t / STROKE), route.length - 2), u = Math.min(t / STROKE - i, 1);
    const s = u * u * u * (10 - 15 * u + 6 * u * u), v = 30 * u * u * (1 - u) * (1 - u) / STROKE, a = 60 * u * (1 - u) * (1 - 2 * u) / STROKE / STROKE;
    const [x, y] = route[i], dx = route[i + 1][0] - x, dy = route[i + 1][1] - y;
    return [x + dx * s, y + dy * s, dx * v, dy * v, dx * a, dy * a];
  }

  function fly({ route, size, aim }, omega) {
    const step = 400, c = (1 + size) * Math.cos(aim), s = (1 + size) * Math.sin(aim), k = omega * omega;
    const rate = (t, [x, y, vx, vy]) => {
      const p = plan(route, t);
      const ax = p[4] + SUN + k * (p[0] - x) + 2 * omega * (p[2] - vx);   // thrust asked for
      const ay = p[5] + k * (p[1] - y) + 2 * omega * (p[3] - vy);
      return [vx, vy, c * ax - s * ay - SUN, s * ax + c * ay];            // thrust delivered, plus gravity
    };
    const nudge = (q, r, h) => q.map((n, i) => n + h * r[i]);
    let q = [...route[0], 0, 0];
    const path = [[q[0], q[1]]];
    for (let n = 0, end = (route.length - 1) * STROKE / step; n < end; n++) {   // RK4
      const t = n * step, a = rate(t, q), b = rate(t + step / 2, nudge(q, a, step / 2)), d = rate(t + step / 2, nudge(q, b, step / 2)), e = rate(t + step, nudge(q, d, step));
      q = q.map((v, i) => v + step / 6 * (a[i] + 2 * b[i] + 2 * d[i] + e[i]));
      if (n % 4 === 3) path.push([q[0], q[1]]);
    }
    const goal = route[route.length - 1];
    return { path, miss: Math.hypot(q[0] - goal[0], q[1] - goal[1]) };
  }

  function drawRockets(x, w, h) {
    const omega = x === 0 ? 0 : 1e-6 * 10 ** (3 * x);
    const across = 3 * WIDE + 2 * GAP, k = Math.min(w * .7 / across, h * .54 / TALL);
    const left = (w - across * k) / 2, foot = h / 2 + TALL * k / 2 + 6;
    const place = ([px, py]) => [left + px * k, foot - py * k];
    let art = "", worst = 0;
    for (const r of rockets) art += line(r.route.map(place), "planned");
    for (const r of rockets) {
      const { path, miss } = fly(r, omega), pts = path.map(place), parts = 10;
      worst = Math.max(worst, miss);
      for (let i = 0; i < parts; i++) {   // the trail brightens towards the rocket
        const a = Math.floor(i * (pts.length - 1) / parts), b = Math.floor((i + 1) * (pts.length - 1) / parts);
        art += `<path class="live" style="stroke-opacity:1;stroke:color-mix(in srgb, var(--live) ${50 + 50 * (i + 1) / parts}%, #000)" d="M${at(pts.slice(a, b + 1))}"/>`;
      }
      art += dot(...pts[pts.length - 1], 4.5, "rocket");
    }
    const mx = left + across * k + 20, top = foot - TALL * k;
    art += measure([mx, top], [mx, foot]) + words(0, 0, "10,000 km", `text-anchor="middle" transform="translate(${mx + 9} ${(top + foot) / 2}) rotate(90)"`);
    const power = Math.floor(Math.log10(omega || 1));
    return {
      art,
      set: omega ? `${(omega / 10 ** power).toFixed(1)} × 10<sup>−${-power}</sup> rad/s` : "No feedback",
      get: worst > 1000 ? digits(worst / 1000) + " km" : digits(worst) + " m",
    };
  }

  /* ---------- 2. Faucet ----------
     The shape with the least surface and gravitational energy for its volume (the Young-Laplace equation),
     integrated from the bottom of the drop up to the edge of the faucet. */
  const CAP = Math.sqrt(.0725 / 998 / g);    // capillary length of water, m
  const LIP = .0015;                         // faucet radius, m
  const lip = LIP / CAP;

  function drop(curve, length, keep) {       // everything here is in capillary lengths
    const n = 140, ds = length / n, rate = ([r, z, p]) => [Math.cos(p), Math.sin(p), 2 * curve - z - (r < 1e-6 ? curve : Math.sin(p) / r), Math.PI * r * r * Math.sin(p)];
    const nudge = (q, k, d) => q.map((v, i) => v + d * k[i]);
    let q = [0, 0, 0, 0];
    const side = [[0, 0]];
    for (let i = 0; i < n; i++) {
      const a = rate(q), b = rate(nudge(q, a, ds / 2)), c = rate(nudge(q, b, ds / 2)), d = rate(nudge(q, c, ds));
      q = q.map((v, j) => v + ds / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
      if (keep) side.push([q[0], q[1]]);
    }
    return { r: q[0], tall: q[1], volume: q[3], side };
  }

  // Follow the drop as it grows, until no larger one can hang
  const family = [{ length: lip, curve: 0, volume: 0 }];
  for (let length = lip * 1.002, c0 = 0, c1 = .05; ; length += .02) {
    let a = 2 * c1 - c0, b = a + .01, fa = drop(a, length).r - lip;
    for (let i = 0; i < 12 && Math.abs(b - a) > 1e-9; i++) {
      const fb = drop(b, length).r - lip, next = b - fb * (b - a) / (fb - fa || 1e-12);
      a = b; fa = fb; b = next;
    }
    const { volume } = drop(b, length);
    if (!(volume > family[family.length - 1].volume)) break;
    family.push({ length, curve: b, volume });
    c0 = family.length > 2 ? c1 : b * .98; c1 = b;
  }
  const most = family[family.length - 1].volume, microlitres = CAP ** 3 * 1e9;

  function shape(volume) {
    const i = Math.max(1, family.findIndex((f) => f.volume >= volume)), a = family[i - 1], b = family[i], t = (volume - a.volume) / (b.volume - a.volume);
    return drop(a.curve + t * (b.curve - a.curve), a.length + t * (b.length - a.length), true);
  }

  // Surface energy minus the energy gained by hanging lower, in units of (surface tension x capillary length squared)
  function energy({ side, tall }) {
    let sum = 0;
    for (let i = 1; i < side.length; i++) {
      const [r1, z1] = side[i - 1], [r2, z2] = side[i], r = (r1 + r2) / 2, z = (z1 + z2) / 2;
      sum += 2 * Math.PI * r * Math.hypot(r2 - r1, z2 - z1) - Math.PI * r * r * (z2 - z1) * (tall - z);
    }
    return sum;
  }

  function drawFaucet(x, w, h) {
    const volume = most * Math.max(.02, x), now = shape(volume), tallest = shape(most * .99999).tall;
    const mouth = h * .28, k = (h - mouth - 30) / tallest, mid = w / 2;
    const outline = ({ side, tall }) => {
      const right = side.map(([r, z]) => [mid + r * k, mouth + (tall - z) * k]);
      return [...right.slice().reverse(), ...right.slice(1).map(([a, b]) => [2 * mid - a, b])];
    };
    let art = "";
    for (let v = 10; v < most * microlitres; v += 10) art += line(outline(shape(v / microlitres)), "ghost");
    art += line(outline(now), "live water");
    const wall = lip * k;
    art += line([[mid - wall, 0], [mid - wall, mouth]], "solid") + line([[mid + wall, 0], [mid + wall, mouth]], "solid");
    art += measure([mid - wall + 6, mouth - 22], [mid + wall - 6, mouth - 22]) + words(mid, mouth - 31, "3 mm", 'text-anchor="middle"');
    const zx = mid + wall + 46;
    art += `<path class="size" marker-end="url(#tip)" d="M${zx} ${mouth}V${mouth + 62}"/>` + line([[zx - 7, mouth], [zx + 7, mouth]], "size") + words(zx + 11, mouth + 38, "z", 'class="maths"');
    return {
      art,
      set: `${Math.round(volume * microlitres)} µL${x > .995 ? ", the most it can hold" : ""}`,
      get: `${(energy(now) * .0725 * CAP * CAP * 1e6).toFixed(1)} µJ`,
    };
  }

  /* ---------- 3. Pump ----------
     Centrifugal pressure lifts the water; entrance, exit and wall losses slow it down.
     The straw is an equilateral triangle, half under water, so the water climbs smoothly to the top. */
  const SIDE = .12, OUT = SIDE / 2, LIFT = SIDE * Math.cos(Math.PI / 6) / 2, BORE = .006;   // m
  const START = Math.sqrt(2 * g * LIFT) / OUT;   // rotation speed that just reaches the top, rad/s

  // Darcy friction factor (Churchill's formula, smooth wall)
  function friction(re) {
    const a = (2.457 * Math.log((re / 7) ** .9)) ** 16, b = (37530 / re) ** 16;
    return 8 * ((8 / re) ** 12 + (a + b) ** -1.5) ** (1 / 12);
  }

  function flowSpeed(spin) {
    const spare = .5 * (spin * OUT) ** 2 - g * LIFT;
    if (spare <= 0) return 0;
    let v = Math.sqrt(spare);
    for (let i = 0; i < 60; i++) v = (v + Math.sqrt(2 * spare / (1.5 + friction(v * BORE / 1e-6) * SIDE / BORE))) / 2;
    return v;
  }

  // The straw turns as it speeds up. Water leaves its two top corners and falls to the table in arcs. Over a turn the
  // corners pass every angle, so together the arcs make the umbrella you see around a garden sprinkler.
  function drawPump(x, w, h) {
    const rpm = 235 * (1 - (1 - x) ** 1.7), spin = rpm * Math.PI / 30, v = flowSpeed(spin), turn = -.62 - 9.2 * x * x;
    const base = -LIFT - .014, up = v * Math.cos(Math.PI / 6);                              // the table, and how fast water rises as it leaves
    const time = (up + Math.sqrt(up * up + 2 * g * (LIFT - base))) / g;                     // until it lands
    const reach = Math.hypot(OUT + v * .5 * time, spin * OUT * time);                       // and how far out that is
    const much = Math.min(1, .25 + v / .4);                                                 // more flow, brighter water

    // The view starts close to the straw and pulls back as the umbrella opens
    const near = Math.min(h / .28, w / .4), wide = Math.min(w / .84, h / .5);
    const k = Math.min(near, Math.max(wide, Math.min(w / (2.14 * reach), h / (.2 + .84 * reach))));
    const mid = w / 2, level = h * (.55 - .1 * (near - k) / (near - wide)), tilt = .4;
    const glass = .046, rim = .012;
    const place = (px, py, z) => [mid + px * k, level - (z * Math.cos(tilt) + py * Math.sin(tilt)) * k];   // py points away from us
    const ring = (r, z, kind) => `<ellipse class="${kind}" cx="${mid}" cy="${place(0, 0, z)[1].toFixed(1)}" rx="${(r * k).toFixed(1)}" ry="${(r * k * Math.sin(tilt)).toFixed(1)}"/>`;

    const behind = [], front = [], ARCS = 32;
    if (v) for (let n = 0; n < ARCS; n++) {
      const a = turn + n * 2 * Math.PI / ARCS, leaving = n % (ARCS / 2) === 0;              // these two are at the corners right now
      const spot = (s) => {
        const out = OUT + v * .5 * s, along = -spin * OUT * s;
        return [out * Math.cos(a) - along * Math.sin(a), out * Math.sin(a) + along * Math.cos(a), LIFT + up * s - g * s * s / 2];
      };
      const end = spot(time), list = end[1] > 0 ? behind : front, soft = much * (end[1] > 0 ? .5 : .9);
      const path = Array.from({ length: 19 }, (_, i) => place(...spot(time * i / 18)));
      for (let i = 0; i < 3; i++) list.push(`<path class="jet" style="opacity:${(soft * (leaving ? 1 : [.8, .6, .38][i])).toFixed(2)}${leaving ? ";stroke-width:3" : ""}" d="M${at(path.slice(i * 6, i * 6 + 7))}"/>`);
      const [ex, ey] = path[18];
      list.push(`<ellipse class="splash" style="opacity:${soft.toFixed(2)}" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" rx="5" ry="2"/>`);
      for (let i = 0; i < 2; i++) {                                                         // drops on their way along the arc
        const [dx, dy] = place(...spot(time * ((i / 2 + x * 6 + n * .382) % 1)));
        list.push(`<circle class="drop" style="opacity:${soft.toFixed(2)}" cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="1.9"/>`);
      }
    }

    let art = behind.join("") + ring(glass, base, "ghost") + ring(glass, 0, "pool");
    for (const s of [-glass, glass]) art += line([place(s, 0, rim), place(s, 0, base)], "size");
    art += ring(OUT, LIFT, "planned");                                                      // the circle the two corners go round
    const c = Math.cos(turn), s = Math.sin(turn), foot = place(0, 0, -LIFT), on = (r, z) => place(r * c, r * s, z);
    art += `<path class="straw" style="stroke-width:${(BORE * 1.5 * k).toFixed(1)}" d="M${at([foot, on(OUT, LIFT), on(-OUT, LIFT)])}Z"/>`;
    // How far up each side the water has climbed: where the surface of the spinning water would meet the straw
    const slope = 2 * LIFT / OUT;
    const climbed = spin >= START ? OUT : spin < .5 ? OUT / 2 : (slope - Math.sqrt(slope * slope - 2 * spin * spin * LIFT / g)) * g / (spin * spin);
    for (const r of [-climbed, climbed]) art += `<path class="live" style="stroke-width:${(BORE * .8 * k).toFixed(1)}" d="M${at([foot, on(r, -LIFT + slope * climbed)])}"/>`;
    art += ring(glass, rim, "size") + front.join("");
    return {
      art,
      set: `${Math.round(rpm)} rpm`,
      get: v ? `${v.toFixed(2)} m/s` : `0, starts at ${Math.round(START * 30 / Math.PI)} rpm`,
    };
  }

  /* ---------- Join each drawing to its slider ---------- */
  function figure(id, draw) {
    const box = document.getElementById(id), svg = box.querySelector("svg"), dial = box.querySelector("input");
    const set = box.querySelector(".set"), get = box.querySelector(".get");
    const rest = Number(dial.value);
    let frame = 0;

    function show(position) {
      const w = svg.clientWidth, h = svg.clientHeight;
      if (!w) return;
      const now = draw(position / 1000, w, h);
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.innerHTML = '<defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M2 1 9 5 2 9"/></marker><linearGradient id="wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46c7bd" stop-opacity=".04"/><stop offset="1" stop-color="#46c7bd" stop-opacity=".34"/></linearGradient></defs>' + now.art;
      set.innerHTML = now.set;
      get.textContent = now.get;
      dial.value = position;
      dial.style.setProperty("--at", position / 1000);
      dial.setAttribute("aria-valuetext", `${set.textContent}. ${get.previousElementSibling.textContent}: ${now.get}`);
    }

    // While its section is pinned, scrolling moves the slider from one end to the other, and dragging the slider moves the scrolling.
    const track = box.closest(".track"), stage = box.closest(".stage"), inner = box.closest(".inner"), body = inner.querySelector(".body");
    const EARLY = .05, LATE = .14;   // a moment to look before it starts, and after it ends
    const pinned = () => getComputedStyle(stage).position === "sticky";
    let last = -1, held = -1;        // held: where we scrolled to ourselves, so that a small step with the arrow keys isn't rounded away
    function follow() {
      if (!pinned() || Math.abs(scrollY - held) < 2) return;
      held = -1;
      const r = track.getBoundingClientRect(), run = r.height - stage.offsetHeight, gone = (parseFloat(getComputedStyle(stage).top) - r.top) / run;
      const x = Math.round(1000 * Math.min(1, Math.max(0, (gone - EARLY) / (1 - EARLY - LATE))));
      if (x !== last) { last = x; show(x); }
    }
    dial.addEventListener("input", () => {
      const x = Number(dial.value);
      last = x; show(x);
      if (!pinned()) return;
      const run = track.offsetHeight - stage.offsetHeight, gone = EARLY + (x / 1000) * (1 - EARLY - LATE);
      scrollTo({ top: scrollY + track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top) + gone * run, behavior: "instant" });
      held = scrollY;
    });
    addEventListener("scroll", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(follow); }, { passive: true });
    new ResizeObserver(() => { if (pinned()) { last = held = -1; follow(); } else show(last < 0 ? rest : last); }).observe(svg);

    projects.push({ stage, inner, body, article: track.parentElement });
  }

  // On a narrow screen the words sit under the figure. If they don't all fit there, they follow once each figure lets go.
  const projects = [], narrow = matchMedia("(max-width: 960px)");
  function settle() {
    for (const p of projects) p.inner.append(p.body);
    if (narrow.matches && projects.some((p) => getComputedStyle(p.stage).position === "sticky" && p.inner.offsetHeight > p.stage.offsetHeight - 40)) for (const p of projects) p.article.append(p.body);
  }

  // The heading stays while the three projects pass under it
  const bar = document.querySelector(".bar");
  new ResizeObserver(() => document.documentElement.style.setProperty("--bar", bar.offsetHeight + "px")).observe(bar);

  figure("rockets", drawRockets);
  figure("faucet", drawFaucet);
  figure("pump", drawPump);
  new ResizeObserver(settle).observe(projects[0].stage);
  document.fonts.ready.then(settle);
}

// Copies the email address
document.querySelector(".email button")?.addEventListener("click", async ({ target: button }) => {
  const address = button.previousElementSibling;
  try { await navigator.clipboard.writeText(address.textContent); }
  catch { getSelection().selectAllChildren(address); if (!document.execCommand("copy")) return; } // older browsers
  button.textContent = "copied";
  setTimeout(() => { button.textContent = "copy"; }, 1600);
});
