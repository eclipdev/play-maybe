"use strict";
/* Ekipler: adı, üyeleri, ortak kurguları ve sohbeti olan kalıcı gruplar.
   Davet linki ekibin kimliğidir (#e=…). Ekipteki kurgular dışarıya kapalıdır, ekip üyeleri davetsiz açar. */
const Ekip = (() => {
  const KEY = "pm-ekip",
    fresh = {},
    trees = {};
  let list = {},
    cur = null,
    goal = null,
    last = 0;
  const load = () => {
    try {
      list = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      list = {};
    }
  };
  load();
  const store = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (e) {}
    nav();
  };
  addEventListener("storage", e => {
    if (e.key === KEY) {
      load();
      nav();
    }
  });
  const cloud = (id, name) => Ortak.user() && Ortak.cloud.team(id, name).catch(() => {});
  function keep(id, name) {
    if (list[id] === name) return;
    list[id] = name;
    store();
    cloud(id, name);
  }
  function drop(id) {
    if (!(id in list)) return;
    delete list[id];
    delete fresh[id];
    store();
    cloud(id, null);
  }
  const ids = () => Object.keys(list).sort((a, b) => list[a].localeCompare(list[b], "tr"));
  const badge = n => (n ? ` <b class="n" aria-label="${n} yeni mesaj">${n}</b>` : "");
  const sign = (id, n) => `<span class="av sq" style="--p:${tone(id)}" aria-hidden="true">${first(n)}</span>`;

  /* ---------- Menü ve liste ---------- */
  function nav() {
    const sum = Object.values(fresh).reduce((a, b) => a + b, 0);
    $('#nav [data-p="ekipler"]').hidden = !Ortak.var;
    $('#nav [data-p="ekipler"] span').innerHTML = "Ekipler" + badge(sum);
    $("#teamNav").innerHTML = ids()
      .map(
        id =>
          `<a href="#e=${esc(id)}"${page === "ekip" && teamId === id ? ' aria-current="page"' : ""}>${sign(id, list[id])}<span>${esc(list[id])}</span>${badge(fresh[id])}</a>`,
      )
      .join("");
    if (page === "ekipler" && !S) drawAll();
  }
  function drawAll() {
    const l = ids();
    $("#teamList").innerHTML = l.length
      ? `<ul class="grid">${l.map(id => `<li class="sc tm"><a class="open" href="#e=${esc(id)}">${sign(id, list[id])}<span><b>${esc(list[id])}</b>${fresh[id] ? `<em>${fresh[id]} yeni mesaj</em>` : ""}</span></a></li>`).join("")}</ul>`
      : `<div class="blank"><b>Henüz bir ekibin yok</b><p>Ekip kurunca kurgularınız, sohbetiniz ve üyeleriniz tek yerde durur. Bir kurguyu ekibe eklediğinde herkes onu davetsiz açar.</p></div>`;
  }
  function askTeam(title, sub, val, label, fn) {
    dlg.innerHTML = `<form id="tF"><h2 id="dlgT">${title}</h2><p class="sub">${sub}</p><label class="fl" for="tN">Ekibin adı</label><input class="field" id="tN" maxlength="40" autocomplete="off" value="${esc(val)}">${db.name ? "" : `<label class="fl" for="tM">Senin adın</label><input class="field" id="tM" maxlength="24" autocomplete="given-name">`}<p class="err" id="tE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">${label}</button></div></form>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    $("#tF").oninput = () => ($("#tE").textContent = "");
    $("#tF").onsubmit = async e => {
      e.preventDefault();
      const n = $("#tN").value.trim(),
        m = $("#tM");
      if (!n || (m && !m.value.trim())) {
        (n ? m : $("#tN")).focus();
        $("#tE").textContent = n ? "Adını yaz, ekibin seni tanısın." : "Ekibine bir ad ver.";
        return;
      }
      if (m) {
        db.name = m.value.trim();
        saveNow();
      }
      const b = e.target.querySelector(".main");
      b.disabled = true;
      try {
        await fn(n);
        dlg.close();
      } catch (x) {
        b.disabled = false;
        $("#tE").textContent = "Olmadı. Bağlantını kontrol edip yeniden dene.";
      }
    };
    dlg.showModal();
    $("#tN").focus();
  }
  const create = () =>
    askTeam("Ekip kur", "Arkadaşlarını sonra davet linkiyle çağırırsın.", "", "Ekibi kur", async n => {
      const id = await Ortak.team.create(n, db.name);
      say("ekipkur");
      Sohbet.read("teams/" + id, 0);
      keep(id, n);
      go("#e=" + id);
    });
  $("#teamNew").onclick = create;

  /* ---------- Ekip sayfası ---------- */
  const box = $("#teamBox");
  const put = (el, h) => {
    if (el.dataset.h === h) return;
    el.innerHTML = el.dataset.h = h;
  };
  function close() {
    if (!cur) return;
    cur.w && cur.w.close();
    cur = null;
  }
  async function open(id) {
    close();
    const c = (cur = { id, tab: "kurgu", t: null, me: null, w: null, chat: null });
    nav();
    if (!Ortak.var) {
      box.innerHTML = `<h1>Ekipler</h1><p class="sub">Ekipler web sürümünde açılır.</p>`;
      return;
    }
    box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
    try {
      c.me = await Ortak.uid();
    } catch (e) {
      if (cur === c) box.innerHTML = `<h1>Ekip açılmadı</h1><p class="sub">Bağlantını kontrol edip sayfayı yenile.</p>`;
      return;
    }
    if (cur !== c) return;
    const gone = () => {
      c.w && c.w.close();
      const had = id in list;
      drop(id);
      c.chat = null;
      box.innerHTML = had
        ? `<h1>Bu ekipte değilsin</h1><p class="sub">Ekip silinmiş ya da kurucusu seni çıkarmış olabilir. Kendi kurguların duruyor.</p>`
        : `<h1>Bu ekip açılmadı</h1><p class="sub">Link eksik olabilir ya da ekip yeni girişlere kapalıdır. Kurucusundan açmasını iste.</p>`;
    };
    c.w = Ortak.team.watch(
      id,
      t => {
        if (cur !== c) return;
        if (!t || !t.name) return gone();
        c.t = t;
        if (!t.members || !t.members[c.me]) {
          drop(id);
          invite(c);
        } else {
          keep(id, t.name);
          paint_(c);
        }
      },
      (up, no) => cur === c && no && gone(),
    );
  }
  const count_ = n => `${n} kişi`;
  function invite(c) {
    const n = Object.keys(c.t.members || {}).length;
    c.chat = null;
    box.innerHTML = `<div class="invite">${sign(c.id, c.t.name)}<h1>${esc(c.t.name)}</h1><p class="sub">Bu ekibe davet edildin. ${count_(n)} var. Katılınca ekibin kurgularını ve sohbetini görürsün.</p><button class="btn main" type="button" data-t="join">Ekibe katıl</button></div>`;
  }
  function skeleton(c) {
    box.innerHTML = `<header class="thead" id="tHead"></header>
      <div class="seg" role="group" aria-label="Bölüm"><button type="button" data-tab="kurgu">Kurgular</button><button type="button" data-tab="sohbet">Sohbet</button><button type="button" data-tab="uye">Üyeler</button></div>
      <div class="tcols"><div><section data-sec="kurgu"><div class="sech"><h2>Kurgular</h2><button class="btn ghost" type="button" data-t="pick">Var olan kurguyu ekle</button></div><ul class="grid" id="tRooms"></ul></section><section data-sec="uye"><div class="sech"><h2>Üyeler</h2></div><div id="tMem"></div></section></div><section class="tchat" data-sec="sohbet"><h2>Sohbet</h2><div class="chat"></div></section></div>`;
    c.chat = Sohbet.view(box.querySelector(".chat"), {
      base: "teams/" + c.id,
      empty: "Henüz mesaj yok. Yazdıklarını yalnızca ekip üyeleri görür.",
    });
    tab(c.tab);
  }
  function tab(t) {
    cur.tab = t;
    box.dataset.tab = t;
    box.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === t));
    if (cur.t) feed(cur);
  }
  function feed(c) {
    const l = Sohbet.sorted(c.t.chat),
      b = "teams/" + c.id;
    if (Sohbet.seen(b) === undefined) Sohbet.read(b, l.length ? l[l.length - 1].t : 0);
    c.chat.update(l, c.me, c.t.owner);
    const n = l.filter(m => m.uid !== c.me && m.t > (Sohbet.seen(b) ?? 0)).length;
    if ((fresh[c.id] || 0) !== n) {
      fresh[c.id] = n;
      nav();
    }
    box.querySelector('[data-tab="sohbet"]').innerHTML = "Sohbet" + badge(n);
  }
  const ago = t => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 2
      ? "az önce"
      : m < 60
        ? `${m} dakika önce`
        : m < 1440
          ? `${Math.round(m / 60)} saat önce`
          : new Date(t).toLocaleDateString("tr", { day: "numeric", month: "long" });
  };
  function paint_(c) {
    if (!c.chat || !c.chat.el.isConnected) skeleton(c);
    const { t, me } = c,
      own = t.owner === me,
      mem = Object.entries(t.members).sort(
        (a, b) => (b[0] === t.owner) - (a[0] === t.owner) || a[1].localeCompare(b[1], "tr"),
      ),
      rooms = Object.entries(t.rooms || {}).sort((a, b) => b[1].t - a[1].t);
    document.title = `${t.name} | Play Maybe`;
    put(
      $("#tHead"),
      `${sign(c.id, t.name)}<div><h1>${esc(t.name)}</h1><p class="sub">${count_(mem.length)}, ${rooms.length} kurgu</p></div><span class="stack">${mem
        .slice(0, 5)
        .map(([u, n]) => avatar(u, n))
        .join(
          "",
        )}</span><span class="two"><button class="btn line" type="button" data-t="link">Davet linki</button><button class="btn main" type="button" data-t="new">Yeni kurgu</button></span>`,
    );
    put(
      $("#tRooms"),
      rooms
        .map(
          ([r, x]) =>
            `<li class="sc"><button class="open" type="button" data-room="${esc(r)}"><i class="pv" data-r="${esc(r)}" data-v="${x.t}"></i><b>${esc(x.title || "Adsız kurgu")}</b><small>${x.n} sahne, ${esc(x.by)}, ${ago(x.t)}</small></button></li>`,
        )
        .join("") ||
        `<li class="blank"><b>Bu ekibin henüz kurgusu yok</b><p>“Yeni kurgu” ile birlikte başlayın ya da var olan bir kurgunu ekle.</p></li>`,
    );
    previews(c);
    put(
      $("#tMem"),
      `<ul class="crew">${mem.map(([u, n]) => `<li>${avatar(u, n)}<span>${esc(n)}${u === me ? " (sen)" : ""}<small>${u === t.owner ? "Kurucu" : "Üye"}</small></span>${own && u !== me ? `<button class="btn line" type="button" data-t="kick" data-u="${esc(u)}" aria-label="${esc(n)} adlı üyeyi çıkar">Çıkar</button>` : ""}</li>`).join("")}</ul>
      ${own ? `<label class="sw"><input type="checkbox" data-t="lock"${t.closed ? " checked" : ""}><span>Yeni kişi girmesin<small>Açıkken davet linki çalışmaz.</small></span></label>` : ""}
      ${Ortak.canGoogle && !Ortak.user() ? `<p class="sub">Üyeliğin yalnızca bu tarayıcıda duruyor. <button class="lnk" type="button" data-t="in">Giriş yaparsan</button> her cihazında açılır.</p>` : ""}
      <p class="tacts">${own ? `<button class="lnk" type="button" data-t="name">Ekibin adını değiştir</button>` : ""}${own && mem.length === 1 ? "" : `<button class="lnk" type="button" data-t="quit">Ekipten ayrıl</button>`}${own ? `<button class="lnk" type="button" data-t="kill">Ekibi sil</button>` : ""}</p>`,
    );
    feed(c);
  }
  /* Ağaç önizlemesi: kurgu bu cihazda varsa oradan, yoksa bir kez sunucudan */
  async function previews(c) {
    for (const el of box.querySelectorAll("#tRooms .pv")) {
      const r = el.dataset.r,
        k = r + el.dataset.v;
      if (el.firstChild) continue;
      let s = db.mine.find(x => x.room === r) || trees[k];
      if (!s)
        try {
          s = trees[k] = await Ortak.fetchRoom(r);
          if (!s) {
            Ortak.team.forget(c.id, r).catch(() => {});
            continue;
          }
        } catch (e) {
          continue;
        }
      if (!el.isConnected || el.firstChild) continue;
      el.dataset.tema = s.theme || "";
      el.innerHTML = thumb(s, 220, 104);
    }
  }
  box.onclick = async e => {
    const c = cur,
      r = e.target.closest("[data-room]"),
      tb = e.target.closest("button[data-tab]"),
      b = e.target.closest("button[data-t]");
    if (!c || !c.t) return;
    if (r) return go("#b=" + r.dataset.room);
    if (tb) return tab(tb.dataset.tab);
    if (!b) return;
    const a = b.dataset.t,
      u = b.dataset.u;
    if (a === "join") {
      if (!db.name && !(await askName("Ekibin seni bu adla görür.", "Ekibe katıl"))) return;
      b.disabled = true;
      try {
        const l = Sohbet.sorted(c.t.chat);
        Sohbet.read("teams/" + c.id, l.length ? l[l.length - 1].t : 0);
        await Ortak.team.join(c.id, db.name);
        say("ekipkat");
      } catch (x) {
        b.disabled = false;
        toast("Katılamadın. Bağlantını kontrol et ya da kurucudan girişleri açmasını iste.");
      }
    } else if (a === "link") {
      if (c.t.closed) toast("Ekip yeni girişlere kapalı. Üyeler bölümünden açmadan link çalışmaz.");
      else copy(linkTo("e", c.id), b);
    } else if (a === "new") {
      goal = c.id;
      go("#yaz");
      $("#startText").focus();
    } else if (a === "pick") pick(c);
    else if (a === "in") Hesap.askIn();
    else if (a === "name")
      askTeam("Ekibin adı", "Üyelerin hepsi yeni adı görür.", c.t.name, "Kaydet", n => Ortak.team.rename(c.id, n));
    else if (a === "kick")
      sure(
        `${esc(c.t.members[u])} çıkarılsın mı?`,
        "Ekibi, sohbeti ve ekibin kurgularını artık göremez. Aynı linkle geri girmesin diye yeni girişler de kapanır.",
        "Çıkar",
        () => Ortak.team.kick(c.id, u, Object.keys(c.t.rooms || {})),
      );
    else if (a === "quit")
      sure(
        "Ekipten ayrılıyor musun?",
        `Ekibin kurgularına ve sohbetine ulaşamazsın.${c.t.owner === c.me ? " Kurucu olduğun için ekip sıradaki üyeye geçer." : ""} Sahibi olduğun kurgular sende kalır.`,
        "Ayrıl",
        async () => {
          await Ortak.team.quit(c.id);
          drop(c.id);
          go("#ekipler");
        },
      );
    else if (a === "kill")
      sure(
        "Ekip silinsin mi?",
        "Ekip ve sohbeti herkes için kalıcı olarak silinir. Kurgular silinmez, yazarlarında kalır. Bu işlem geri alınamaz.",
        "Kalıcı olarak sil",
        async () => {
          await Ortak.team.destroy(c.id);
          drop(c.id);
          go("#ekipler");
        },
      );
  };
  box.onchange = async e => {
    const t = e.target;
    if (t.dataset.t !== "lock" || !cur) return;
    const on = t.checked;
    try {
      await Ortak.team.lock(cur.id, on);
      toast(on ? "Davet linki artık çalışmıyor." : "Davet linki yeniden çalışıyor.");
    } catch (x) {
      t.checked = !on;
      toast("Olmadı. Bağlantını kontrol et.");
    }
  };

  /* ---------- Kurguyu ekibe alma ---------- */
  const entry = s => ({
    title: s.title || "",
    by: db.name || "Adsız",
    n: Math.max(1, Kontrol.main(s).length),
  });
  async function add(s, id) {
    if (!s.room) await makeRoom(s);
    const t = db.mine.find(x => x.id === s.id) || s;
    if (!(await Ortak.owns(t.room))) throw new Error("sahip");
    await Ortak.team.add(id, t.room, entry(t), t.team);
    t.team = id;
    ours.add(t.id);
    saveNow();
    ours.delete(t.id);
    Hesap.later();
  }
  async function remove(s) {
    await Ortak.team.remove(s.team, s.room);
    delete s.team;
    saveNow();
  }
  const why = e =>
    toast(
      e && e.message === "sahip"
        ? "Bir kurguyu ekibe yalnızca sahibi ekleyebilir."
        : "Ekibe eklenemedi. Bağlantını kontrol edip yeniden dene.",
    );
  function pick(c) {
    const l = db.mine.filter(s => s.id !== "yedigun" && s.team !== c.id);
    dlg.innerHTML = `<h2 id="dlgT">Hangi kurguyu ekleyeceksin?</h2><p class="sub">Ekipteki herkes onu açıp yazabilir.</p><ul class="list" style="margin-top:12px">${l.map(s => `<li><button class="row" type="button" data-id="${esc(s.id)}">${thumb(s)}<span style="min-width:0"><b>${esc(s.title || "Adsız kurgu")}</b><small>${info(s)}</small></span></button></li>`).join("") || `<li class="sub" style="padding:0 12px">Eklenebilecek kurgun yok. “Yeni kurgu” ile başla.</li>`}</ul><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button></div>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    dlg.querySelector("ul").onclick = async e => {
      const b = e.target.closest("[data-id]");
      if (!b) return;
      b.disabled = true;
      try {
        await add(
          db.mine.find(s => s.id === b.dataset.id),
          c.id,
        );
        dlg.close();
        toast("Kurgu ekibe eklendi.");
      } catch (x) {
        b.disabled = false;
        dlg.close();
        why(x);
      }
    };
    dlg.showModal();
  }
  /* Ekip sayfasından "Yeni kurgu" denince, yazılan ilk kurgu doğrudan o ekipte açılır. */
  function target() {
    const el = $("#goal");
    el.hidden = !goal || !list[goal];
    if (!el.hidden)
      el.innerHTML = `${sign(goal, list[goal])}<span>Bu kurgunun ekibi: ${esc(list[goal])}</span><button class="lnk" type="button">Vazgeç</button>`;
  }
  $("#goal").onclick = e => {
    if (!e.target.closest("button")) return;
    goal = null;
    target();
  };
  async function begin(s) {
    const id = goal;
    goal = null;
    if (!id || !list[id]) return;
    try {
      await add(s, id);
      if (S && S.id === s.id) {
        link();
        setHash("#b=" + S.room, true);
      }
      toast("Kurgu ekibe eklendi. Herkes açıp yazabilir.");
    } catch (x) {
      why(x);
    }
  }
  /* Yazdıkça ekip sayfasındaki ad, sahne sayısı ve tarih güncellenir. */
  let tq = 0;
  function touch(s) {
    if (tq) return;
    tq = setTimeout(() => {
      tq = 0;
      const t = db.mine.find(x => x.id === s.id);
      if (t && t.team && t.room) Ortak.team.touch(t.team, t.room, entry(t)).catch(() => {});
    }, 6000);
  }
  /* Paylaş panelindeki bölüm */
  function section() {
    if (!Ortak.var) return "";
    const own = !S.room || (crew && crew.owner === crew.me),
      l = ids();
    if (!own)
      return S.team && list[S.team]
        ? `<h3>Ekip</h3><p class="sub">Bu kurgunun ekibi: <a href="#e=${esc(S.team)}">${esc(list[S.team])}</a></p>`
        : "";
    return `<h3>Ekip</h3>${
      l.length
        ? `<select class="field" id="inTeam" data-s="team" aria-label="Kurgunun ekibi"><option value="">Bir ekipte değil</option>${l.map(id => `<option value="${esc(id)}"${S.team === id ? " selected" : ""}>${esc(list[id])}</option>`).join("")}</select><p class="sub" style="margin-top:8px">Ekipteki herkes kurguyu davetsiz açar ve yazar.</p>`
        : `<p class="sub">Aynı kişilerle birden çok kurgu yazacaksanız bir ekip kurun.</p><button class="btn" type="button" data-s="mkteam" style="margin-top:10px">Ekip kur</button>`
    }`;
  }
  SH.addEventListener("change", async e => {
    const t = e.target,
      s = S;
    if (t.dataset.s !== "team" || !s) return;
    t.disabled = true;
    if (t.value && !db.name && !(await askName("Ekibin seni bu adla görür.", "Devam et"))) {
      drawSheet();
      return;
    }
    const v = t.value,
      fresh_ = !s.room;
    try {
      if (v) await add(s, v);
      else await remove(s);
      if (fresh_ && S && S.id === s.id && S.room) {
        link();
        setHash("#b=" + S.room, true);
      }
      toast(v ? `Kurgunun ekibi: ${list[v]}` : "Kurgu ekipten çıkarıldı. Yazarları yazmaya devam eder.");
    } catch (x) {
      why(x);
    }
    drawSheet();
  });
  SH.addEventListener("click", e => {
    if (e.target.closest('[data-s="mkteam"]')) create();
  });

  /* ---------- Hesap ve yeni mesajlar ---------- */
  async function sync() {
    if (!Ortak.user()) return;
    const c = await Ortak.cloud.teams();
    if (JSON.stringify(c) === JSON.stringify(list)) return;
    list = c;
    store();
  }
  /* Girişten önceki ekipler yeni kimliğe taşınır. */
  async function carry() {
    for (const id of ids()) {
      await Ortak.carry("teams/" + id, db.name || "Adsız").catch(() => {});
      await Ortak.cloud.team(id, list[id]).catch(() => {});
    }
    await sync().catch(() => {});
    if (page === "ekip" && !S) open(teamId);
  }
  async function leaveAll() {
    for (const id of ids()) await Ortak.team.quit(id).catch(() => {});
  }
  function clear() {
    close();
    list = {};
    for (const k in fresh) delete fresh[k];
    goal = null;
    store();
  }
  async function scan(force) {
    if (!Ortak.var || document.hidden || (!force && Date.now() - last < 60000)) return;
    last = Date.now();
    for (const id of ids()) {
      if (cur && cur.id === id) continue;
      const n = await Ortak.chat.since("teams/" + id, Sohbet.seen("teams/" + id) ?? Date.now()).catch(() => null);
      if (n !== null) fresh[id] = n;
    }
    nav();
  }
  setInterval(() => scan(), 70000);
  document.addEventListener("visibilitychange", () => {
    scan();
    if (!document.hidden && cur && cur.chat && cur.t) feed(cur);
  });
  return {
    nav,
    drawAll,
    open,
    close,
    target,
    begin,
    touch,
    section,
    sync,
    carry,
    leaveAll,
    clear,
    scan,
    name: id => list[id] || null,
    has: id => id in list,
  };
})();
