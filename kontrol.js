"use strict";
/* Kurgu üzerinde çalışan saf işlevler: hata kontrolü, iş planı, ekip katkısı ve dışa aktarma.
   Ekrana dokunmazlar, yapay zekâ gerektirmezler; testler/kontrol.mjs bunları dener. */
const Kontrol = (() => {
  const opts = s => s.options.filter(o => o.text.trim());
  const short = (t, n = 46) => {
    t = t.trim().replace(/\s+/g, " ");
    return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
  };

  /* Kurgunun kendisi: üyelerin önerdiği haller (altOf) hariç, baştan ulaşılan sahneler. */
  function main(st) {
    const seen = [],
      has = new Set([st.start]),
      q = [st.start];
    while (q.length) {
      const s = st.scenes[q.shift()];
      if (!s) continue;
      seen.push(s);
      for (const o of opts(s))
        if (o.to && st.scenes[o.to] && !has.has(o.to)) {
          has.add(o.to);
          q.push(o.to);
        }
    }
    return seen;
  }
  const alts = (st, id) => Object.values(st.scenes).filter(s => s.altOf === id);

  /* Cümle başı olmayan büyük harfli sözcükler: karakter ve yer adları. Kesme işaretinden sonrası ek sayılır. */
  function names(st) {
    const found = new Map();
    for (const s of main(st)) {
      const t = [s.text, s.how || "", ...opts(s).map(o => o.text.replace(/^\S+/, w => w.toLocaleLowerCase("tr")))].join(
        " . ",
      );
      for (const m of t.matchAll(/(^|[^\p{L}\p{N}])(\p{Lu}\p{Ll}{2,})/gu)) {
        const before = t.slice(0, m.index + m[1].length).replace(/[\s“”"'‘’«»(–—-]+$/u, ""),
          starts = !before || /[.!?…:]$/.test(before),
          w = m[2];
        const e = found.get(w) || { name: w, scenes: new Set(), sure: false };
        e.scenes.add(s.id);
        if (!starts) e.sure = true;
        found.set(w, e);
      }
    }
    return [...found.values()]
      .filter(e => e.sure)
      .map(e => ({ name: e.name, scenes: [...e.scenes] }))
      .sort((a, b) => b.scenes.length - a.scenes.length);
  }
  function near(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
    if (a.startsWith(b) || b.startsWith(a)) return false;
    let i = 0,
      j = 0,
      d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      if (++d > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else {
        i++;
        j++;
      }
    }
    return d + (a.length - i) + (b.length - j) === 1;
  }
  const EK = {
    gün: ["günden", "güne"],
    gece: ["geceden", "geceye"],
    hafta: ["haftadan", "haftaya"],
    bölüm: ["bölümden", "bölüme"],
    ay: ["aydan", "aya"],
    yıl: ["yıldan", "yıla"],
  };
  const when = t => {
    const m = t.match(/^\s*(\d{1,3})\.\s*(gün|gece|hafta|bölüm|ay|yıl)/iu);
    return m ? { n: +m[1], u: m[2].toLocaleLowerCase("tr") } : null;
  };

  /* Her bulgu: {key, level:"hata"|"öneri", title, text, at, fix?:{label, do, ...}} */
  function check(st) {
    const r = [],
      list = main(st),
      ids = new Set(list.map(s => s.id));
    const add = (level, key, title, text, at, fix) => r.push({ level, key, title, text, at, fix });
    const open = new Set();
    for (const s of list) {
      if (!s.text.trim()) {
        open.add(s.id);
        add("hata", "bos" + s.id, "Boş sahne", "Bu sahnenin metni yazılmamış, oyuncu buraya gelemez.", s.id);
        continue;
      }
      if (s.end) continue;
      const o = opts(s);
      if (!o.length) {
        open.add(s.id);
        add(
          "hata",
          "yok" + s.id,
          "Seçenek yok",
          `“${short(s.text)}” sahnesinde oyuncunun yapacağı bir şey yok.`,
          s.id,
          { label: "Oyun burada bitsin", do: "end" },
        );
      }
      for (const x of o)
        if (!x.to) {
          open.add(s.id);
          add(
            "hata",
            "yarim" + x.id,
            "Devamı yazılmamış",
            `“${short(x.text)}” seçilince ne olduğu belli değil.`,
            s.id,
            { label: "Devamını yaz", do: "write", option: x.id },
          );
        }
      const by = new Map();
      for (const x of o) if (x.to) by.set(x.to, [...(by.get(x.to) || []), x]);
      for (const g of by.values())
        if (g.length > 1)
          add(
            "hata",
            "ayni" + g[1].id,
            "Seçim bir şeyi değiştirmiyor",
            `${g.map(x => `“${short(x.text, 30)}”`).join(" ve ")} aynı sahneye gidiyor.`,
            s.id,
            { label: "Ayrı sahne aç", do: "split", option: g[1].id },
          );
      const a = when(s.text);
      if (a)
        for (const x of o) {
          const t = x.to && st.scenes[x.to],
            b = t && when(t.text);
          if (b && b.u === a.u && b.n < a.n)
            add(
              "hata",
              "zaman" + x.id,
              "Zaman geriye gidiyor",
              `“${short(x.text, 30)}” seçilince ${a.n}. ${EK[a.u][0]} ${b.n}. ${EK[b.u][1]} dönülüyor.`,
              t.id,
            );
        }
    }
    /* Hiçbir sona çıkmayan döngüler */
    const back = new Map(),
      good = new Set(list.filter(s => s.end || open.has(s.id)).map(s => s.id)),
      q = [...good];
    for (const s of list) for (const o of opts(s)) if (ids.has(o.to)) back.set(o.to, [...(back.get(o.to) || []), s.id]);
    while (q.length)
      for (const p of back.get(q.pop()) || [])
        if (!good.has(p)) {
          good.add(p);
          q.push(p);
        }
    const stuck = list.filter(s => !good.has(s.id));
    if (stuck.length)
      add(
        "hata",
        "dongu" + stuck[0].id,
        "Oyuncu sıkışıyor",
        `${stuck.length} sahne birbirine dönüyor ve hiçbir sona çıkmıyor.`,
        stuck[0].id,
      );
    if (st.cn) {
      const c = counter(st),
        f = x => x.toLocaleString(typeof DIL !== "undefined" ? DIL.yer : "tr");
      for (const [id, v] of c.stuck)
        add(
          "hata",
          "sayac" + id,
          "Oyuncu burada takılabilir",
          `${st.cn} ${f(v)} iken bu sahnedeki bütün seçenekler kapalı. Birini koşulsuz bırak.`,
          id,
        );
      if (c.whole)
        for (const s of list)
          for (const x of opts(s))
            if (x.min != null && !c.opened.has(x.id))
              add(
                "öneri",
                "kapali" + x.id,
                "Bu seçenek hiç açılmıyor",
                `“${short(x.text, 30)}” için en az ${f(x.min)} ${st.cn} gerekiyor ama oyuncu buraya o kadarla gelemiyor.`,
                s.id,
              );
    }
    const n = names(st),
      done = new Set();
    for (const a of n)
      for (const b of n)
        if (a !== b && !done.has(b.name) && near(a.name, b.name)) {
          done.add(a.name);
          const [keep, odd] = a.scenes.length >= b.scenes.length ? [a, b] : [b, a];
          add(
            "hata",
            "ad" + odd.name,
            "Aynı kişi iki türlü yazılmış olabilir",
            `${keep.name} ${keep.scenes.length} sahnede, ${odd.name} ${odd.scenes.length} sahnede geçiyor.`,
            odd.scenes[0],
            { label: `Hepsini ${keep.name} yap`, do: "rename", from: odd.name, to: keep.name },
          );
        }
    const E = list.filter(s => s.end);
    if (list.length > 3 && E.length === 1 && !open.size)
      add(
        "öneri",
        "tekson",
        "Tek son var",
        "Oyuncu ne seçerse seçsin aynı yerde bitiyor. İkinci bir son, seçimlere ağırlık verir.",
        E[0].id,
      );
    const one = list.filter(s => !s.end && opts(s).length === 1);
    if (one.length)
      add(
        "öneri",
        "tek",
        one.length === 1 ? "Bir sahnede tek seçenek var" : `${one.length} sahnede tek seçenek var`,
        "Oyuncu buralarda seçim yapmıyor, yalnızca ilerliyor. Bilerek yaptıysan sorun değil.",
        one[0].id,
      );
    return r;
  }

  /* Sayaçlı kurguda oyuncunun gerçekten gelebileceği her durumu dener. */
  function counter(st, cap = 4000) {
    const stuck = new Map(),
      opened = new Set(),
      seen = new Set(),
      q = [[st.start, st.cs || 0]];
    while (q.length && seen.size < cap) {
      const [id, v] = q.pop(),
        k = id + "|" + v,
        s = st.scenes[id];
      if (!s || seen.has(k)) continue;
      seen.add(k);
      if (s.end) continue;
      const o = opts(s),
        can = o.filter(x => x.min == null || v >= x.min);
      can.forEach(x => opened.add(x.id));
      if (o.length && !can.length && !stuck.has(id)) stuck.set(id, v);
      for (const x of can) if (x.to) q.push([x.to, v + (x.d || 0)]);
    }
    return { stuck, opened, whole: !q.length };
  }

  /* En kısa ve en uzun oyun, seçim sayısıyla. Döngüler en uzun yola katılmaz. */
  function stats(st) {
    const list = main(st);
    let min = Infinity,
      max = 0,
      steps = 0;
    (function walk(id, n, path) {
      if (++steps > 20000) return;
      const s = st.scenes[id];
      if (!s || path.has(id)) return;
      if (s.end) {
        min = Math.min(min, n);
        max = Math.max(max, n);
        return;
      }
      path.add(id);
      for (const o of opts(s)) if (o.to) walk(o.to, n + 1, path);
      path.delete(id);
    })(st.start, 0, new Set());
    return {
      scenes: list.length,
      ends: list.filter(s => s.end).length,
      choices: list.reduce((a, s) => a + (opts(s).length > 1 ? 1 : 0), 0),
      min: min === Infinity ? 0 : min,
      max,
    };
  }

  /* Plan kurgudan doğar: sahne eklenince iş de eklenir. Kim, bitti mi bilgisi st.plan içinde durur. */
  function tasks(st) {
    const P = st.plan || {},
      g = { "Karakterler ve yerler": [], Sahneler: [], Sonlar: [], "Diğer işler": [] };
    const put = (group, key, text, at) =>
      g[group].push({ key, text, at, who: P[key]?.who || "", done: !!P[key]?.done });
    const slug = w =>
      "c" +
      [...w]
        .map(c => c.codePointAt(0).toString(36))
        .join("")
        .slice(0, 18);
    for (const n of names(st).filter(n => n.scenes.length > 1))
      put("Karakterler ve yerler", slug(n.name), `${n.name}: görünüşü ve sesi (${n.scenes.length} sahne)`, n.scenes[0]);
    for (const s of main(st))
      if (s.text.trim()) put(s.end ? "Sonlar" : "Sahneler", "s" + s.id, short(s.text, 70), s.id);
    for (const k in P) if (P[k].text) put("Diğer işler", k, P[k].text, null);
    return Object.entries(g)
      .map(([title, items]) => ({ title, items, own: title === "Diğer işler" }))
      .filter(x => x.items.length || x.own);
  }

  function team(st) {
    const m = new Map(),
      on = new Set(main(st).map(s => s.id)),
      get = n => {
        if (!m.has(n)) m.set(n, { name: n, scenes: 0, alts: 0, ideas: 0 });
        return m.get(n);
      };
    for (const s of Object.values(st.scenes)) {
      if (s.by) {
        if (on.has(s.id)) get(s.by).scenes++;
        else if (s.altOf) get(s.by).alts++;
      }
      for (const o of s.options) if (o.by) get(o.by).ideas++;
    }
    return [...m.values()].sort((a, b) => b.scenes + b.ideas + b.alts - a.scenes - a.ideas - a.alts);
  }

  /* ---------- Dışa aktarma ---------- */
  const order = st => {
    const m = main(st),
      no = new Map(m.map((s, i) => [s.id, i + 1]));
    return { m, no };
  };
  const effect = (st, o) =>
    st.cn
      ? [o.d ? `${st.cn} ${o.d > 0 ? "+" : ""}${o.d}` : "", o.min != null ? `en az ${o.min} ${st.cn}` : ""]
          .filter(Boolean)
          .join(", ")
      : "";
  const more = (st, o, d, m) =>
    st.cn ? { ...(o.d ? { [d]: o.d } : {}), ...(o.min != null ? { [m]: o.min } : {}) } : {};
  function doc(st) {
    /* Belge arayüz dilinde çıkar; kullanıcının yazdıkları olduğu gibi kalır. */
    const T = x => (typeof DIL === "undefined" ? x : DIL.cevir(x));
    const { m, no } = order(st),
      k = stats(st),
      n = names(st).filter(x => x.scenes.length > 1);
    return (
      `# ${st.title || T("Adsız kurgu")}\n\n${T(`${k.scenes} sahne, ${k.ends} son. En kısa oyun ${k.min}, en uzun oyun ${k.max} seçim.`)}\n` +
      (n.length
        ? `\n## ${T("Karakterler ve yerler")}\n\n${n.map(x => `- ${x.name}: ${x.scenes.map(i => T("Sahne") + " " + no.get(i)).join(", ")}`).join("\n")}\n`
        : "") +
      `\n## ${T("Sahneler")}\n\n` +
      m
        .map(
          s =>
            `### ${T("Sahne")} ${no.get(s.id)}${s.end ? " " + T("(son)") : ""}\n\n${s.text.trim() || T("(boş)")}\n` +
            (s.how ? `\n${T("Oynanış")}: ${s.how.trim()}\n` : "") +
            (s.by ? `\n${T("Yazan")}: ${s.by}\n` : "") +
            (opts(s).length
              ? "\n" +
                opts(s)
                  .map(
                    o =>
                      `- ${o.text.trim()} → ${o.to && no.has(o.to) ? T("Sahne") + " " + no.get(o.to) : T("yazılmadı")}${effect(st, o) && ` (${effect(st, o)})`}`,
                  )
                  .join("\n") +
                "\n"
              : ""),
        )
        .join("\n") +
      `\n## ${T("İş planı")}\n` +
      tasks(st)
        .filter(g => g.items.length)
        .map(
          g =>
            `\n### ${T(g.title)}\n\n${g.items.map(i => `- [${i.done ? "x" : " "}] ${i.text}${i.who ? ` (${i.who})` : ""}`).join("\n")}\n`,
        )
        .join("")
    );
  }
  /* Harlowe'da sayaç $sayac değişkenidir: koşul (if:), değişim (set:) ile yazılır. */
  function twee(st) {
    const link = o => {
      const a =
        st.cn && o.d
          ? `(link: "${o.text.trim().replace(/["\\]/g, "'")}")[(set: $sayac to it + ${o.d})(go-to: "${p(o.to)}")]`
          : `[[${safe(o.text)}->${p(o.to)}]]`;
      return st.cn && o.min != null ? `(if: $sayac >= ${o.min})[${a}]` : a;
    };
    const { m, no } = order(st),
      p = id => "Sahne " + no.get(id),
      safe = t =>
        t
          .replace(/([\[\]|\\])/g, "\\$1")
          .replace(/->|<-/g, " ")
          .trim();
    const hex = () =>
      "00000000-0000-4000-8000-000000000000".replace(/0/g, () =>
        Math.floor(Math.random() * 16)
          .toString(16)
          .toUpperCase(),
      );
    return (
      `:: StoryTitle\n${st.title || "Adsız kurgu"}\n\n:: StoryData\n${JSON.stringify({ ifid: hex(), format: "Harlowe", "format-version": "3.3.9", start: p(st.start) }, null, 2)}\n\n` +
      (st.cn ? `:: Kurulum [startup]\n(set: $sayac to ${st.cs || 0})\n\n` : "") +
      m
        .map(
          s =>
            `:: ${p(s.id)}${s.end ? " [son]" : ""}\n${st.cn ? `${st.cn}: (print: $sayac)\n\n` : ""}${s.text.replace(/^::/gm, " ::").trim()}\n` +
            opts(s)
              .filter(o => no.has(o.to))
              .map(o => "\n" + link(o))
              .join(""),
        )
        .join("\n\n") +
      "\n"
    );
  }
  function data(st) {
    const { m, no } = order(st),
      id = x => "scene_" + no.get(x);
    return {
      title: st.title || "",
      start: id(st.start),
      ...(st.cn ? { counter: { name: st.cn, start: st.cs || 0 } } : {}),
      scenes: m.map(s => ({
        id: id(s.id),
        text: s.text.trim(),
        gameplay: (s.how || "").trim(),
        isEnding: !!s.end,
        choices: opts(s).map(o => ({
          text: o.text.trim(),
          next: no.has(o.to) ? id(o.to) : null,
          ...more(st, o, "change", "requires"),
        })),
      })),
    };
  }
  /* Yapay zekâya verilecek kısa hali: gerçek sahne kimlikleriyle */
  const compact = (st, ids) =>
    JSON.stringify({
      title: st.title || "",
      start: st.start,
      ...(st.cn ? { sayac: { ad: st.cn, baslangic: st.cs || 0 } } : {}),
      scenes: (ids ? ids.map(i => st.scenes[i]) : main(st)).map(s => ({
        id: s.id,
        text: s.text,
        ...(s.how ? { oynanis: s.how } : {}),
        ...(s.by ? { yazan: s.by } : {}),
        ...(s.end ? { end: true } : {}),
        options: opts(s).map(o => ({ text: o.text, to: o.to, ...more(st, o, "degisim", "enAz") })),
      })),
    });

  return { opts, short, main, alts, names, check, stats, counter, tasks, team, doc, twee, data, compact };
})();
if (typeof module !== "undefined") module.exports = Kontrol;
