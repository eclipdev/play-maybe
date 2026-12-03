"use strict";
/* ---------- Yerleşim ---------- */
const HG = 56,
  MH = 172;
let CW = 480;
function plan(st, hOf, vg) {
  const kids = {},
    seen = new Set(),
    stack = new Set(),
    edges = [];
  const sub = function go(id) {
    seen.add(id);
    stack.add(id);
    kids[id] = [];
    const s = st.scenes[id];
    s.options.forEach((o, i) => {
      if (!o.to || !st.scenes[o.to]) return;
      const back = stack.has(o.to);
      edges.push({ a: id, b: o.to, i, n: s.options.length, back });
      if (!seen.has(o.to)) {
        kids[id].push(o.to);
        go(o.to);
        Kontrol.alts(st, o.to).forEach(a => {
          if (seen.has(a.id)) return;
          kids[id].push(a.id);
          edges.push({ a: id, b: a.id, i, n: s.options.length, alt: true });
          go(a.id);
        });
      }
    });
    stack.delete(id);
  };
  sub(st.start);
  const roots = [st.start, ...Kontrol.alts(st, st.start).map(a => a.id)];
  roots.slice(1).forEach(k => {
    if (!seen.has(k)) sub(k);
  });
  const depth = {};
  seen.forEach(k => (depth[k] = 0));
  for (let i = 0, ch = true; ch && i < seen.size + 1; i++) {
    ch = false;
    for (const e of edges)
      if (!e.back && depth[e.b] < depth[e.a] + 1) {
        depth[e.b] = depth[e.a] + 1;
        ch = true;
      }
  }
  const x = {};
  let nx = 0;
  const put = id => {
    const k = kids[id];
    if (!k.length) {
      x[id] = nx;
      nx += CW + HG;
    } else {
      k.forEach(put);
      x[id] = (x[k[0]] + x[k[k.length - 1]]) / 2;
    }
  };
  roots.forEach(put);
  const lv = [];
  seen.forEach(k => (lv[depth[k]] = Math.max(lv[depth[k]] || 0, hOf(k))));
  const top = [0];
  for (let i = 1; i < lv.length; i++) top[i] = top[i - 1] + lv[i - 1] + vg;
  const pos = {};
  seen.forEach(k => (pos[k] = { x: x[k], y: top[depth[k]], d: depth[k] }));
  return { pos, edges, w: nx - HG, h: top[lv.length - 1] + lv[lv.length - 1], rows: lv.length };
}
function thumb(st, W = 60, H = 44) {
  const p = plan(st, () => 1, 1),
    R = W > 100 ? 3.4 : 2.3,
    mx = W > 100 ? 20 : 6,
    my = W > 100 ? 16 : 5,
    sx = p.w > CW ? Math.min((W - 2 * mx) / (p.w - CW), W / 3 / (CW + HG)) : 0,
    sy = p.rows > 1 ? Math.min((H - 2 * my) / (p.rows - 1), H / 3) : 0,
    x0 = (W - Math.max(0, p.w - CW) * sx) / 2,
    y0 = (H - (p.rows - 1) * sy) / 2;
  const pt = k => [x0 + p.pos[k].x * sx, y0 + p.pos[k].d * sy].map(n => Math.round(n * 10) / 10);
  return `<svg class="t" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g stroke="var(--edge)" stroke-width="1.2">${p.edges
    .filter(e => !e.back)
    .map(e => `<path d="M${pt(e.a)}L${pt(e.b)}"/>`)
    .join("")}</g>${Object.keys(p.pos)
    .map(k => {
      const a = pt(k);
      return `<circle cx="${a[0]}" cy="${a[1]}" r="${R}" fill="${st.scenes[k].end ? "var(--ground)" : "var(--ink)"}" stroke="var(--ink)" stroke-width="${st.scenes[k].end ? R * 0.6 : 0}"/>`;
    })
    .join("")}</svg>`;
}

/* ---------- Yaylar ve kamera ---------- */
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
const W0 = 15; /* kritik sönümlü, yaklaşık 0,42 sn */
const sp = x => ({ x, t: x, v: 0 });
function tick(o, dt) {
  const d = o.x - o.t,
    e = Math.exp(-W0 * dt),
    c = (o.v + W0 * d) * dt;
  o.x = o.t + (d + c) * e;
  o.v = (o.v - W0 * c) * e;
}
const cam = { x: sp(0), y: sp(0), z: sp(0) };
const cards = new Map();
let L = null,
  raf = 0,
  last = 0,
  topPref = 0,
  dragging = false,
  moved = false;
const vw = () => $("#stage").clientWidth,
  vh = () => $("#stage").clientHeight;
const onPath = e => {
  if (!play) return false;
  for (let i = 1; i < play.path.length; i++) if (play.path[i - 1] === e.a && play.path[i] === e.b) return true;
  return false;
};
function draw(settled) {
  if (!L) return;
  const s = Math.exp(cam.z.x);
  let tx = vw() / 2 - cam.x.x * s,
    ty = vh() / 2 - cam.y.x * s;
  if (settled) {
    tx = Math.round(tx);
    ty = Math.round(ty);
  }
  $("#world").style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
  for (const c of cards.values()) {
    c.el.style.transform = `translate(${c.x.x}px,${c.y.x}px)`;
    c.el.style.height = c.h.x + "px";
  }
  let d = "",
    lit = "";
  const w = Math.min(5, 1.6 / s);
  for (const e of L.edges) {
    const a = cards.get(e.a),
      b = cards.get(e.b),
      on = onPath(e);
    if (!a || !b || (play && (e.alt || (!tree && !on)))) continue;
    const x0 = a.x.x + (CW * (e.i + 1)) / (e.n + 1),
      y0 = a.y.x + a.h.x,
      x1 = b.x.x + CW / 2,
      y1 = b.y.x,
      m = Math.max(40, Math.abs(y1 - y0) * 0.5);
    const p = `<path${e.alt ? ` stroke-dasharray="${w * 5} ${w * 4}"` : ""} class="${on ? "on" : ""}" stroke-width="${on ? w * 2.4 : w}" d="M${x0},${y0}C${x0},${y0 + m} ${x1},${y1 - m} ${x1},${y1}"/>`;
    if (on) lit += p;
    else d += p;
  }
  if (!play)
    for (const sc of Object.values(S.scenes))
      sc.options.forEach((o, i) => {
        if (o.text.trim() && !o.to) {
          const a = cards.get(sc.id);
          if (!a) return;
          const x = a.x.x + (CW * (i + 1)) / (sc.options.length + 1),
            y = a.y.x + a.h.x;
          d += `<path stroke-width="${w}" stroke-dasharray="${w * 3.5} ${w * 3.5}" d="M${x},${y}V${y + 46}"/>`;
        }
      });
  $("#edges").innerHTML = d + lit;
  cat(performance.now(), s);
}
const springs = () => [cam.x, cam.y, cam.z, ...[...cards.values()].flatMap(c => [c.x, c.y, c.h])];
function frame(t) {
  const dt = Math.min(0.032, Math.max(0, (t - last) / 1000));
  last = t;
  let on = false;
  for (const o of springs()) {
    tick(o, dt);
    const eps = o === cam.z ? 0.0008 : 0.15;
    if (Math.abs(o.x - o.t) > eps || Math.abs(o.v) > eps * 12) on = true;
    else {
      o.x = o.t;
      o.v = 0;
    }
  }
  if (C.dur || C.q.length) on = true;
  draw(!on);
  if (on) raf = requestAnimationFrame(frame);
  else {
    raf = 0;
    $("#world").style.willChange = "";
  }
}
function run(snap) {
  if (snap) {
    C.at = at;
    C.dur = 0;
    C.q = [];
  }
  if (snap || calm.matches || document.hidden) {
    for (const o of springs()) {
      o.x = o.t;
      o.v = 0;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    draw(true);
    return;
  }
  if (!raf) {
    last = performance.now();
    $("#world").style.willChange = "transform";
    raf = requestAnimationFrame(frame);
  }
}
function aim(keep) {
  if (tree) {
    // Geniş ekranda araç çubuğu ağacın üstünü örtmez, yer payı küçüktür.
    const bars = DOCK.matches ? 48 : 170,
      s = Math.max(0.36, Math.min(0.62, (vw() - 48) / L.w, (vh() - bars - 20) / L.h)),
      c = L.pos[at];
    cam.z.t = Math.log(s);
    const bx = L.w * s <= vw() - 40,
      by = L.h * s <= vh() - bars,
      hw = vw() / 2 / s,
      hh = vh() / 2 / s;
    cam.x.t = bx ? L.w / 2 : Math.max(hw - 30 / s, Math.min(L.w - hw + 30 / s, c.x + CW / 2));
    cam.y.t = by
      ? L.h / 2 + (DOCK.matches ? -10 : 6) / s
      : Math.max(hh - (DOCK.matches ? 32 : 80) / s, Math.min(L.h - hh + (DOCK.matches ? 32 : 96) / s, c.y + MH / 2));
    return;
  }
  const c = L.pos[at],
    h = cards.get(at).fh;
  const t0 = DOCK.matches ? 88 : 122;
  if (!keep) topPref = Math.max(t0, Math.min(vh() * 0.22, (vh() - h) / 2));
  cam.z.t = 0;
  cam.x.t = c.x + CW / 2;
  const top = Math.max(t0 - 2, Math.min(topPref, vh() - (DOCK.matches ? 32 : 104) - h));
  cam.y.t = c.y - top + vh() / 2;
}
function relayout(o = {}) {
  const p0 = o.follow && L && L.pos[at];
  L = plan(S, k => (tree ? MH : cards.get(k).fh), tree ? 74 : 96);
  for (const [k, c] of cards) {
    const p = L.pos[k];
    if (!p) continue;
    c.x.t = p.x;
    c.y.t = p.y;
    c.h.t = tree ? MH : c.fh;
    if (c.fresh || o.snapCards) {
      for (const q of [c.x, c.y, c.h]) {
        q.x = q.t;
        q.v = 0;
      }
      c.fresh = false;
    }
  }
  if (p0) {
    cam.x.t += L.pos[at].x - p0.x;
    cam.y.t += L.pos[at].y - p0.y;
  } else if (o.aim !== false) aim(o.keep);
  run(o.snap);
  if (!C.q.length && C.at !== at) hop(at);
}

/* ---------- Pascal ---------- */
const CATC = { k: "#1c1c24", m: "#2c2c38", h: "#4a4a5a", e: "#f2b632", n: "#7a525c" };
function drawCat(cv, pose, t, closed, tail) {
  const w = 34,
    h = 22,
    g = new Array(w * h),
    px = (x, y, c) => {
      x = Math.round(x) + 1;
      y = Math.round(y) + 1;
      if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = CATC[c];
    };
  const ell = (cx, cy, rx, ry, c) => {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.05) px(cx + x, cy + y, c);
  };
  const head = (x, y) => {
    ell(x, y, 4, 3, "k");
    for (let i = -3; i <= 3; i++) px(x + i, y - 3, "k");
    [-2, 2].forEach(d => {
      px(x + d, y - 5, "k");
      for (let i = -1; i <= 1; i++) px(x + d + i, y - 4, "k");
      px(x + d, y - 4, "m");
    });
    px(x + 1, y - 1, closed ? "h" : "e");
    px(x + 3, y - 1, closed ? "h" : "e");
    px(x + 4, y + 1, "n");
  };
  const tas = getComputedStyle(cv).getPropertyValue("--collar").trim();
  if (tas) CATC.c = tas;
  if (pose === "walk") {
    ell(15, 11, 8, 4, "k");
    for (let x = 11; x <= 19; x++) px(x, 8, "m");
    for (let i = 0; i < 10; i++) {
      const x = 7 - i * 0.7,
        y = 10 - i * 0.75 + Math.sin(t * 4 + i * 0.6) * 1.3;
      px(x, y, "k");
      px(x, y + 1, "k");
    }
    [
      [10, 0],
      [13, Math.PI],
      [19, Math.PI],
      [22, 0],
    ].forEach(([lx, q], i) => {
      const a = Math.sin(t * 16 + q),
        up = Math.max(0, Math.cos(t * 16 + q)) * 1.6,
        fx = lx + Math.round(a * 2),
        fy = 19 - Math.round(up);
      for (let y = 14; y < fy; y++) px(lx + ((fx - lx) * (y - 14)) / (fy - 14 || 1), y, i % 3 ? "m" : "k");
      px(fx, fy, "k");
      px(fx + 1, fy, "k");
    });
    if (tas) for (let y = 9; y <= 13; y++) px(21, y, "c");
    head(25, 9);
  } else {
    ell(13, 13, 5, 6, "k");
    for (let y = 10; y <= 15; y++) px(9, y, "m");
    for (let i = 0; i < 9; i++) px(8 - i, 18 + Math.round(Math.sin(tail * 3 + i * 0.6)), "k");
    for (let y = 15; y <= 19; y++) {
      px(15, y, "k");
      px(16, y, "k");
      px(12, y, "m");
      px(11, y, "m");
    }
    if (tas) for (let x = 13; x <= 18; x++) px(x, 9, "c");
    head(17, 5);
  }
  const c = cv.getContext("2d"),
    line = getComputedStyle(cv).getPropertyValue("--cat-line").trim();
  c.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = g[y * w + x];
      if (v) c.fillStyle = v;
      else if (
        line !== "transparent" &&
        ((x && g[y * w + x - 1]) ||
          (x < w - 1 && g[y * w + x + 1]) ||
          (y && g[(y - 1) * w + x]) ||
          (y < h - 1 && g[(y + 1) * w + x]))
      )
        c.fillStyle = line;
      else continue;
      c.fillRect(x, y, 1, 1);
    }
}
const C = { at: null, x: 0, y: 0, dx: 0, dy: 0, t0: 0, dur: 0, q: [], wait: 0, face: -1, love: 0 };
const inOut = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
/* Yeni karta, o an nerede duruyorsa oradan atlar. Kart da hareket ediyorsa onu izler. */
function hop(id) {
  const c = cards.get(id);
  if (!c) return;
  C.at = id;
  const x = c.x.x + CW - 20,
    y = c.y.x;
  C.dx = C.x - x;
  C.dy = C.y - y;
  C.face = C.dx > 0 ? -1 : 1;
  C.t0 = performance.now();
  C.dur = calm.matches || document.hidden ? 0 : Math.min(460, 300 + Math.hypot(C.dx, C.dy) * 0.12);
  if (C.dur && !raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  } else if (!C.dur) draw(true);
}
function cat(now, s) {
  if (!cards.has(C.at)) C.at = at;
  if (!C.dur && C.q.length && now > C.wait) {
    const n = C.q.shift();
    if (cards.has(n)) hop(n);
  }
  const c = cards.get(C.at);
  if (!c) return;
  let ox = 0,
    oy = 0,
    u = 1;
  if (C.dur) {
    u = Math.min(1, Math.max(0, (now - C.t0) / C.dur));
    const e = inOut(u);
    ox = C.dx * (1 - e);
    oy = C.dy * (1 - e) - ((Math.sin(Math.PI * u) * 34) / Math.max(0.4, s)) * 0.7;
    if (u >= 1) C.dur = 0;
  }
  C.x = c.x.x + CW - 20 + ox;
  C.y = c.y.x + oy;
  const k = 1 + 0.5 * Math.min(1, Math.max(0, (1 - s) / 0.5)),
    el = $("#pascal");
  el.style.transform = `translate(${C.x - 102}px,${C.y - 63}px) scale(${k})`;
  el.firstChild.style.transform = `scaleX(${C.dur ? C.face : -1})`;
  if (C.dur) drawCat(el.firstChild, "walk", now / 1000, false, 0);
  else if (u >= 1 && C.sig !== "sit") {
    C.sig = "sit";
    drawCat(el.firstChild, "sit", 0, now < C.love, 0);
  }
  if (C.dur) C.sig = "walk";
}
/* Boşta: ara sıra göz kırpar, altı saniyede bir kuyruğunu oynatır. Yazarken dikkat dağıtmaz. */
let idleSig = "";
function idle() {
  if (document.hidden || C.dur) return;
  const n = performance.now(),
    closed = n < C.love || (!calm.matches && n % 4300 < 150),
    tail = !calm.matches && n % 6000 < 1300 ? Math.round(n / 110) * 0.11 : 0,
    cv = S ? $("#pascal canvas") : $(".startbox .cat canvas"),
    sig =
      (S ? 1 : 0) +
      "|" +
      closed +
      "|" +
      tail +
      "|" +
      getComputedStyle(cv).getPropertyValue("--cat-line") +
      getComputedStyle(cv).getPropertyValue("--collar");
  if (sig === idleSig && C.sig === "sit") return;
  idleSig = sig;
  C.sig = "sit";
  drawCat(cv, "sit", 0, closed, tail);
}
setInterval(idle, 110);
let ac = null,
  meowed = 0;
function meow() {
  const n = performance.now();
  C.love = n + 1800;
  idle();
  if (n - meowed < 700) return;
  meowed = n;
  try {
    ac = ac || new AudioContext();
    ac.resume();
    const t = ac.currentTime,
      o = ac.createOscillator(),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      b = 400 + Math.random() * 120;
    o.type = "sawtooth";
    o.frequency.setValueAtTime(b, t);
    o.frequency.linearRampToValueAtTime(b * 1.9, t + 0.2);
    o.frequency.linearRampToValueAtTime(b * 1.25, t + 0.6);
    f.type = "bandpass";
    f.Q.value = 3;
    f.frequency.setValueAtTime(800, t);
    f.frequency.linearRampToValueAtTime(2300, t + 0.22);
    f.frequency.linearRampToValueAtTime(1000, t + 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    o.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    o.start(t);
    o.stop(t + 0.7);
  } catch (e) {}
}
document.querySelectorAll(".cat").forEach(b =>
  b.addEventListener("click", e => {
    e.stopPropagation();
    if (!moved) meow();
  }),
);
