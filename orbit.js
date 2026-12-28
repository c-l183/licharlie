// orbit.js: the lines behind the first screen and behind Experience.
// They are one long orbit: an ellipse whose far end moves round a little each time, as Mercury's does.
// The lines keep still. A few dots travel along them, fastest near the middle.
{
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), TAU = 2 * Math.PI;

  function orbit(w, h, ink, small, end) {
    const cx = end ? w * .86 : small ? w * .6 : w * .75, cy = end ? h * .12 : small ? h * .27 : h * .5, size = end ? Math.max(w * .62, 420) : small ? Math.min(w * .8, h * .42) : Math.min(w * .4, h * .66);
    const e = .58, turns = 34, k = 1 - 5 / turns, r = (a) => size * (1 - e) / (1 + e * Math.cos(k * a)), lines = new Path2D();
    for (let i = 0; i <= turns * 90; i++) { const a = i / 90 * TAU, R = r(a), x = cx + R * Math.cos(a), y = cy + R * Math.sin(a); i ? lines.lineTo(x, y) : lines.moveTo(x, y); }
    const bodies = [0, .37, .71].map((f) => ({ a: f * turns * TAU }));
    return {
      still(p) { p.strokeStyle = ink(end ? .22 : .34); p.lineWidth = 1; p.stroke(lines); if (!end) { p.fillStyle = ink(1); p.beginPath(); p.arc(cx, cy, 4, 0, TAU); p.fill(); } },
      dots(dt, dot) {
        for (const b of bodies) { // equal areas in equal times, so it hurries past the middle
          const R = r(b.a); b.a += dt * .11 * (size / R) ** 2 * .35;
          dot(cx + r(b.a) * Math.cos(b.a), cy + r(b.a) * Math.sin(b.a), 3, .95);
        }
      },
    };
  }

  // The lines and dots fade out around words, so nothing runs through what you are reading
  function clearing(box, w, h) {
    const c = document.createElement("canvas"), k = .25; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const p = c.getContext("2d"), b = box.getBoundingClientRect(); p.scale(k, k);
    for (const e of box.querySelectorAll("p, .links > *, .job h3, .tools h3")) {
      const range = document.createRange(); range.selectNodeContents(e);
      const r = range.getBoundingClientRect(), x = r.left - b.left, y = r.top - b.top, soft = 34;
      for (let i = 0; i < 14; i++) { const s = soft * (1 - i / 14); p.fillStyle = "rgb(0 0 0 / .2)"; p.beginPath(); (p.roundRect || p.rect).call(p, x - s, y - s, r.width + 2 * s, r.height + 2 * s, 14 + s); p.fill(); }
    }
    return c;
  }

  let live = [];
  function draw() {
    live.forEach((l) => l.stop());
    live = [...document.querySelectorAll(".pattern")].map((holder, n) => {
      const box = holder.parentElement, w = holder.clientWidth, h = holder.clientHeight, small = w < 700;
      const ink = (a) => `rgb(140 214 206 / ${a})`, art = orbit(w, h, ink, small, n > 0);
      const sheet = () => {   // one canvas for the lines, drawn once, and one for the dots
        const c = document.createElement("canvas"), k = Math.min(devicePixelRatio, 2, Math.sqrt(9e6 / (w * h)));
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        const p = c.getContext("2d"); p.scale(c.width / w, c.height / h);
        return [c, p];
      };
      const [lines, a] = sheet(), [dots, b] = sheet();
      holder.replaceChildren(lines, dots);
      art.still(a);
      const words = clearing(box, w, h), k = words.width / w, map = words.getContext("2d").getImageData(0, 0, words.width, words.height);
      a.globalCompositeOperation = "destination-out"; a.drawImage(words, 0, 0, w, h);
      const hidden = (x, y) => (map.data[(Math.min(map.height - 1, Math.max(0, y * k | 0)) * map.width + Math.min(map.width - 1, Math.max(0, x * k | 0))) * 4 + 3] || 0) / 255;

      const paint = (seconds) => {
        b.clearRect(0, 0, w, h);
        art.dots(seconds, (x, y, r, alpha) => {
          const seen = alpha * (1 - hidden(x, y));
          if (seen < .02) return;
          b.fillStyle = ink(seen); b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill();
        });
      };
      let on = false, near = false, frame = 0, last = 0;
      const tick = (now) => { paint(Math.min(.05, (now - last) / 1000)); last = now; if (on) frame = requestAnimationFrame(tick); };
      paint(0);
      const watch = new IntersectionObserver(([e]) => {   // only move while it can be seen
        near = e.isIntersecting;
        const go = near && !calm.matches;
        if (go && !on) { on = true; last = performance.now(); frame = requestAnimationFrame(tick); } else if (!go) on = false;
      });
      watch.observe(holder);
      return { stop() { on = false; cancelAnimationFrame(frame); watch.disconnect(); }, nudge(d) { if (near && !on) paint(d); } };
    });
  }

  // With "reduce motion" on, nothing moves by itself: the dots only move along as you scroll
  let was = scrollY;
  addEventListener("scroll", () => {
    const d = Math.abs(scrollY - was);
    was = scrollY;
    if (calm.matches) live.forEach((l) => l.nudge(Math.min(.08, d / 500)));
  }, { passive: true });

  // Draw once the fonts are in, and again whenever the size changes
  let wait, size = "";
  document.fonts.ready.then(() => {
    draw();
    new ResizeObserver(() => {
      const now = [...document.querySelectorAll(".pattern")].map((c) => c.clientWidth + "x" + c.clientHeight).join();
      if (now === size) return;
      if (size) { clearTimeout(wait); wait = setTimeout(draw, 120); }
      size = now;
    }).observe(document.body);
  });
}
