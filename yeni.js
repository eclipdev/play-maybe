"use strict";
/* "Yeni" işaretleri: kurgularına gelen yorum, katılma isteği ve oyuncu fikirleri.
   Hangilerinin görüldüğü yalnızca bu tarayıcıda durur. Sunucudan içerik değil, anahtarlar sorulur. */
const Yeni = (() => {
  const KEY = "pm-yeni",
    KINDS = { talk: "yorum", join: "katılma isteği", idea: "fikir" },
    raw = {},
    msgs = {};
  let seen = {},
    busy = false,
    last = 0;
  try {
    seen = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {}
  const put = () => {
    for (const id in seen) if (!db.mine.some(s => s.id === id)) delete seen[id];
    try {
      localStorage.setItem(KEY, JSON.stringify(seen));
    } catch (e) {}
  };
  const old = (s, k) => (seen[s.id] && seen[s.id][k]) || [];
  const mineIdea = i => i.by === db.name || i.by === "Sen";
  const ideas = s =>
    Object.values(s.scenes).flatMap(c => c.ideas.filter(i => !mineIdea(i)).map(i => ({ ...i, at: c.id })));
  /* Henüz görülmemiş olanların sayısı */
  function fresh(s) {
    const r = raw[s.id] || { talk: [], join: [], idea: [] },
      n = {};
    for (const k in KINDS) {
      const all = new Set(k === "idea" ? [...r.idea, ...ideas(s).map(i => i.id)] : r[k]),
        o = new Set(old(s, k));
      n[k] = s.pub ? [...all].filter(x => !o.has(x)).length : 0;
    }
    n.msg = msgs[s.id] || 0;
    return n;
  }
  const text = n =>
    Object.entries({ ...KINDS, msg: "mesaj" })
      .filter(([k]) => n[k])
      .map(([k, t]) => `${n[k]} yeni ${t}`)
      .join(", ");
  function mark(s, k, extra = []) {
    const all = new Set([
      ...old(s, k),
      ...((raw[s.id] || {})[k] || []),
      ...(k === "idea" ? ideas(s).map(i => i.id) : []),
      ...extra,
    ]);
    (seen[s.id] = seen[s.id] || {})[k] = [...all].slice(-400);
    put();
    paintNew();
  }
  async function scan(force) {
    if (!Ortak.var || busy || document.hidden || (!force && Date.now() - last < 100000)) return;
    const l = db.mine
      .filter(s => s.pub)
      .sort((a, b) => (b.m || 0) - (a.m || 0))
      .slice(0, 10);
    if (!l.length) return;
    busy = true;
    last = Date.now();
    for (const s of l) {
      const get = p => Ortak.keys("plays/" + s.pub + "/" + p).catch(() => null);
      const b = "rooms/" + s.room,
        since = s.room && !(S && S.id === s.id) && Sohbet.seen(b) !== undefined;
      const [talk, join, idea, m] = await Promise.all([
          get("talk"),
          get("join"),
          get("ideas"),
          since ? Ortak.chat.since(b, Sohbet.seen(b)).catch(() => null) : null,
        ]),
        r = raw[s.id] || {};
      raw[s.id] = { talk: talk || r.talk || [], join: join || r.join || [], idea: idea || r.idea || [] };
      if (m !== null && !(S && S.id === s.id)) msgs[s.id] = m;
    }
    busy = false;
    paintNew();
  }
  function paintNew() {
    let n = 0;
    for (const s of db.mine) if (Object.values(fresh(s)).some(Boolean)) n++;
    const a = $('#nav [data-p="kurgular"]');
    a.querySelector("span").innerHTML =
      `Kurgularım${n ? ` <b class="n" aria-label="${n} kurguda yenilik var">${n}</b>` : ""}`;
    document.querySelectorAll("#mineList .open, #lastBox .open").forEach(b => {
      const s = db.mine.find(x => x.id === b.dataset.id),
        t = s ? text(fresh(s)) : "";
      let e = b.querySelector("em");
      if (!t) e?.remove();
      else {
        if (!e) b.querySelector("small").after((e = document.createElement("em")));
        e.textContent = t;
      }
    });
    const f = S && !play ? fresh(S) : null,
      k = f ? f.talk + f.join : 0,
      h = `Paylaş${k ? ` <b class="n" aria-label="${k} yenilik">${k}</b>` : ""}`;
    if ($("#shareBtn").innerHTML !== h) $("#shareBtn").innerHTML = h;
  }
  /* Kurgu açılınca yeni fikirleri söyler ve ilkine götürür. */
  let tt_ = 0;
  function tell() {
    clearTimeout(tt_);
    tt_ = setTimeout(() => {
      if (!S || play || !S.pub || dlg.open) return;
      const o = new Set(old(S, "idea")),
        l = ideas(S).filter(i => !o.has(i.id));
      if (!l.length) return;
      mark(S, "idea");
      toast(
        l.length === 1 ? `Yeni fikir: “${cut(l[0].text, 40)}”` : `Oyunculardan ${l.length} yeni fikir var.`,
        "Göster",
        () => {
          hush();
          if (S && S.scenes[l[0].at]) goTo(l[0].at, { focus: false });
        },
      );
    }, 900);
  }
  document.addEventListener("visibilitychange", () => scan());
  setInterval(() => scan(), 120000);
  /* Açık kurgunun okunmamış mesajları sohbetten gelir. */
  const msg = (s, n) => s && (msgs[s.id] = n);
  return { scan, paint: paintNew, mark, tell, fresh, msg };
})();
