"use strict";
/* Sayfalar: Yaz, Kurgularım, Topluluk ve topluluktaki her kurgunun kendi sayfası.
   Adres: #yaz  #kurgular  #topluluk  #t=<kurgu>  #k=<kendi kurgun>  #b=<yazma linki>  #o=<oynama linki>  #e=<ekip> */
const PAGES = {
  yaz: "Ana Sayfa",
  kurgular: "Kurgularım",
  topluluk: "Keşfet",
  bildirimler: "Bildirimler",
  profil: "Profilim",
  kisi: "Profil",
  ekipler: "Ekipler",
  ekip: "Ekipler",
  kurgu: "Topluluk",
  forum: "Forum",
  konu: "Forum",
  yonetim: "Yönetim paneli",
  sayilar: "Sayılar",
  bildirilen: "Bildirilenler",
  rehber: "Rehber",
};
let page = "yaz",
  postId = null,
  teamId = null,
  personId = null,
  guideId = null,
  forumId = null,
  visit = 0;
const setHash = (h, replace) => {
  try {
    if (location.hash !== h) history[replace ? "replaceState" : "pushState"](null, "", h);
  } catch (e) {}
};
const pageHash = () =>
  page === "kurgu"
    ? "#t=" + postId
    : page === "ekip"
      ? "#e=" + teamId
      : page === "kisi"
        ? "#u=" + personId
        : "#" + page;
function go(h) {
  setHash(h);
  route();
}

/* Tek sayfayı gösterir; içerik yalnızca gösterilen sayfa için çizilir. */
function showPage() {
  for (const p in PAGES) $("#p-" + p).hidden = p !== page;
  document.querySelectorAll("#nav [data-p]").forEach(a => {
    const on = a.dataset.p === ({ kurgu: "topluluk", ekip: "ekipler", kisi: "topluluk", forum: "topluluk", konu: "topluluk" }[page] || page);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (page === "bildirimler") $("#bell").setAttribute("aria-current", "page");
  else $("#bell").removeAttribute("aria-current");
  document.title = page === "yaz" ? "Play Maybe | Ekibinle dallanan oyun senaryosu yaz ve oyna" : PAGES[page] + " | Play Maybe";
  if (page !== "ekip") Ekip.close();
  if (page === "yaz") drawLast();
  else if (page === "topluluk") drawCommunity();
  else if (page === "ekipler") Ekip.drawAll();
  else if (page === "ekip") Ekip.open(teamId);
  else if (page === "kurgu") drawPost();
  else if (page === "forum") Forum.liste();
  else if (page === "konu") Forum.konu(forumId);
  else if (page === "yonetim") drawPanel();
  else if (page === "sayilar") drawNums();
  else if (page === "bildirilen") drawFlags();
  else if (page === "bildirimler") Sosyal.drawInbox();
  else if (page === "profil") Sosyal.drawEdit();
  else if (page === "kisi") Sosyal.drawPerson(personId);
  else if (page === "rehber") Rehber.draw(guideId);
}
/* Kurgu kartı: ağacın küçük hali kurgunun kendi temasında görünür. */
const tile = (s, x = "") =>
  `<li class="sc"><button class="open" type="button" data-id="${esc(s.id)}"><i class="pv" data-tema="${esc(s.theme || "")}">${thumb(s, 220, 104)}</i><b>${esc(s.title || "Adsız kurgu")}</b><small>${info(s)}</small></button>${x}</li>`;
function drawLast() {
  Ekip.target();
  const l = [...db.mine].sort((a, b) => (b.m || 0) - (a.m || 0)).slice(0, 3);
  $("#lastBox").hidden = !l.length;
  $("#lastBox").innerHTML =
    `<div class="sh"><h2 class="sec">Devam eden kurguların</h2><a class="lnk" href="#kurgular">Tümü</a></div><ul class="grid">${l.map(s => tile(s)).join("")}</ul>`;
  Sosyal.drawDash();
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
  go(
    play && play.other
      ? play.post && play.post.title
        ? "#t=" + play.post.pub
        : "#topluluk"
      : page === "konu"
        ? "#f=" + forumId
        : page === "ekip"
        ? "#e=" + teamId
        : "#kurgular",
  );

async function route() {
  const h = location.hash,
    m = h.match(/^#([a-z]+)=([\w-]{1,40})$/),
    n = ++visit;
  if (!m) {
    const p = h.slice(1);
    guideId = null;
    home(
      PAGES[p] && p !== "kurgu" && p !== "ekip" && p !== "kisi" && p !== "konu" ? p : { ana: "yaz", kesfet: "topluluk" }[p] || "yaz",
    );
    return;
  }
  const [, k, v] = m;
  if (k === "t") {
    postId = v;
    home("kurgu");
    return;
  }
  if (k === "e") {
    teamId = v;
    home("ekip");
    return;
  }
  if (k === "f") {
    forumId = v;
    home("konu");
    return;
  }
  if (k === "r") {
    guideId = v;
    home("rehber");
    return;
  }
  if (k === "u") {
    personId = v;
    home("kisi");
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
  loaded = false,
  failed = false;
const look = { q: "", want: "", sort: "yeni", g: "", s: "", mode: "kurgu" };
const wantOf = p => WANT[p.want] || WANT.oyna;
const meta = p =>
  [p.by || "", p.plays ? `${p.plays} kez oynandı` : "", p.lk ? `${p.lk} kişi devamını istiyor` : ""]
    .filter(Boolean)
    .map(esc)
    .join(", ");
const chips = p =>
  [
    GENRE[p.g],
    STAGE[p.s],
    Lisans.chip(p.lic),
    ...String(p.tags || "")
      .split(",")
      .map(t => t.trim())
      .filter(Boolean)
      .slice(0, 3),
  ]
    .filter(Boolean)
    .map(t => `<i class="tg">${esc(t)}</i>`)
    .join("");
/* Topluluk kartı: Keşfet, profil ve ana sayfa aynı kartı kullanır. */
const postCard = p =>
  `<li><button class="post" type="button" data-p="${esc(p.pub)}"><b>${esc(p.title || "Adsız kurgu")}</b><span>${esc(cut(p.line || "", 140))}</span>${p.want !== "oyna" ? `<em>${wantOf(p)[1]}${p.note ? `: ${esc(p.note)}` : ""}</em>` : p.note ? `<em>${esc(p.note)}</em>` : ""}${chips(p) ? `<span class="tgs">${chips(p)}</span>` : ""}<small>${meta(p)}</small></button></li>`;
function paintPosts() {
  $("#otherList").hidden = look.mode !== "kurgu";
  $("#crowd").hidden = look.mode !== "kisi";
  $("#postTools").hidden = $("#wants").hidden = look.mode !== "kurgu";
  if (look.mode === "kisi") return Sosyal.paintCrowd();
  const q = look.q.toLocaleLowerCase("tr"),
    l = posts.filter(
      p =>
        (!look.want || p.want === look.want) &&
        (!look.g || p.g === look.g) &&
        (!look.s || (p.s || "yapim") === look.s) &&
        (!q || [p.title, p.line, p.by, p.note, p.tags].join(" ").toLocaleLowerCase("tr").includes(q)),
    );
  if (look.sort === "cok") l.sort((a, b) => (b.plays || 0) - (a.plays || 0));
  else if (look.sort === "begeni") l.sort((a, b) => (b.lk || 0) - (a.lk || 0) || (b.plays || 0) - (a.plays || 0));
  $("#otherList").innerHTML =
    l.map(postCard).join("") ||
    `<li class="empty">${
      failed
        ? "Keşfet yüklenemedi. Bağlantını kontrol edip sayfayı yenile."
        : !loaded
          ? "Yükleniyor…"
          : look.q || look.want || look.g || look.s
            ? "Buna uyan kurgu yok. Aramayı ya da süzgeci değiştir."
            : `<b>Burada henüz kurgu yok</b>İlkini sen gösterebilirsin. Başkaları oynar, yorum yazar, ekibine katılmak ister.`
    }</li>`;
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
  $("#fgen").innerHTML = `<option value="">Her tür</option>${Object.entries(GENRE)
    .map(([k, t]) => `<option value="${k}"${look.g === k ? " selected" : ""}>${t}</option>`)
    .join("")}`;
  $("#fst").innerHTML = `<option value="">Her durum</option>${Object.entries(STAGE)
    .map(([k, t]) => `<option value="${k}"${look.s === k ? " selected" : ""}>${t}</option>`)
    .join("")}`;
  document.querySelectorAll("#modes [data-m]").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === look.mode));
  if (look.mode === "kisi") Sosyal.drawCrowd();
  paintPosts();
  try {
    posts = await Meydan.posts();
    loaded = true;
    failed = false;
  } catch (e) {
    failed = true;
  }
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
$("#fgen").onchange = e => {
  look.g = e.target.value;
  paintPosts();
};
$("#fst").onchange = e => {
  look.s = e.target.value;
  paintPosts();
};
$("#modes").onclick = e => {
  const b = e.target.closest("[data-m]");
  if (!b || look.mode === b.dataset.m) return;
  look.mode = b.dataset.m;
  document.querySelectorAll("#modes [data-m]").forEach(x => x.setAttribute("aria-pressed", x === b));
  if (look.mode === "kisi") Sosyal.drawCrowd();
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
  let p = posts.find(x => x.pub === id);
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
  box.innerHTML = `<h1>${esc(p.title)}</h1><p class="sub">Yazan: ${p.u && Ortak.var ? `<a href="#u=${esc(p.u)}">${esc(p.by || "Adsız")}</a>` : esc(p.by || "Adsız")}</p>${chips(p) ? `<p class="tgs">${chips(p)}</p>` : ""}<p class="line">${esc(p.line || "")}</p>
    ${p.want !== "oyna" || p.note ? `<p class="wants">${p.want !== "oyna" ? `<b>${w[1]}.</b> ` : ""}${esc(p.note || "")}</p>` : ""}
    <div class="pacts"><button class="btn main" type="button" data-x="play">Oyna</button>${own ? `<button class="btn" type="button" data-x="edit">Kurguyu düzenle</button>` : w[2] ? `<button class="btn" type="button" data-x="join">${w[2]}</button>` : ""}<button class="btn" type="button" data-x="link">Linki kopyala</button>${Ortak.var && Ortak.user() ? `<button class="btn" type="button" data-x="save" aria-pressed="false">Kaydet</button>` : ""}</div>
    <div id="postMap"></div><h2 class="sec">Yorumlar</h2><div id="talk"></div>${own ? "" : `<button class="lnk rep" type="button" data-x="report">Bu kurguyu bildir</button>`}`;
  box.onclick = async e => {
    const x = e.target.closest("[data-x]")?.dataset.x,
      b = e.target.closest("button");
    if (!x) return;
    if (x === "play") busy2(b, () => playPost(id, p));
    else if (x === "save") {
      const on = b.getAttribute("aria-pressed") !== "true";
      try {
        await Ortak.social.save(id, on);
        b.setAttribute("aria-pressed", on);
        b.textContent = on ? "Kaydedildi" : "Kaydet";
      } catch (err) {
        toast("Kaydedilemedi. Bağlantını kontrol et.");
      }
    } else if (x === "join") joinForm(p);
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
    } else if (x === "cre") replyForm(b.closest("[data-c]"));
    else if (x === "cno") b.closest("form").remove();
    else if (x === "cdel" || x === "crep") {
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
  if (Ortak.var && Ortak.user())
    Ortak.social
      .saved()
      .then(sv => {
        const b = same() && sv[id] && box.querySelector("[data-x=save]");
        if (b) {
          b.setAttribute("aria-pressed", "true");
          b.textContent = "Kaydedildi";
        }
      })
      .catch(() => {});
  Promise.all([Meydan.fetchPlay(id), Meydan.stats(id)])
    .then(([s, st]) => {
      if (!same() || !s) return;
      const k = Kontrol.stats(s);
      $("#postMap").innerHTML =
        `<i class="pv" data-tema="${esc(s.theme || "")}">${thumb(s, 220, 104)}</i><p>${k.scenes} sahne, ${k.ends} son${st && st.total ? `<br>${st.total} kişi bitirdi` : ""}${st && st.likes ? `<br>${st.likes} kişi devamını istiyor` : ""}</p>`;
    })
    .catch(() => {});
  {
    try {
      const l = await Meydan.comments(id),
        me = Ortak.var ? await Ortak.uid() : db.me,
        hide = Ortak.var && Ortak.user() ? await Ortak.social.blocked().catch(() => []) : [];
      if (same()) {
        talk.list = l;
        talk.me = me;
        talk.blocked = hide;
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
/* Yorumlar tek düzey yanıtla dizilir: yanıt üst yorumun altında, eskiden yeniye.
   Engellenen kişilerin yorumları gösterilmez. Üstü silinen yanıt kendi başına kalır. */
function drawTalk(p, own) {
  const t = $("#talk");
  if (!t) return;
  talk.p = p;
  talk.own = own;
  const may = !Ortak.var || Ortak.user(),
    hide = new Set(talk.blocked || []),
    l = (talk.list || []).filter(c => !hide.has(c.uid)),
    ids = new Set(l.map(c => c.id)),
    kids = id => l.filter(c => c.re === id).sort((a, b) => a.t - b.t),
    acts = c =>
      own || c.uid === talk.me
        ? `<button class="lnk" type="button" data-x="cdel">Sil</button>`
        : may
          ? `<button class="lnk" type="button" data-x="crep">Bildir</button>`
          : "",
    one = (c, top) => {
      const k = top ? kids(c.id) : [];
      return `<li data-c="${esc(c.id)}"><b>${esc(c.by)}</b> <small>${day(c.t)}</small><p>${esc(c.text)}</p><span class="cacts">${top && may && !c.re ? `<button class="lnk" type="button" data-x="cre">Yanıtla</button>` : ""}${acts(c)}</span>${k.length ? `<ul class="replies" aria-label="Yanıtlar">${k.map(r => one(r, false)).join("")}</ul>` : ""}</li>`;
    };
  t.innerHTML = `${may ? `<form id="cF"><textarea class="field" id="cT" maxlength="280" rows="2" aria-label="Yorumun" placeholder="Neyi sevdin, nerede takıldın?"></textarea><div class="dacts"><button class="btn main" type="submit">Yorum yaz</button></div></form>` : Ortak.canGoogle ? `<button class="btn" type="button" data-x="cin">Yorum yazmak için giriş yap</button>` : ""}
    <ul class="talk">${talk.list === null ? `<li class="sub">Yükleniyor…</li>` : l.filter(c => !c.re || !ids.has(c.re)).map(c => one(c, true)).join("") || `<li class="sub">Henüz yorum yok.</li>`}</ul>`;
  t.onsubmit = e => {
    e.preventDefault();
    const f = e.target,
      ta = f.querySelector("textarea");
    sendTalk(f, ta, f.id === "cF" ? "" : f.closest("[data-c]").dataset.c);
  };
}
function replyForm(li) {
  const old = $("#talk .rF");
  if (old && old.closest("[data-c]") === li) return old.querySelector("textarea").focus();
  if (old) old.remove();
  const name = li.querySelector("b").textContent;
  li.querySelector(".cacts").insertAdjacentHTML(
    "afterend",
    `<form class="rF"><textarea class="field" maxlength="280" rows="2" aria-label="${esc(name)} adlı kişiye yanıtın" placeholder="Yanıtın"></textarea><div class="dacts"><button class="btn" type="button" data-x="cno">Vazgeç</button><button class="btn main" type="submit">Yanıt yaz</button></div></form>`,
  );
  li.querySelector(".rF textarea").focus();
}
async function sendTalk(f, ta, re) {
  const v = ta.value.trim(),
    p = talk.p,
    own = talk.own;
  if (!v) return ta.focus();
  if (!db.name && !(await askName(re ? "Yanıtın bu adla görünür." : "Yorumun bu adla görünür.", "Devam et"))) return;
  const b = f.querySelector("[type=submit]"),
    up = re && (talk.list || []).find(c => c.id === re);
  b.disabled = true;
  try {
    const c = await Meydan.comment(p.pub, re ? { by: db.name, text: v, re } : { by: db.name, text: v });
    if (Ortak.var && Ortak.user()) {
      const so = Ortak.social;
      /* Yanıtta önce yorum sahibine, sonra (başkasıysa) kurgunun yazarına haber gider. */
      (up && up.uid ? so.notify(up.uid, "yanit", p.pub, v) : Promise.resolve())
        .then(() => (p.u && (!up || up.uid !== p.u) ? so.notify(p.u, "yorum", p.pub, v) : null))
        .catch(() => {});
    }
    (talk.list = talk.list || []).unshift(c);
    if (own) Yeni.mark(own, "talk", [c.id]);
    drawTalk(p, own);
  } catch (x) {
    b.disabled = false;
    toast(
      re
        ? "Yanıt gönderilemedi. Yorum silinmiş ya da bağlantın kopmuş olabilir."
        : "Yorum gönderilemedi. Bağlantın kopmuş ya da kurgu kaldırılmış olabilir.",
    );
  }
}
