"use strict";
/* ---------- İşlemler ---------- */
let undo = null;
const remember = () => {
  const u = (undo = { b: toFlat(S), at });
  queueMicrotask(() => {
    if (S) u.a = toFlat(S);
  });
};
function swap(f) {
  const i = db.mine.indexOf(S);
  S = fromFlat(f, {
    id: S.id,
    room: S.room,
    pub: S.pub,
    base: S.base,
    post: S.post,
    team: S.team,
    m: S.m,
    sm: S.sm,
    ok: S.ok,
  });
  if (i >= 0) db.mine[i] = S;
  applyTheme();
}
function revert() {
  if (!undo || !S) return;
  const f = toFlat(S),
    d = flatDiff(undo.a, undo.b);
  for (const k in d)
    if (d[k] === null) delete f[k];
    else f[k] = d[k];
  swap(f);
  at = S.scenes[undo.at] ? undo.at : S.start;
  undo = null;
  gc();
  save();
  sync();
  for (const k in S.scenes) paint(k);
  marks();
  relayout();
  hush();
}
function follow(s, o) {
  if (!o.text.trim()) return;
  if (!o.to) {
    const n = blankScene();
    S.scenes[n.id] = n;
    o.to = n.id;
    save();
    sync();
  }
  goTo(o.to, { force: true });
}
$("#world").addEventListener("input", e => {
  const t = e.target,
    id = t.closest(".card")?.dataset.id,
    s = id && S.scenes[id];
  if (!s || play) return;
  if (t.classList.contains("text")) {
    penTouch(id);
    const had = !!s.text.trim();
    s.text = t.value;
    if (db.name) s.by = db.name;
    const has = !!s.text.trim();
    cards.get(id).el.classList.toggle("has", has);
    if (has && !had) cards.get(id).full.querySelectorAll(".opt textarea").forEach(grow);
  } else if (t.classList.contains("how")) s.how = t.value;
  else {
    const r = t.closest(".opt"),
      o = s.options.find(x => x.id === r.dataset.o);
    if (/\n/.test(t.value)) t.value = t.value.replace(/\n+/g, " ");
    o.text = t.value;
    r.classList.toggle("blank", !o.text.trim());
    const b = cards.get(id).full.querySelector('[data-a="end"]');
    if (b) b.hidden = opts(s).length > 0;
    cards.get(id).el.classList.toggle("opted", opts(s).length > 0);
  }
  grow(t);
  bar();
  if (!raf) draw(true);
  save();
});
$("#world").addEventListener("keydown", e => {
  const c = e.target.closest(".card");
  if (!c) return;
  if (tree && e.target === c && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    tap(c.dataset.id);
    return;
  }
  if (
    e.key !== "Enter" ||
    e.shiftKey ||
    e.isComposing ||
    e.target.tagName !== "TEXTAREA" ||
    e.target.classList.contains("how")
  )
    return;
  e.preventDefault();
  const s = S.scenes[c.dataset.id];
  if (e.target.classList.contains("text")) {
    if (!s.end) c.querySelector(".opt textarea")?.focus({ preventScroll: true });
  } else {
    const r = e.target.closest(".opt"),
      n = r.nextElementSibling?.querySelector("textarea");
    if (n && !n.value) n.focus({ preventScroll: true });
    else
      follow(
        s,
        s.options.find(o => o.id === r.dataset.o),
      );
  }
});
$("#world").addEventListener("submit", e => {
  e.preventDefault();
  const inp = e.target.querySelector("input"),
    t = inp.value.trim();
  if (!t) {
    inp.focus({ preventScroll: true });
    return;
  }
  const idea = { id: uid(), text: t, by: db.name || (S.pub ? "Bir oyuncu" : "Sen"), votes: {} };
  if (play.other && S.pub) {
    Ortak.sendIdea(S.pub, { ...idea, scene: at }).then(
      () => {
        inp.value = "";
        inp.blur();
        toast("Fikrin yazarlara gitti.");
      },
      () => toast("Fikrin gitmedi. Bağlantını kontrol edip yeniden gönder."),
    );
    return;
  }
  S.scenes[at].ideas.push(idea);
  if (play.other) (db.ideas[S.id] = db.ideas[S.id] || []).push({ scene: at, text: t });
  save();
  inp.value = "";
  inp.blur();
  toast(play.other ? "Fikrin bu sahneye bırakıldı." : "Fikrin sahneye eklendi. Yazarken göreceksin.");
});
$("#world").addEventListener("click", e => {
  if (moved) {
    moved = false;
    return;
  }
  const c = e.target.closest(".card");
  if (!c) return;
  const id = c.dataset.id,
    s = S.scenes[id];
  if (tree || id !== at) {
    tap(id);
    return;
  }
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a,
    oid = b.closest("[data-o]")?.dataset.o,
    o = s.options.find(x => x.id === oid);
  if (a === "up") {
    const p = parentOf(id);
    if (p) goTo(p.s.id, { focus: false });
  } else if (a === "go") follow(s, o);
  else if (a === "addopt") {
    const n = { id: uid(), text: "", to: null };
    s.options.push(n);
    paint(id);
    relayout({ keep: true });
    $("#o-" + n.id).focus({ preventScroll: true });
  } else if (a === "delopt") {
    remember();
    s.options = s.options.filter(x => x !== o);
    while (s.options.length < 2 && !opts(s).length) s.options.push({ id: uid(), text: "", to: null });
    const n = gc();
    save();
    sync();
    paint(id);
    marks();
    relayout({ keep: true });
    if (o.text.trim()) toast(n ? `Seçenek ve altındaki ${n} sahne silindi.` : "Seçenek silindi.", "Geri al", revert);
  } else if (a === "end" || a === "unend") {
    s.end = a === "end";
    if (!s.end) while (s.options.length < 2) s.options.push({ id: uid(), text: "", to: null });
    save();
    paint(id);
    marks();
    relayout({ keep: true });
    if (s.end) toast("Bu yol tamam.");
  } else if (a === "link") {
    const p = parentOf(id);
    linking = { s: p.s.id, o: p.o.id, empty: id };
    zoom(true);
  } else if (a === "take" || a === "drop") {
    const i = s.ideas.find(x => x.id === b.closest(".idea").dataset.i);
    remember();
    s.ideas = s.ideas.filter(x => x !== i);
    if (a === "take") {
      const free = s.options.find(x => !x.text.trim());
      if (free) {
        free.text = i.text;
        free.by = i.by;
      } else s.options.push({ id: uid(), text: i.text, to: null, by: i.by });
    }
    save();
    paint(id);
    marks();
    relayout({ keep: true });
    toast(a === "take" ? "Seçeneklere eklendi. Devamını yazabilirsin." : "Fikir kaldırıldı.", "Geri al", revert);
  } else if (a === "ai") suggest(id, b);
  else if (a === "use") {
    const g = sugs[+b.dataset.n];
    if (g.text && !s.text.trim()) s.text = g.text;
    const f = s.options.filter(x => x.text.trim() || x.to);
    g.options.forEach(t => {
      if (f.length < 4) f.push({ id: uid(), text: t, to: null });
    });
    s.options = f;
    save();
    paint(id);
    marks();
    relayout({ keep: true });
  } else if (a === "pick") {
    const i = play.path.lastIndexOf(id);
    if (shut(o, valAt(i))) return;
    play.path = play.path.slice(0, i + 1).concat(o.to);
    play.vals = play.vals.slice(0, i + 1).concat(valAt(i) + ((S.cn && o.d) || 0));
    goTo(o.to);
  } else if (a === "cnt") cntOption(s, o);
  else if (a === "reveal") zoom(true);
  else if (a === "again") startPlay();
  else if (a === "fork") fork();
  else cardAction(a, s, b);
});
function tap(id) {
  if (linking) {
    if (id === linking.empty) return;
    const from = linking.s,
      o = S.scenes[from].options.find(x => x.id === linking.o);
    remember();
    o.to = id;
    linking = null;
    gc();
    save();
    sync();
    at = from;
    goTo(from, { focus: false });
    toast("Bağlandı.", "Geri al", revert);
    return;
  }
  if (play) {
    if (tree || !play.path.includes(id)) return;
    goTo(id);
    return;
  }
  goTo(id, { focus: false });
}
$("#bar").onclick = e => {
  const b = e.target.closest("[data-b]")?.dataset.b;
  if (!b) return;
  if (b === "tree") zoom(!tree);
  else if (b === "cancel") {
    linking = null;
    zoom(false);
  } else if (b === "kontrol" || b === "plan" || b === "sohbet") openSheet(sheet.tab === b ? null : b);
  else if (b === "play") {
    if (!S.scenes[S.start].text.trim()) {
      toast("Önce ilk sahneyi yaz.");
      return;
    }
    startPlay();
  } else if (b === "again") startPlay();
  else if (b === "stop") {
    if (play.other) $("#back").click();
    else {
      play = null;
      tree = false;
      for (const k in S.scenes) paint(k);
      marks();
      relayout();
    }
  }
};
function startPlay() {
  openSheet(null);
  hush();
  play = playNew(S, play ? play.other : false, play ? play.post : null);
  at = S.start;
  tree = false;
  linking = null;
  C.q = [];
  for (const k in S.scenes) paint(k);
  marks();
  relayout();
}
function fork() {
  const s = clone(S);
  s.id = uid();
  for (const k of ["room", "pub", "base", "post", "team", "m", "sm", "ok"]) delete s[k];
  s.m = Date.now();
  s.title = cut(S.title, 40) + ", benim sürümüm";
  db.mine.unshift(s);
  save();
  openStory(s, {});
  toast("Kopyası artık senin. İstediğin yeri değiştir.");
}
addEventListener("keydown", e => {
  if (e.key === "Escape" && S && tree && !play) {
    linking = null;
    zoom(false);
  }
});

/* ---------- Sürükleme: birebir takip, bırakınca hızını korur ---------- */
const P = { id: null },
  stage = $("#stage");
function bounds() {
  const s = Math.exp(cam.z.x),
    mx = Math.max(0, vw() / 2 / s - 120 / s),
    my = Math.max(0, vh() / 2 / s - 120 / s);
  return { x0: -mx, x1: L.w + mx, y0: -my, y1: L.h + my };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rubber = (v, a, b, dim) => {
  const f = o => (o * dim * 0.55) / (dim + 0.55 * Math.abs(o));
  return v < a ? a + f(v - a) : v > b ? b + f(v - b) : v;
};
stage.addEventListener("pointerdown", e => {
  if (P.id !== null || e.button) return;
  moved = false;
  if (e.target.closest("textarea,input,p.text") && e.pointerType === "mouse" && !tree) return;
  P.id = e.pointerId;
  P.sx = e.clientX;
  P.sy = e.clientY;
  P.h = [];
  P.go = false;
});
stage.addEventListener("pointermove", e => {
  if (e.pointerId !== P.id) return;
  if (!P.go) {
    if (Math.hypot(e.clientX - P.sx, e.clientY - P.sy) < 9) return;
    P.go = dragging = moved = true;
    stage.setPointerCapture(P.id);
    stage.classList.add("drag");
    P.sx = e.clientX;
    P.sy = e.clientY;
    P.cx = cam.x.x;
    P.cy = cam.y.x;
    return;
  }
  const s = Math.exp(cam.z.x),
    b = bounds();
  P.h.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  if (P.h.length > 6) P.h.shift();
  for (const [o, v] of [
    [cam.x, rubber(P.cx - (e.clientX - P.sx) / s, b.x0, b.x1, vw() / s)],
    [cam.y, rubber(P.cy - (e.clientY - P.sy) / s, b.y0, b.y1, vh() / s)],
  ]) {
    o.x = o.t = v;
    o.v = 0;
  }
  if (!raf) draw(false);
});
function letGo(e) {
  if (e.pointerId !== P.id) return;
  P.id = null;
  stage.classList.remove("drag");
  if (!P.go) return;
  dragging = false;
  const a = P.h[0],
    z = P.h[P.h.length - 1],
    s = Math.exp(cam.z.x),
    b = bounds();
  let vx = 0,
    vy = 0;
  if (a && z.t > a.t && e.timeStamp - z.t < 60) {
    vx = ((-(z.x - a.x) / (z.t - a.t)) * 1000) / s;
    vy = ((-(z.y - a.y) / (z.t - a.t)) * 1000) / s;
  }
  const pr = v => ((v / 1000) * 0.99) / 0.01;
  cam.x.t = clamp(cam.x.x + pr(vx), b.x0, b.x1);
  cam.y.t = clamp(cam.y.x + pr(vy), b.y0, b.y1);
  cam.x.v = vx;
  cam.y.v = vy;
  run();
  setTimeout(() => (moved = false), 60);
}
stage.addEventListener("pointerup", letGo);
stage.addEventListener("pointercancel", letGo);
stage.addEventListener(
  "wheel",
  e => {
    e.preventDefault();
    if (!L) return;
    if (e.ctrlKey) {
      if (!play && !linking && e.deltaY > 0 !== tree) zoom(e.deltaY > 0);
      return;
    }
    const s = Math.exp(cam.z.x),
      b = bounds(),
      k = e.deltaMode ? 18 : 1,
      dx = e.shiftKey ? e.deltaY : e.deltaX,
      dy = e.shiftKey ? 0 : e.deltaY;
    cam.x.t = cam.x.x = clamp(cam.x.x + (dx * k) / s, b.x0, b.x1);
    cam.y.t = cam.y.x = clamp(cam.y.x + (dy * k) / s, b.y0, b.y1);
    cam.x.v = cam.y.v = 0;
    if (!raf) draw(true);
  },
  { passive: false },
);
$("#world").addEventListener("focusin", e => {
  if (tree || fine || !/TEXTAREA|INPUT/.test(e.target.tagName)) return;
  const t = e.target;
  setTimeout(() => {
    if (!t.isConnected) return;
    const y = t.getBoundingClientRect().top,
      w = vh() * 0.34;
    if (y > w) {
      cam.y.t = cam.y.x + y - w;
      run();
    }
  }, 60);
});
function setCW() {
  const n = Math.min(480, innerWidth - 32),
    d = n !== CW;
  CW = n;
  document.documentElement.style.setProperty("--cw", n + "px");
  return d;
}
let rz = 0;
addEventListener("resize", () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    const n = setCW();
    if (!S) return;
    if (n) for (const k in S.scenes) paint(k);
    if (n || fine) relayout({ snap: true });
  }, 80);
});

/* ---------- Giriş ekranı ---------- */
function info(s) {
  const n = Kontrol.main(s).length,
    e = ends(s);
  return `${n} sahne${e ? `, ${e} son` : ""}${s.team && Ekip.has(s.team) ? `, ${esc(Ekip.name(s.team))}` : s.room ? ", ortak" : ""}${s.post ? ", toplulukta" : ""}`;
}
function wipe() {
  cancelAnimationFrame(raf);
  raf = 0;
  for (const c of cards.values()) {
    ro.unobserve(c.full);
    c.el.remove();
  }
  cards.clear();
  L = null;
  $("#edges").innerHTML = "";
}
function home(p) {
  if (PAGES[p]) page = p;
  const was = !!S;
  Ses.room(null);
  Sohbet.reset();
  saveNow();
  Ortak.leave();
  people = [];
  net(true);
  clearTimeout(nt);
  S = null;
  play = null;
  linking = null;
  tree = false;
  wipe();
  hush();
  $("#editor").hidden = true;
  $("#home").hidden = $("#nav").hidden = false;
  if (!p && was) setHash(pageHash(), true);
  $("#starters").innerHTML = STARTERS.map(
    (t, i) => `<button class="row" type="button" data-s="${i}">${esc(t)}</button>`,
  ).join("");
  $("#mineList").innerHTML = db.mine.length
    ? db.mine
        .map(s =>
          tile(
            s,
            `<button class="x" type="button" data-del="${esc(s.id)}" aria-label="${esc(s.title || "Adsız kurgu")} kurgusunu sil" title="Sil">${X}</button>`,
          ),
        )
        .join("")
    : `<li class="blank"><b>Henüz kurgun yok</b><p>“Yeni kurgu” ile ilk cümleni yaz.</p></li>`;
  applyTheme();
  openSheet(null);
  showPage();
  Hesap.draw();
  Ekip.nav();
  Ekip.scan();
  Yeni.paint();
  Yeni.scan();
  scrollTo(0, 0);
}
function openStory(s, o) {
  const r = o.from?.getBoundingClientRect();
  setCW();
  wipe();
  Ortak.leave();
  people = [];
  crew = null;
  Ekip.close();
  Sohbet.reset();
  net(true);
  if (!o.play) snap(s);
  S = s;
  tree = false;
  linking = null;
  play = o.play ? playNew(s, true, o.post || null) : null;
  at = s.start;
  undo = null;
  $("#home").hidden = $("#nav").hidden = true;
  $("#editor").hidden = false;
  const bk = o.play ? "Geri" : (page === "ekip" && Ekip.name(teamId)) || "Kurgularım";
  $("#back").innerHTML = `${ico("geri")}<span>${esc(bk)}</span>`;
  $("#back").setAttribute("aria-label", bk);
  document.title = (s.title || "Adsız kurgu") + " | Play Maybe";
  $("#title").value = s.title;
  $("#title").placeholder = "Adsız kurgu";
  $("#title").readOnly = !!o.play;
  applyTheme();
  openSheet(null);
  sync();
  marks();
  relayout({ snap: true });
  faces();
  Ses.room(play ? null : S.room);
  if (!play && S.room) link();
  Yeni.paint();
  if (!play) Yeni.tell();
  setHash(
    play ? "#o=" + (play.post ? play.post.pub : S.pub) : S.room ? "#b=" + S.room : "#k=" + S.id,
    /^#[kbo]=/.test(location.hash),
  );
  if (r && !calm.matches && !document.hidden) {
    const c = L.pos[at];
    cam.x.x = c.x + CW / 2 - (r.left + r.width / 2 - vw() / 2);
    cam.y.x = c.y - r.top + stage.getBoundingClientRect().top + vh() / 2;
    draw(false);
    run();
  }
}
$("#mineList").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.del) {
    const s = db.mine.find(x => x.id === b.dataset.del),
      leave = () => {
        const i = db.mine.indexOf(db.mine.find(x => x.id === s.id));
        if (i < 0) return;
        db.mine.splice(i, 1);
        if (s.sm) db.gone[s.id] = Date.now();
        save();
        Hesap.later();
        const y = scrollY;
        home();
        scrollTo(0, y);
        toast(s.room ? "Listenden kaldırıldı. Davet linkiyle yeniden açılır." : "Kurgu silindi.", "Geri al", () => {
          db.mine.splice(i, 0, s);
          known.delete(s.id);
          delete db.gone[s.id];
          if (s.sm) {
            s.m = Date.now();
            delete s.sm;
          }
          save();
          Hesap.later();
          if (!S) home();
          hush();
        });
      };
    if (s.room && Ortak.var) askRemove(s, leave);
    else leave();
    return;
  }
  openStory(
    db.mine.find(x => x.id === b.dataset.id),
    {},
  );
};
$("#starters").onclick = e => {
  const b = e.target.closest("button");
  if (b) {
    $("#startText").value = STARTERS[b.dataset.s];
    $("#startText").focus();
  }
};
$("#startForm").onsubmit = e => {
  e.preventDefault();
  const t = $("#startText").value.trim();
  if (!t) {
    $("#startText").focus();
    toast("Önce bir cümle yaz.");
    return;
  }
  const n = blankScene();
  n.text = t.slice(0, 600);
  if (db.name) n.by = db.name;
  const s = { id: uid(), title: "", start: n.id, scenes: { [n.id]: n }, plan: {}, theme: "", m: Date.now() };
  db.mine.unshift(s);
  save();
  Hesap.later();
  $("#startText").value = "";
  openStory(s, { from: $("#startForm") });
  Ekip.begin(s);
  if (fine) cards.get(at).full.querySelector(".opt textarea").focus({ preventScroll: true });
};
$("#startText").onkeydown = e => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && fine) {
    e.preventDefault();
    $("#startForm").requestSubmit();
  }
};
$("#title").oninput = e => {
  S.title = e.target.value;
  save();
};
$("#title").onkeydown = e => {
  if (e.key === "Enter") e.target.blur();
};

/* ---------- Bildirim ---------- */
let tt = 0;
function hush() {
  clearTimeout(tt);
  $("#toast").classList.remove("in");
  $("#toastBtn").tabIndex = -1;
}
function toast(m, label, fn) {
  clearTimeout(tt);
  $("#toastText").textContent = m;
  const b = $("#toastBtn");
  b.hidden = !label;
  b.textContent = label || "";
  b.onclick = fn || null;
  b.tabIndex = 0;
  $("#toast").classList.add("in");
  tt = setTimeout(hush, label ? 7000 : 3200);
}
