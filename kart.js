"use strict";
/* ---------- Kart ---------- */
const ro = new ResizeObserver(es => {
  let ch = false;
  for (const e of es) {
    const c = cards.get(e.target.parentNode?.dataset.id);
    if (!c) continue;
    const h = Math.ceil(e.target.offsetHeight);
    if (h && h !== c.fh) {
      c.fh = h;
      ch = true;
    }
  }
  if (ch && S && L) relayout({ keep: true, snapCards: !raf && !tree, aim: !tree && !dragging });
});
function grow(t) {
  t.style.height = "auto";
  t.style.height = t.scrollHeight + "px";
}
const PH = ["Örneğin: Kapıyı aç", "Örneğin: Geri dön", "Başka ne yapabilir?"];
function optRow(o, i) {
  return `<div class="opt${o.text.trim() ? "" : " blank"}" data-o="${o.id}"><textarea rows="1" maxlength="90" id="o-${o.id}" aria-label="${i + 1}. seçenek" placeholder="${PH[Math.min(i, 2)]}">${esc(o.text)}</textarea><button class="x" type="button" data-a="delopt" aria-label="Seçeneği sil">${X}</button><button class="btn${o.to ? "" : " new"}" type="button" data-a="go">${o.to ? "Aç" : "Devamını yaz"}</button>${cntRow(o)}</div>`;
}
function full(s) {
  if (play) return playCard(s);
  const p = parentOf(s.id),
    root = s.id === S.start || s.altOf === S.start;
  return `<div class="head">${root ? `<span class="from">Başlangıç</span>` : `<button class="from" type="button" data-a="up">“${esc(cut(p ? p.o.text : "", 44))}” seçilince</button>`}${s.by ? `<span class="by">Yazan: ${esc(s.by)}</span>` : ""}</div>${branches(s)}
  <textarea class="text" rows="1" maxlength="600" id="t-${s.id}" aria-label="Sahne" placeholder="${root ? "Oyun nasıl başlıyor?" : "Sonra ne oluyor?"}">${esc(s.text)}</textarea>${howBox(s)}
  <div class="whenempty"><div class="foot"><button class="btn" type="button" data-a="ai">Fikir ver</button>${!root && !s.altOf && Object.keys(S.scenes).length > 2 ? `<button class="btn" type="button" data-a="link">Yazdığım bir sahneye bağla</button>` : ""}</div></div>
  <div class="whentext">${
    s.end
      ? `<p class="ask">Oyun burada bitiyor.</p><div class="foot" style="margin-top:0"><button class="btn" type="button" data-a="unend">Devam etsin</button>${cardMore(s)}</div>`
      : `<p class="ask">Oyuncu ne yapabilir?</p><div class="opts">${s.options.map(optRow).join("")}</div>
      ${s.ideas.length ? `<div class="ideas"><p>Oynayanlar başka ne yapardı?</p>${s.ideas.map(i => `<div class="idea" data-i="${i.id}"><span>${esc(i.text)}<small>${esc(i.by)} <button class="lnk" type="button" data-a="agree" aria-pressed="${!!i.votes[db.me]}">${i.votes[db.me] ? "Katılıyorsun" : "Katıl"}${count(i.votes) ? ` (${count(i.votes)})` : ""}</button></small></span><button class="btn" type="button" data-a="take">Ekle</button><button class="x" type="button" data-a="drop" aria-label="Fikri kaldır">${X}</button></div>`).join("")}</div>` : ""}
      <div class="foot">${s.options.length < 4 ? `<button class="btn" type="button" data-a="addopt">Seçenek ekle</button>` : ""}<button class="btn" type="button" data-a="ai">Fikir ver</button><button class="btn" type="button" data-a="end"${opts(s).length ? " hidden" : ""}>Oyun burada bitsin</button>${cardMore(s)}</div>`
  }${history_(s)}</div>
  <div class="sug"></div>`;
}
const pickRow = (x, v, was) =>
  `<button class="pick${was ? " was" : ""}" type="button" data-o="${x.id}" data-a="pick"${shut(x, v) ? " disabled" : ""}>${esc(x.text)}${shut(x, v) ? `<small>En az ${num(x.min)} ${esc(S.cn)} gerekiyor</small>` : ""}</button>`;
function playCard(s) {
  const i = play.path.lastIndexOf(s.id),
    cur = s.id === at,
    o = opts(s).filter(x => x.to && S.scenes[x.to] && S.scenes[x.to].text.trim()),
    v = valAt(i),
    stuck = o.length > 0 && o.every(x => shut(x, v));
  const prev = i > 0 ? S.scenes[play.path[i - 1]]?.options.find(x => x.to === s.id) : null,
    next = i >= 0 ? play.path[i + 1] : null;
  let h = `<div class="head"><span class="from">${esc(prev ? cut(prev.text, 50) : S.title || "Adsız kurgu")}</span>${S.cn && i >= 0 ? `<span class="val">${esc(S.cn)} <b>${num(v)}</b></span>` : ""}</div><p class="text" tabindex="-1">${esc(s.text)}</p>`;
  if (s.end || !o.length || stuck) {
    const n = ends(S);
    h += `${stuck ? `<div class="opts" style="margin-top:22px">${o.map(x => pickRow(x, v)).join("")}</div>` : ""}<p class="ask">${s.end ? "Oyun burada bitti." : stuck ? `${esc(S.cn)} hiçbir seçeneğe yetmiyor. Bu yol burada kapanıyor.` : "Bu yol henüz yazılmamış."}${n > 1 ? ` Bu kurguda ${n} son var.` : ""}</p><div class="endacts"><button class="btn main" type="button" data-a="reveal">Geçtiğim yolu gör</button><button class="btn" type="button" data-a="again">Baştan oyna</button>${endExtra(s)}${play.other ? `<button class="btn" type="button" data-a="fork">Kendi sürümünü yaz</button>` : ""}</div>`;
  } else
    h += `<div class="opts" style="margin-top:22px">${o.map(x => pickRow(x, v, next === x.to)).join("")}${cur ? `<form class="mine"><input maxlength="90" id="m-${s.id}" aria-label="Sen ne yapardın?" placeholder="Ben olsam…" autocomplete="off"><button class="btn" type="submit">Gönder</button></form>` : ""}</div>`;
  return h;
}
function paint(id) {
  const s = S.scenes[id];
  let c = cards.get(id);
  if (!c) {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.id = id;
    el.innerHTML = '<div class="full"></div><div class="mini" aria-hidden="true"></div><div class="here"></div>';
    $("#world").append(el);
    c = {
      el,
      full: el.firstChild,
      mini: el.children[1],
      here: el.lastChild,
      x: sp(0),
      y: sp(0),
      h: sp(200),
      fh: 200,
      fresh: true,
    };
    cards.set(id, c);
    ro.observe(c.full);
  }
  c.full.innerHTML = full(s);
  c.label = parentOf(id)?.o.text;
  mark(id);
  c.full.querySelectorAll("textarea").forEach(grow);
  c.fh = Math.ceil(c.full.offsetHeight) || c.fh;
}
function mark(id) {
  const s = S.scenes[id],
    c = cards.get(id),
    cl = c.el.classList,
    has = !!s.text.trim();
  cl.toggle("has", has);
  cl.toggle("fin", s.end);
  cl.toggle("alt", !!s.altOf);
  cl.toggle("opted", opts(s).length > 0);
  cl.toggle("todo", !has);
  cl.toggle("at", id === at);
  cl.toggle("seen", !!play && play.path.includes(id));
  c.full.inert = tree || id !== at;
  if (tree) {
    c.el.tabIndex = 0;
    c.el.setAttribute("role", "button");
    c.el.setAttribute("aria-label", has ? s.text : "Boş sahne");
  } else {
    c.el.removeAttribute("tabindex");
    c.el.removeAttribute("role");
    c.el.removeAttribute("aria-label");
  }
  const ps = play ? [] : people.filter(p => p.at === id).map(p => p.name),
    w = play ? null : writer(id),
    ta = c.full.querySelector("textarea.text");
  if (ta) ta.readOnly = !!w;
  cl.toggle("locked", !!w);
  c.here.textContent = w ? w.name + " yazıyor" : ps.length ? ps.join(", ") + " burada" : "";
  cl.toggle("busy", ps.length > 0);
  c.mini.innerHTML = `<span>${has ? esc(s.text) : "Boş sahne"}</span>${play ? "" : s.altOf ? `<i>${esc(s.by || "Başka dal")}${count(s.votes) ? `, ${count(s.votes)} oy` : ""}</i>` : s.ideas.length ? `<em>${s.ideas.length} fikir</em>` : ""}`;
}
function sync() {
  for (const [k, c] of cards)
    if (!S.scenes[k]) {
      ro.unobserve(c.full);
      c.el.remove();
      cards.delete(k);
    }
  for (const k in S.scenes) if (!cards.has(k)) paint(k);
}
function marks() {
  $("#stage").classList.toggle("tree", tree);
  $("#stage").classList.toggle("play", !!play);
  for (const k of cards.keys()) mark(k);
  bar();
}
function bar() {
  $("#shareBtn").hidden = $("#themeBtn").hidden = !!play;
  const b = $("#bar");
  let h;
  if (linking)
    h = `<span class="q">Hangi sahneye gitsin?</span><button class="btn" type="button" data-b="cancel">Vazgeç</button>`;
  else if (play)
    h =
      (tree ? `<button class="btn" type="button" data-b="again">Baştan oyna</button>` : "") +
      `<button class="btn${tree ? " main" : ""}" type="button" data-b="stop">${play.other ? "Oyundan çık" : "Yazmaya dön"}</button>`;
  else {
    const c = Kontrol.check(S),
      n = c.filter(x => x.level === "hata").length,
      b1 = (k, l) => `<button class="btn" type="button" data-b="${k}" aria-pressed="${sheet.tab === k}">${l}</button>`;
    const m = Sohbet.unread(),
      num_ = (k, t) => (k ? ` <b class="n" aria-label="${k} ${t}">${k}</b>` : "");
    h = `<button class="btn" type="button" data-b="tree">${tree ? ico("sahne") + "<span>Sahne</span>" : ico("kurgular") + "<span>Ağaç</span>"}</button>${b1("kontrol", `${ico("kontrol")}<span>Kontrol</span>${num_(n, "sorun")}`)}${b1("plan", ico("plan") + "<span>Plan</span>")}${b1("sohbet", `${ico("sohbet")}<span>Sohbet</span>${num_(m, "yeni mesaj")}`)}<button class="btn main" type="button" data-b="play">${ico("oyna")}<span>Oyna</span></button>`;
  }
  if (b.dataset.h !== h) {
    const f = b.contains(document.activeElement) ? document.activeElement.dataset.b : null;
    b.innerHTML = h;
    b.dataset.h = h;
    if (f) b.querySelector(`[data-b="${f}"]`)?.focus();
  }
}
function goTo(id, o = {}) {
  keepLog();
  const was = at;
  at = id;
  tree = false;
  linking = null;
  C.q = [];
  if (was && S.scenes[was] && was !== id) paint(was);
  paint(id);
  marks();
  relayout({ snap: o.snap });
  if (S.room && !play) Ortak.here(id);
  if (play && S.scenes[id].end) reached(id);
  if (o.focus !== false && (fine || o.force)) {
    const el = play ? cards.get(id).full.querySelector(".text") : S.scenes[id].text ? null : $("#t-" + id);
    el?.focus({ preventScroll: true });
  }
}
function zoom(v) {
  if (v) document.activeElement?.blur?.();
  tree = v;
  if (!v) paint(at);
  C.q = [];
  if (v && play && !calm.matches && !document.hidden && play.path.length > 1) {
    C.dur = 0;
    C.at = play.path[0];
    C.q = play.path.slice(1);
    C.wait = performance.now() + 420;
  }
  marks();
  relayout();
}
