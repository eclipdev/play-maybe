"use strict";
/* Hesap: Google ile girenin kurguları hesabına kaydedilir ve her cihazında açılır.
   Her kurguda m = son değişiklik, sm = sunucudaki son görülen zaman, ok = o anda eşitlenen m.
   m !== ok ise kurgu bu cihazda değişmiştir. İki cihazda birden değişmişse ikisi de saklanır. */
const Hesap = (() => {
  let busy = false,
    again = false,
    timer = 0,
    state = "";
  const btn = $("#accBtn"),
    menu = $("#accMenu"),
    hint = $("#accHint");
  const on = () => !!(Ortak.var && Ortak.user());
  const dirty = s => !!s.m && s.m !== s.ok;
  const pack = s =>
    JSON.stringify(
      s.room
        ? { id: s.id, title: s.title, room: s.room, pub: s.pub, post: s.post, team: s.team, m: s.m }
        : { ...s, base: undefined, sm: undefined, ok: undefined },
    );

  async function unpack(text, id) {
    const j = JSON.parse(text);
    if (!j.room) return tidy({ ...j, id });
    await Ortak.join2("rooms/" + j.room, db.name).catch(() => {});
    const s = await Ortak.fetchRoom(j.room);
    if (!s) return null;
    return tidy({ ...s, id, post: j.post, m: j.m, base: toFlat(s) });
  }

  async function run() {
    const C = Ortak.cloud;
    for (const id in { ...db.gone }) {
      await C.drop(id, Date.now());
      delete db.gone[id];
    }
    await Ekip.sync();
    const idx = await C.index();
    let changed = false;
    const put = async s => {
      const t = Date.now(),
        m = s.m;
      await C.put(s.id, pack(s), t);
      const c = db.mine.find(x => x.id === s.id);
      if (c) {
        c.sm = t;
        c.ok = m;
        ours.add(c.id);
      }
    };
    for (const id in idx) {
      const r = idx[id],
        l = db.mine.find(s => s.id === id);
      if (r.d) {
        if (l && !dirty(l) && l !== S) {
          db.mine = db.mine.filter(s => s !== l);
          changed = true;
        } else if (l && dirty(l)) await put(l);
        continue;
      }
      if (l && r.t === l.sm) {
        if (dirty(l)) await put(l);
        continue;
      }
      const s = await unpack(await C.doc(id), id).catch(() => null);
      if (!s) continue;
      const now = db.mine.find(x => x.id === id);
      s.sm = r.t;
      s.ok = s.m;
      if (!now) {
        db.mine.push(s);
        changed = true;
        continue;
      }
      if (dirty(now) && now.room && now.room === s.room) {
        now.sm = r.t;
        await put(now);
        continue;
      }
      if (dirty(now) && pack(now) !== pack(s)) {
        const copy = {
          ...clone(now),
          id: uid(),
          title: cut(now.title || "Adsız kurgu", 42) + ", bu cihazdaki",
          m: Date.now(),
        };
        for (const k of ["sm", "ok", "room", "pub", "base", "post", "team"]) delete copy[k];
        db.mine.push(copy);
        await put(copy);
        toast("Bir kurgu iki cihazda birden değişmiş. İki hali de listende.");
      }
      const i = db.mine.indexOf(db.mine.find(x => x.id === id)),
        open_ = S && S.id === id && !play;
      db.mine[i] = s;
      ours.add(id);
      changed = true;
      if (open_) {
        const was = at;
        openStory(s, {});
        if (S.scenes[was] && was !== at) goTo(was, { focus: false, snap: true });
      }
    }
    for (const s of [...db.mine]) if (s.m && !idx[s.id] && !db.gone[s.id]) await put(s);
    saveNow();
    ours.clear();
    if (changed && !S && page !== "kurgu") {
      const y = scrollY;
      home();
      scrollTo(0, y);
    }
  }
  async function sync() {
    if (!on()) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    state = "Eşitleniyor…";
    draw();
    try {
      await run();
      state = "Kurguların hesabına kaydedildi.";
    } catch (e) {
      state = "Bağlantı yok. Bağlanınca eşitlenecek.";
      clearTimeout(timer);
      timer = setTimeout(sync, 20000);
    }
    busy = false;
    draw();
    if (again) {
      again = false;
      later();
    }
  }
  function later() {
    if (!on()) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 2500);
  }

  function show(v) {
    menu.classList.toggle("in", v);
    menu.inert = !v;
    btn.setAttribute("aria-expanded", v);
  }
  function draw() {
    if (S) return;
    const u = Ortak.var && Ortak.user();
    if (typeof Sosyal !== "undefined") Sosyal.refresh();
    btn.hidden = !Ortak.canGoogle && !u;
    btn.classList.toggle("in", !!u);
    const name = u && (db.name || u.name || u.email || "?");
    btn.innerHTML = u ? `<span class="av">${first(name)}</span><span class="an">${esc(name)}</span>` : "Giriş yap";
    btn.setAttribute("aria-label", u ? "Hesap: " + name : "Giriş yap");
    hint.hidden = !Ortak.canGoogle || !!u;
    if (!hint.hidden && !hint.firstChild)
      hint.innerHTML =
        'Yalnızca bu cihazda duruyorlar. <button class="lnk" type="button" id="hintIn">Giriş yaparsan</button> telefonunda da açılır.';
    if (u && typeof adminDenetle === "function") adminDenetle(u.email, draw);
    if (u)
      menu.innerHTML = `<p><b>${esc(name)}</b><small>${esc(u.email)}</small><small id="accSt">${esc(state)}</small></p>${isAdmin() ? `<button type="button" role="menuitem" data-h="yon">Yönetim paneli</button><button type="button" role="menuitem" data-h="say">Kullanım sayıları</button><button type="button" role="menuitem" data-h="flag">Bildirilenler</button>` : ""}<button type="button" role="menuitem" data-h="pro">Profilim</button><button type="button" role="menuitem" data-h="bil">Bildirimler</button><button type="button" role="menuitem" data-h="ad">Adını değiştir</button><button type="button" role="menuitem" data-h="cik">Çıkış yap</button><button type="button" role="menuitem" data-h="sil">Hesabımı sil</button>`;
  }

  const G =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  function askIn() {
    Ortak.preload();
    dlg.innerHTML = `<h2 id="dlgT">Kurguların her cihazında açılsın</h2><p class="sub">Yazdıkların hesabına kaydedilir. Girmeden de yazmaya devam edebilirsin.</p><button class="gbtn" type="button" id="gIn">${G}Google ile devam et</button><p class="err" id="gE" role="status"></p><p class="sub" style="font-size:14px">Devam edersen <a href="gizlilik.html" target="_blank" rel="noopener" style="color:inherit">gizlilik metnini ve topluluk kurallarını</a> kabul etmiş olursun.</p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button></div>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    $("#gIn").onclick = async e => {
      const b = e.currentTarget;
      b.disabled = true;
      $("#gE").textContent = "";
      try {
        const g = await Ortak.googleIn();
        if (!db.name && g.name) db.name = [...g.name.trim().split(/\s+/)[0]].slice(0, 24).join("");
        dlg.close();
        state = "Eşitleniyor…";
        draw();
        db.me = await Ortak.cloud.me(db.me).catch(() => db.me);
        for (const s of db.mine) if (s.room) await Ortak.carry("rooms/" + s.room, db.name).catch(() => {});
        await Ekip.carry();
        saveNow();
        await sync();
        toast(`Hoş geldin${db.name ? ", " + db.name : ""}. Kurguların hesabında.`);
      } catch (x) {
        b.disabled = false;
        const c = (x && x.code) || "";
        const t = /popup-closed|cancelled-popup/.test(c)
          ? ""
          : /popup-blocked/.test(c)
            ? "Tarayıcı giriş penceresini engelledi. Pencereye izin verip yeniden dene."
            : /operation-not-allowed|unauthorized-domain/.test(c)
              ? "Google girişi henüz açılmadı. Girmeden yazmaya devam edebilirsin."
              : "Giriş yapılamadı. Instagram ya da WhatsApp içinden açtıysan sayfayı Chrome ya da Safari'de aç.";
        if ($("#gE")) $("#gE").textContent = t;
      }
    };
    dlg.showModal();
  }
  function confirm_(title, text, label, fn) {
    dlg.innerHTML = `<h2 id="dlgT">${title}</h2><p class="sub">${text}</p><p class="err" id="cE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="button" id="cOk">${label}</button></div>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    $("#cOk").onclick = async e => {
      const b = e.currentTarget;
      b.disabled = true;
      b.textContent = "Bekle…";
      try {
        await fn();
        dlg.close();
      } catch (x) {
        b.disabled = false;
        b.textContent = label;
        $("#cE").textContent =
          x && x.message === "baska-hesap"
            ? "Başka bir hesap seçtin. Silmek istediğin hesabı seç."
            : "Olmadı. Bağlantını kontrol edip yeniden dene.";
      }
    };
    dlg.showModal();
  }
  function clean() {
    db.mine = [];
    known.clear();
    localStorage.removeItem("playmaybe1");
    db.name = "";
    db.me = uid() + uid();
    db.gone = {};
    db.posts = {};
    db.ideas = {};
    Ekip.clear();
    sweep();
    saveNow();
    home();
  }
  function out() {
    confirm_(
      "Çıkış yapılsın mı?",
      "Kurguların hesabında kalır, bu cihazdan kaldırılır. Yeniden girince geri gelir.",
      "Çıkış yap",
      async () => {
        while (busy) await new Promise(r => setTimeout(r, 200));
        await run();
        Ortak.signOut();
        state = "";
        clean();
        toast("Çıkış yapıldı.");
      },
    );
  }
  function remove() {
    confirm_(
      "Hesabın silinsin mi?",
      "Hesabın, yalnızca senin yazdığın kurgular ve toplulukta açtıkların kalıcı olarak silinir. Birlikte yazdıkların ve mesajların ekibinde, yorumların yazdığın kurgularda kalır. Bu işlem geri alınamaz. Emin olmak için Google hesabını bir kez daha seçeceksin.",
      "Kalıcı olarak sil",
      async () => {
        while (busy) await new Promise(r => setTimeout(r, 200));
        await Ortak.googleIn(await Ortak.uid());
        for (const s of db.mine)
          if (s.room) {
            if (s.post) await Ortak.unpost(s.pub).catch(() => {});
            await Ortak.quit(s);
          }
        await Ekip.leaveAll();
        await Ortak.social.dropProfile().catch(() => {});
        await Ortak.cloud.wipe();
        await Ortak.deleteAccount();
        state = "";
        clean();
        toast("Hesabın silindi.");
      },
    );
  }

  btn.onclick = e => {
    e.stopPropagation();
    if (on()) {
      Ortak.preload();
      show(!menu.classList.contains("in"));
    } else askIn();
  };
  hint.addEventListener("click", e => {
    if (e.target.id === "hintIn") askIn();
  });
  menu.onclick = async e => {
    const a = e.target.closest("[data-h]")?.dataset.h;
    if (!a) return;
    show(false);
    if (a === "cik") out();
    else if (a === "sil") remove();
    else if (a === "yon") go("#yonetim");
    else if (a === "say") go("#sayilar");
    else if (a === "flag") go("#bildirilen");
    else if (a === "pro") go("#profil");
    else if (a === "bil") go("#bildirimler");
    else if (await askName("Ekibin ve topluluk seni bu adla görür.", "Kaydet")) draw();
  };
  addEventListener(
    "pointerdown",
    e => {
      if (menu.classList.contains("in") && !e.target.closest("#accMenu,#accBtn")) show(false);
    },
    true,
  );
  addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.classList.contains("in")) {
      show(false);
      btn.focus();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) later();
  });
  addEventListener("online", () => later());
  const changed = () => {
    state = "";
    draw();
  };
  return { draw, later, sync, changed, askIn };
})();
