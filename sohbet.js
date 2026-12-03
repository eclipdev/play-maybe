"use strict";
/* Yazılı sohbet. Aynı görünüm iki yerde açılır: kurgunun yan panelinde ve ekip sayfasında.
   Mesajlar rooms/<oda>/chat ya da teams/<ekip>/chat altında durur. Nereye kadar okunduğu bu tarayıcıda tutulur. */
const Sohbet = (() => {
  const KEY = "pm-okundu",
    MAX = 300;
  let seen = {};
  const load = () => {
    try {
      seen = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {}
  };
  load();
  function read(base, t) {
    if ((seen[base] ?? -1) >= t) return;
    load();
    seen[base] = Math.max(seen[base] ?? 0, t);
    try {
      localStorage.setItem(KEY, JSON.stringify(seen));
    } catch (e) {}
  }
  const sorted = o =>
    Object.entries(o || {})
      .filter(([, m]) => m && typeof m.text === "string" && m.t)
      .map(([id, m]) => ({ ...m, id }))
      .sort((a, b) => a.t - b.t);
  const lastT = l => (l.length ? l[l.length - 1].t : 0);

  /* ---------- Görünüm ---------- */
  const clock = t => new Date(t).toLocaleTimeString("tr", { hour: "2-digit", minute: "2-digit" });
  const dayOf = t => new Date(t).toLocaleDateString("sv");
  function dayText(t) {
    const d = dayOf(t);
    if (d === dayOf(Date.now())) return "Bugün";
    if (d === dayOf(Date.now() - 864e5)) return "Dün";
    return new Date(t).toLocaleDateString("tr", { day: "numeric", month: "long" });
  }
  const rich = t =>
    esc(t).replace(
      /https?:\/\/[^\s<]+[^\s<.,;:!?)'"]/g,
      u => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`,
    );
  /* x: base, scene() → { id, text } ya da null, jump(sahne), label(sahne) → metin, empty */
  function view(el, x) {
    el.innerHTML = `<div class="msgs" role="log" aria-live="polite" aria-label="Mesajlar" tabindex="0"></div><form class="compose"><div class="ref" hidden></div><div class="cbox"><textarea rows="1" maxlength="500" aria-label="Mesajın" placeholder="Mesaj yaz"></textarea><div class="ctools">${x.scene ? `<button class="btn ghost" type="button" data-c="at">${ico("sahne")}Sahneyi ekle</button>` : ""}<button class="btn main send" type="submit" aria-label="Gönder" title="Gönder">${ico("gonder")}</button></div></div></form>`;
    const box = el.firstChild,
      form = el.lastChild,
      ta = form.querySelector("textarea"),
      ref = form.querySelector(".ref");
    let list = [],
      me = null,
      owner = null,
      at = null,
      sig = null,
      busy = false;
    const shown = () => el.isConnected && el.offsetParent !== null && !document.hidden;
    function setRef(s) {
      at = s;
      ref.hidden = !s;
      ref.innerHTML = s
        ? `<span>${esc(cut(s.text || "Boş sahne", 60))}</span><button class="x" type="button" data-c="off" aria-label="Sahneyi kaldır">${X}</button>`
        : "";
    }
    function paint_() {
      const end = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      let h = "",
        p = null;
      for (const m of list) {
        const nd = !p || dayOf(p.t) !== dayOf(m.t),
          join = !nd && p.uid === m.uid && m.t - p.t < 300000 && !m.at;
        if (nd) h += `<p class="cday"><span>${dayText(m.t)}</span></p>`;
        const l = m.at && x.label ? x.label(m.at) : null;
        h += `<div class="msg${join ? " join" : ""}" data-m="${esc(m.id)}">${join ? "" : avatar(m.uid, m.by)}<div>${join ? "" : `<b>${esc(m.by)}</b> <time>${clock(m.t)}</time>`}${l ? `<button class="chip" type="button" data-c="jump" data-at="${esc(m.at)}">${ico("sahne")}<span>${esc(cut(l, 56))}</span></button>` : ""}<p>${rich(m.text)}</p></div>${m.uid === me || owner === me ? `<button class="lnk" type="button" data-c="del" aria-label="Mesajı sil">Sil</button>` : ""}</div>`;
        p = m;
      }
      box.innerHTML = h || `<p class="cempty">${x.empty}</p>`;
      if (end || (p && p.uid === me)) box.scrollTop = box.scrollHeight;
    }
    function update(l, me_, owner_) {
      const s = me_ + owner_ + l.length + (l.length ? l[0].id + l[l.length - 1].id : "");
      list = l;
      me = me_;
      owner = owner_;
      if (s !== sig) {
        const firstTime = sig === null;
        sig = s;
        paint_();
        if (firstTime) box.scrollTop = box.scrollHeight;
      }
      if (shown()) read(x.base, lastT(l));
    }
    const fit = () => {
      grow(ta);
      ta.style.overflowY = ta.scrollHeight > 130 ? "auto" : "hidden";
    };
    ta.oninput = fit;
    ta.onkeydown = e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && fine) {
        e.preventDefault();
        form.requestSubmit();
      }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      e.stopPropagation();
      const text = ta.value.trim();
      if (!text || busy) {
        ta.focus();
        return;
      }
      if (!db.name && !(await askName("Ekibin mesajlarını bu adla görür.", "Gönder"))) return;
      const ref_ = at;
      busy = true;
      ta.value = "";
      fit();
      setRef(null);
      try {
        await Ortak.chat.send(
          x.base,
          { by: db.name, text, at: ref_ && ref_.id },
          list.slice(0, Math.max(0, list.length - MAX + 1)).map(m => m.id),
        );
        say("mesaj");
      } catch (err) {
        if (!ta.value) ta.value = text;
        fit();
        setRef(ref_);
        toast("Mesaj gitmedi. Bağlantını kontrol edip yeniden gönder.");
      }
      busy = false;
      if (el.isConnected && fine) ta.focus({ preventScroll: true });
    };
    el.onclick = async e => {
      const b = e.target.closest("[data-c]"),
        a = b?.dataset.c;
      if (a === "at") {
        setRef(x.scene());
        ta.focus();
      } else if (a === "off") {
        setRef(null);
        ta.focus();
      } else if (a === "jump") x.jump(b.dataset.at);
      else if (a === "del") {
        b.disabled = true;
        try {
          await Ortak.chat.drop(x.base, b.closest("[data-m]").dataset.m);
        } catch (err) {
          b.disabled = false;
          toast("Mesaj silinemedi. Bağlantını kontrol et.");
        }
      }
    };
    return { el, base: x.base, update, focus: () => ta.focus({ preventScroll: true }) };
  }

  /* ---------- Açık kurgunun sohbeti ---------- */
  let list = [],
    me = null,
    known = false,
    v = null;
  const base = () => "rooms/" + S.room;
  const isNew = m => m.uid !== me && m.t > (seen[base()] ?? 0);
  const unread = () => (S && S.room && known ? list.filter(isNew).length : 0);
  const open = () => sheet.tab === "sohbet" && !document.hidden;
  function reset() {
    list = [];
    known = false;
    v = null;
  }
  function room(t, uid_) {
    const l = sorted(t),
      was = lastT(list);
    me = uid_;
    if (known && l.length === list.length && lastT(l) === was && l[0]?.id === list[0]?.id) return;
    const first_ = !known;
    list = l;
    known = true;
    /* Sohbeti ilk kez gören için eski mesajlar okunmuş sayılır. */
    if (first_ && seen[base()] === undefined) read(base(), lastT(l));
    draw();
    if (!first_ && !open() && !play) {
      const m = l.filter(x => isNew(x) && x.t > was).pop();
      if (m)
        toast(`${m.by}: ${cut(m.text, 60)}`, "Aç", () => {
          hush();
          openSheet("sohbet");
        });
    }
    Yeni.msg(S, unread());
    if (S && !play) bar();
  }
  function draw() {
    if (sheet.tab !== "sohbet" || !S) return;
    const b = $("#sheetB");
    if (!S.room) {
      v = null;
      b.innerHTML = `<div class="cnone"><p><b>Ekibinle burada yazış</b>Kurguyu biriyle paylaşınca sohbet açılır. Mesajlar kurguyla birlikte durur.</p>${Ortak.var ? `<button class="btn main" type="button" data-s="lnk" data-k="b">Davet linkini kopyala</button>` : `<p class="sub">Sohbet web sürümünde açılır.</p>`}</div>`;
      return;
    }
    if (!v || !v.el.isConnected || v.base !== base()) {
      b.innerHTML = `<div class="chat"></div>`;
      v = view(b.firstChild, {
        base: base(),
        empty: "Henüz mesaj yok. Yazdıklarını yalnızca bu kurguyu yazanlar görür.",
        scene: () => ({ id: at, text: S.scenes[at].text }),
        label: k => S.scenes[k] && (S.scenes[k].text || "Boş sahne"),
        jump: k => {
          if (!S.scenes[k]) return;
          if (!DOCK.matches) openSheet(null);
          goTo(k, { focus: false });
        },
      });
    }
    v.update(list, me, crew && crew.owner);
    Yeni.msg(S, unread());
    bar();
  }
  document.addEventListener("visibilitychange", () => !document.hidden && draw());
  return {
    view,
    sorted,
    read,
    room,
    reset,
    draw,
    unread,
    seen: b => seen[b],
    focus: () => v && v.focus(),
  };
})();
