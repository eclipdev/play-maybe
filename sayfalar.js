"use strict";
/* Sayfalar: Yaz, Kurgularım, Topluluk ve topluluktaki her kurgunun kendi sayfası.
   Adres: #yaz  #kurgular  #topluluk  #t=<kurgu>  #k=<kendi kurgun>  #b=<yazma linki>  #o=<oynama linki> */
const PAGES = {
  yaz: "Yaz",
  kurgular: "Kurgularım",
  topluluk: "Topluluk",
  kurgu: "Topluluk",
  sayilar: "Sayılar",
  bildirilen: "Bildirilenler",
};
let page = "yaz",
  postId = null,
  visit = 0;
const setHash = (h, replace) => {
  try {
    if (location.hash !== h) history[replace ? "replaceState" : "pushState"](null, "", h);
  } catch (e) {}
};
const pageHash = () => (page === "kurgu" ? "#t=" + postId : "#" + page);
function go(h) {
  setHash(h);
  route();
}

/* Tek sayfayı gösterir; içerik yalnızca gösterilen sayfa için çizilir. */
function showPage() {
  for (const p of ["yaz", "kurgular", "topluluk", "kurgu", "sayilar", "bildirilen"]) $("#p-" + p).hidden = p !== page;
  document.querySelectorAll("#nav [data-p]").forEach(a => {
    const on = a.dataset.p === (page === "kurgu" ? "topluluk" : page);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.title = page === "yaz" ? "Play Maybe" : PAGES[page] + " | Play Maybe";
  if (page === "yaz") drawLast();
  else if (page === "topluluk") drawCommunity();
  else if (page === "kurgu") drawPost();
  else if (page === "sayilar") drawNums();
  else if (page === "bildirilen") drawFlags();
}
function drawLast() {
  const s = [...db.mine].sort((a, b) => (b.m || 0) - (a.m || 0))[0],
    box = $("#lastBox");
  box.hidden = !s;
  if (s)
    box.innerHTML = `<h2 class="sec">Kaldığın yer</h2><ul class="list"><li><button class="row" type="button" data-id="${esc(s.id)}">${thumb(s)}<span style="min-width:0"><b>${esc(s.title || "Adsız kurgu")}</b><small>${info(s)}</small></span></button></li></ul>`;
}
$("#lastBox").onclick = e => {
  const b = e.target.closest("[data-id]");
  if (b)
    openStory(
      db.mine.find(s => s.id === b.dataset.id),
      {},
    );
};
$("#newBtn").onclick = () => {
  go("#yaz");
  $("#startText").focus();
};
$("#back").onclick = () =>
  go(play && play.other ? (play.post && play.post.title ? "#t=" + play.post.pub : "#topluluk") : "#kurgular");

async function route() {
  const h = location.hash,
    m = h.match(/^#([a-z]+)=([\w-]{1,40})$/),
    n = ++visit;
  if (!m) {
    const p = h.slice(1);
    home(PAGES[p] && p !== "kurgu" ? p : "yaz");
    return;
  }
  const [, k, v] = m;
  if (k === "t") {
    postId = v;
    home("kurgu");
    return;
  }
  if (k === "k") {
    const s = db.mine.find(x => x.id === v);
    if (S && S.id === v && !play) return;
    if (s) openStory(s, {});
    else {
      home("kurgular");
      setHash("#kurgular", true);
    }
    return;
  }
  if (S && (k === "b" ? S.room === v && !play : play && play.post && play.post.pub === v)) return;
  if (S) {
    home(page);
    setHash(h, true);
  }
  try {
    if (k === "o") {
      await playPost(v);
      return;
    }
    if (k !== "b") throw 0;
    if (!Ortak.var) {
      home("yaz");
      toast("Ortak yazma bu adreste henüz açık değil.");
      return;
    }
    let s = db.mine.find(x => x.room === v);
    if (!s) {
      s = await Ortak.fetchRoom(v);
      if (!s) throw 0;
      s.id = uid();
      s.base = toFlat(s);
      s.m = Date.now();
    }
    if (n !== visit) return;
    if (!db.name && !(await askName(`“${s.title || "Adsız kurgu"}” ekibi seni bu adla görecek.`, "Kurguyu aç"))) {
      go("#yaz");
      return;
    }
    if (!db.mine.includes(s)) {
      say("katildi", 1);
      db.mine.unshift(s);
      saveNow();
      Hesap.later();
    }
    openStory(s, {});
  } catch (e) {
    if (n !== visit) return;
    go("#yaz");
    toast(
      k === "b" && e && (e.status === 401 || e.status === 403)
        ? "Bu kurgu yeni girişlere kapalı. Sahibinden açmasını iste."
        : "Link açılmadı. Tamamını kopyaladığından emin ol ve yeniden dene.",
    );
  }
}
addEventListener("popstate", route);

/* ---------- Topluluk listesi ---------- */
let posts = [],
  loaded = false;
const look = { q: "", want: "", sort: "yeni" };
const wantOf = p => WANT[p.want] || WANT.oyna;
const meta = p => [p.by || "", p.plays ? `${p.plays} kez oynandı` : ""].filter(Boolean).map(esc).join(", ");
function paintPosts() {
  const q = look.q.toLocaleLowerCase("tr"),
    l = posts.filter(
      p =>
        (!look.want || p.want === look.want) &&
        (!q || [p.title, p.line, p.by, p.note].join(" ").toLocaleLowerCase("tr").includes(q)),
    );
  if (look.sort === "cok") l.sort((a, b) => (b.plays || 0) - (a.plays || 0));
  $("#otherList").innerHTML =
    l
      .map(
        p =>
          `<li><button class="post" type="button" data-p="${esc(p.pub)}"><b>${esc(p.title || "Adsız kurgu")}</b><span>${esc(cut(p.line || "", 140))}</span>${p.want !== "oyna" ? `<em>${wantOf(p)[1]}${p.note ? `: ${esc(p.note)}` : ""}</em>` : p.note ? `<em>${esc(p.note)}</em>` : ""}<small>${meta(p)}</small></button></li>`,
      )
      .join("") ||
    `<li class="empty">${loaded ? (look.q || look.want ? "Buna uyan kurgu yok. Aramayı ya da süzgeci değiştir." : "Henüz kurgu yok. İlkini sen göster.") : "Yükleniyor…"}</li>`;
}
async function drawCommunity() {
  $("#wants").innerHTML = [
    ["", "Tümü"],
    ["ekip", "Ekip arayanlar"],
    ["devir", "Devredilenler"],
    ["takas", "Takas isteyenler"],
    ["oyna", "Yalnızca oyun"],
  ]
    .map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${look.want === k}">${t}</button>`)
    .join("");
  paintPosts();
  try {
    const l = await Meydan.posts();
    posts = l.length < 4 ? [...l, ...SAMPLE] : l;
  } catch (e) {
    if (!posts.length) {
      posts = SAMPLE;
      toast("Topluluk yüklenemedi. Örnek kurgular gösteriliyor.");
    }
  }
  loaded = true;
  if (!S && page === "topluluk") paintPosts();
}
$("#wants").onclick = e => {
  const b = e.target.closest("[data-w]");
  if (!b) return;
  look.want = b.dataset.w;
  $("#wants")
    .querySelectorAll("button")
    .forEach(x => x.setAttribute("aria-pressed", x === b));
  paintPosts();
};
$("#seek").oninput = e => {
  look.q = e.target.value.trim();
  paintPosts();
};
$("#sort").onchange = e => {
  look.sort = e.target.value;
  paintPosts();
};
$("#otherList").onclick = e => {
  const b = e.target.closest("[data-p]");
  if (b) go("#t=" + b.dataset.p);
};
$("#showMine").onclick = () => {
  dlg.innerHTML = `<h2 id="dlgT">Hangi kurgunu göstereceksin?</h2><ul class="list" style="margin-top:12px">${db.mine.map(s => `<li><button class="row" type="button" data-id="${esc(s.id)}">${thumb(s)}<span style="min-width:0"><b>${esc(s.title || "Adsız kurgu")}</b><small>${info(s)}</small></span></button></li>`).join("") || `<li class="sub" style="padding:0 12px">Önce bir kurgu yaz.</li>`}</ul><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button></div>`;
  dlg.onclick = null;
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  dlg.querySelector("ul").onclick = e => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    dlg.close();
    openStory(
      db.mine.find(s => s.id === b.dataset.id),
      {},
    );
    openSheet("paylas");
  };
  dlg.showModal();
};

/* ---------- Kurgunun topluluk sayfası ---------- */
async function getPost(id) {
  let p = posts.find(x => x.pub === id) || SAMPLE.find(x => x.pub === id);
  if (!p) {
    posts = await Meydan.posts(isAdmin());
    p = posts.find(x => x.pub === id);
  }
  return p || null;
}
let talk = { id: null, list: null };
async function drawPost() {
  const id = postId,
    box = $("#postBox"),
    same = () => !S && page === "kurgu" && postId === id;
  box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
  let p = null;
  try {
    p = await getPost(id);
  } catch (e) {}
  if (!same()) return;
  if (!p) {
    box.innerHTML = `<h1>Bu kurgu toplulukta değil</h1><p class="sub">Yazarı kaldırmış ya da linki eksik olabilir.</p>`;
    return;
  }
  const own = db.mine.find(s => (Ortak.var ? s.pub === id : s.post && s.id === id)),
    w = wantOf(p);
  document.title = `${p.title} | Play Maybe`;
  box.innerHTML = `<h1>${esc(p.title)}</h1><p class="sub">Yazan: ${esc(p.by || "Adsız")}</p><p class="line">${esc(p.line || "")}</p>
    ${p.want !== "oyna" || p.note ? `<p class="wants">${p.want !== "oyna" ? `<b>${w[1]}.</b> ` : ""}${esc(p.note || "")}</p>` : ""}
    <div class="pacts"><button class="btn main" type="button" data-x="play">Oyna</button>${own ? `<button class="btn" type="button" data-x="edit">Kurguyu düzenle</button>` : w[2] ? `<button class="btn" type="button" data-x="join">${w[2]}</button>` : ""}${p.sample ? "" : `<button class="btn" type="button" data-x="link">Linki kopyala</button>`}</div>
    <div id="postMap"></div><h2 class="sec">Yorumlar</h2><div id="talk"></div>${p.sample || own ? "" : `<button class="lnk rep" type="button" data-x="report">Bu kurguyu bildir</button>`}`;
  box.onclick = async e => {
    const x = e.target.closest("[data-x]")?.dataset.x,
      b = e.target.closest("button");
    if (!x) return;
    if (x === "play") busy2(b, () => playPost(id, p));
    else if (x === "join") joinForm(p);
    else if (x === "edit") {
      openStory(own, {});
      openSheet("paylas");
    } else if (x === "link") copy(linkTo("t", id), b);
    else if (x === "report") {
      try {
        await Meydan.report(id);
        toast("Bildirimin alındı. Teşekkürler.");
      } catch (err) {
        toast("Bunu daha önce bildirmiş olabilirsin.");
      }
    } else if (x === "cin") {
      Hesap.askIn();
      dlg.addEventListener(
        "close",
        () => {
          if (same() && Ortak.user()) drawPost();
        },
        { once: true },
      );
    } else if (x === "cdel" || x === "crep") {
      const c = b.closest("[data-c]").dataset.c;
      try {
        if (x === "cdel") {
          await Meydan.dropComment(id, c);
          talk.list = talk.list.filter(y => y.id !== c);
          drawTalk(p, own);
          toast("Yorum silindi.");
        } else {
          await Meydan.reportComment(id, c);
          toast("Yorum bildirildi.");
        }
      } catch (err) {
        toast("Olmadı. Bağlantını kontrol et.");
      }
    }
  };
  talk = { id, list: null };
  drawTalk(p, own);
  Promise.all([p.sample ? OTHERS.find(x => x.id === id) : Meydan.fetchPlay(id), p.sample ? null : Meydan.stats(id)])
    .then(([s, st]) => {
      if (!same() || !s) return;
      const k = Kontrol.stats(s);
      $("#postMap").innerHTML =
        `${thumb(s)}<p>${k.scenes} sahne, ${k.ends} son${st && st.total ? `<br>${st.total} kişi bitirdi` : ""}${st && st.likes ? `<br>${st.likes} kişi devamını istiyor` : ""}</p>`;
    })
    .catch(() => {});
  if (!p.sample) {
    try {
      const l = await Meydan.comments(id),
        me = Ortak.var ? await Ortak.uid() : db.me;
      if (same()) {
        talk.list = l;
        talk.me = me;
        drawTalk(p, own);
        if (own)
          Yeni.mark(
            own,
            "talk",
            l.map(c => c.id),
          );
      }
    } catch (e) {
      if (same()) {
        talk.list = [];
        drawTalk(p, own);
      }
    }
  }
}
async function busy2(b, fn) {
  b.disabled = true;
  try {
    await fn();
  } catch (e) {
    toast("Bu kurgu açılmadı. Kaldırılmış olabilir.");
  }
  b.disabled = false;
}
function drawTalk(p, own) {
  const t = $("#talk");
  if (!t) return;
  if (p.sample) {
    t.innerHTML = `<p class="sub">Bu örnek bir kurgu, yorum yazılamıyor.</p>`;
    return;
  }
  const may = !Ortak.var || Ortak.user();
  t.innerHTML = `${may ? `<form id="cF"><textarea class="field" id="cT" maxlength="280" rows="2" aria-label="Yorumun" placeholder="Neyi sevdin, nerede takıldın?"></textarea><div class="dacts"><button class="btn main" type="submit">Yorum yaz</button></div></form>` : Ortak.canGoogle ? `<button class="btn" type="button" data-x="cin">Yorum yazmak için giriş yap</button>` : ""}
    <ul class="talk">${talk.list === null ? `<li class="sub">Yükleniyor…</li>` : talk.list.map(c => `<li data-c="${esc(c.id)}"><b>${esc(c.by)}</b> <small>${day(c.t)}</small><p>${esc(c.text)}</p>${own || c.uid === talk.me ? `<button class="lnk" type="button" data-x="cdel">Sil</button>` : may ? `<button class="lnk" type="button" data-x="crep">Bildir</button>` : ""}</li>`).join("") || `<li class="sub">Henüz yorum yok.</li>`}</ul>`;
  const f = $("#cF");
  if (f)
    f.onsubmit = async e => {
      e.preventDefault();
      const v = $("#cT").value.trim();
      if (!v) {
        $("#cT").focus();
        return;
      }
      if (!db.name && !(await askName("Yorumun bu adla görünür.", "Devam et"))) return;
      const b = f.querySelector("button");
      b.disabled = true;
      try {
        const c = await Meydan.comment(p.pub, { by: db.name, text: v });
        (talk.list = talk.list || []).unshift(c);
        if (own) Yeni.mark(own, "talk", [c.id]);
        drawTalk(p, own);
      } catch (x) {
        b.disabled = false;
        toast("Yorum gönderilemedi. Bağlantın kopmuş ya da kurgu kaldırılmış olabilir.");
      }
    };
}
