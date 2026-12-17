"use strict";
/* ---------- Üye dalları ---------- */
const groupOf = id => {
  const m = S.scenes[id].altOf || id;
  return [S.scenes[m], ...Kontrol.alts(S, m)];
};
const who = (s, i) => {
  if (!s.by) return i ? `${i + 1}. dal` : "İlk dal";
  const k = groupOf(s.id)
    .filter(x => x.by === s.by)
    .indexOf(s);
  return k > 0 ? `${s.by} ${k + 1}` : s.by;
};
function branches(s) {
  const g = groupOf(s.id);
  if (g.length < 2) return "";
  const n = count(s.votes),
    mine = !!s.votes[db.me],
    m = g[0];
  return `<div class="halls" role="group" aria-label="Bu sahnenin dalları">${g.map((x, i) => `<button type="button" data-a="hal" data-h="${x.id}" aria-pressed="${x === s}">${esc(who(x, i))}${count(x.votes) ? ` <b>${count(x.votes)}</b>` : ""}${x === m ? " <small>kurguda</small>" : ""}</button>`).join("")}</div>
  <div class="foot halacts"><button class="btn" type="button" data-a="vote" aria-pressed="${mine}">${mine ? "Oy verdin" : "Bu olsun"}${n ? ` (${n})` : ""}</button>${s.altOf ? `<button class="btn" type="button" data-a="adopt">Kurguya al</button>` : ""}<button class="btn" type="button" data-a="compare">Dalları karşılaştır</button></div>${m.review ? `<div class="review">${esc(m.review).replace(/\n/g, "<br>")}</div>` : ""}`;
}
const extra = { how: new Set(), more: new Set(), log: new Set() };
const howBox = s =>
  s.how || extra.how.has(s.id)
    ? `<label class="howl" for="h-${s.id}">Oynanış</label><textarea class="how" rows="1" maxlength="400" id="h-${s.id}" placeholder="Oyuncu burada ne yapıyor? Nerede, neyle, önünde ne engel var?">${esc(s.how || "")}</textarea>`
    : "";
function cardMore(s) {
  const b = [`<button class="btn" type="button" data-a="branch">Kendi dalını aç</button>`];
  if (!extra.more.has(s.id)) b.push(`<button class="btn" type="button" data-a="more">Daha fazla</button>`);
  else {
    if (!s.how && !extra.how.has(s.id)) b.push(`<button class="btn" type="button" data-a="how">Oynanış ekle</button>`);
    b.push(
      `<button class="btn" type="button" data-a="log"${s.log.length ? "" : " disabled"}>${s.log.length ? `Önceki halleri (${s.log.length})` : "Önceki hali yok"}</button>`,
    );
    if (!s.end)
      b.push(
        `<button class="btn" type="button" data-a="sayac">${S.cn ? `Sayaç: ${esc(S.cn)}` : "Sayaç ekle"}</button>`,
      );
    if (s.altOf) b.push(`<button class="btn" type="button" data-a="delbranch">Bu dalı sil</button>`);
  }
  return `<span class="morew">${b.join("")}</span>`;
}
const day = t =>
  new Date(t).toLocaleString(DIL.yer, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const history_ = s =>
  extra.log.has(s.id) && s.log.length
    ? `<div class="log">${[...s.log]
        .reverse()
        .map(
          l =>
            `<div><p>${esc(l.text)}</p><small>${esc(l.by || "Adsız")}, ${day(l.t)}</small><span><button class="lnk" type="button" data-a="restore" data-l="${l.id}">Geri getir</button> <button class="lnk" type="button" data-a="logbranch" data-l="${l.id}">Dal olarak aç</button></span></div>`,
        )
        .join("")}</div>`
    : "";
function redo(id, o = {}) {
  sync();
  for (const x of groupOf(id)) paint(x.id);
  marks();
  relayout({ keep: true, ...o });
  drawSheet();
}
function newBranch(id, text, by) {
  const m = S.scenes[id].altOf || id,
    n = blankScene();
  n.altOf = m;
  n.text = text || "";
  if (by || db.name) n.by = by || db.name;
  S.scenes[n.id] = n;
  save();
  return n;
}
function adopt(b) {
  const old = b.altOf,
    A = S.scenes[old];
  for (const s of Object.values(S.scenes)) {
    s.options.forEach(o => {
      if (o.to === old) o.to = b.id;
    });
    if (s.altOf === old && s !== b) s.altOf = b.id;
  }
  if (S.start === old) S.start = b.id;
  delete b.altOf;
  A.altOf = b.id;
  if (A.review) {
    b.review = A.review;
    delete A.review;
  }
}
async function cardAction(a, s, btn) {
  const id = s.id;
  if (a === "sayac") cntSetup();
  else if (a === "hal") {
    if (btn.dataset.h !== id) goTo(btn.dataset.h, { focus: false });
  } else if (a === "vote") {
    if (s.votes[db.me]) delete s.votes[db.me];
    else s.votes[db.me] = true;
    save();
    redo(id);
  } else if (a === "agree") {
    const i = s.ideas.find(x => x.id === btn.closest(".idea").dataset.i);
    if (i.votes[db.me]) delete i.votes[db.me];
    else i.votes[db.me] = true;
    save();
    redo(id);
  } else if (a === "branch") {
    if (!db.name && !(await askName("Dalın bu adla görünecek.", "Dalımı aç"))) return;
    if (!S || !S.scenes[id]) return;
    const n = newBranch(id);
    sync();
    goTo(n.id, { force: true });
    toast("Bu sahneyi kendi düşündüğün gibi yaz. Öbür dal yerinde duruyor.");
  } else if (a === "adopt") {
    remember();
    adopt(s);
    gc();
    save();
    redo(id, { keep: false });
    toast(`${s.by ? s.by + " dalı" : "Bu dal"} kurguya girdi. Önceki dal yanında duruyor.`, "Geri al", revert);
  } else if (a === "delbranch") {
    remember();
    const m = s.altOf;
    delete S.scenes[id];
    gc();
    save();
    at = m;
    sync();
    goTo(m, { focus: false });
    drawSheet();
    toast("Dal silindi.", "Geri al", revert);
  } else if (a === "more") {
    extra.more.add(id);
    redo(id);
  } else if (a === "how") {
    extra.how.add(id);
    redo(id);
    $("#h-" + id)?.focus({ preventScroll: true });
  } else if (a === "log") {
    extra.log.has(id) ? extra.log.delete(id) : extra.log.add(id);
    redo(id);
  } else if (a === "restore" || a === "logbranch") {
    const l = s.log.find(x => x.id === btn.dataset.l);
    remember();
    if (a === "restore") {
      addLog(s, s.text, s.by);
      s.text = l.text;
      s.by = l.by;
      s.log = s.log.filter(x => x !== l);
      save();
      redo(id);
      toast("Önceki hali geri geldi.", "Geri al", revert);
    } else {
      const n = newBranch(id, l.text, l.by);
      sync();
      goTo(n.id, { focus: false });
      toast("Önceki hali ayrı bir dal oldu.", "Geri al", revert);
    }
  } else if (a === "compare") busy(btn, "Karşılaştırılıyor…", () => compare(id));
  else if (a === "like") {
    const p = play.post,
      on = !play.liked;
    play.liked = on;
    redoEnd();
    try {
      await Meydan.like(p.pub, on);
      if (on && p.u && Ortak.var && Ortak.user()) Ortak.social.notify(p.u, "begeni", p.pub, p.title);
    } catch (e) {
      play.liked = !on;
      redoEnd();
      toast("Gönderilemedi. Bağlantını kontrol et.");
    }
  } else if (a === "join") joinForm(play.post);
  else if (a === "report") {
    try {
      await Meydan.report(play.post.pub);
      toast("Bildirimin alındı. Teşekkürler.");
    } catch (e) {
      toast("Bunu daha önce bildirmiş olabilirsin.");
    }
  }
}
async function compare(id) {
  const st = S,
    g = groupOf(id),
    m = g[0];
  const r = await askAI(
    `Bir oyun ekibi aynı sahne için farklı dallar yazdı. Dalları tarafsızca değerlendir. Kazanan seçme, kararı ekip verecek. ${RULE}
Buraya kadar olanlar: """${pathTo(m.id) || "(oyunun başı)"}"""
Kurgunun tamamı: ${Kontrol.compact(S)}
Karşılaştırılacak dallar: ${JSON.stringify(g.map((x, i) => ({ dal: who(x, i), text: x.text, oynanis: x.how || "", options: opts(x).map(o => o.text) })))}
Yalnızca JSON: {"dallar":[{"dal":"ad","guclu":"en çok 12 kelime","risk":"en çok 12 kelime"}],"celiski":"kurgunun geri kalanıyla çelişen dal varsa hangisi ve neden, yoksa boş","soru":"ekibin karar vermeden önce yanıtlaması gereken tek kısa soru"}`,
    { json: true },
  );
  if (S !== st && S?.id !== st.id) return;
  const t = S.scenes[m.id];
  if (!t) return;
  t.review = [
    ...(r.dallar || []).slice(0, 6).map(d => `${s1(d.dal, 24)}: ${s1(d.guclu, 140)} Riski: ${s1(d.risk, 140)}`),
    r.celiski ? `Çelişki: ${s1(r.celiski, 240)}` : "",
    r.soru ? `Ekibe soru: ${s1(r.soru, 200)}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1500);
  if (!t.review) throw { code: "invalid_json" };
  save();
  redo(m.id);
}

/* Kim neyi değiştirdi: başkasının yazdığı ya da on dakikadan eski bir metin değişince önceki hali saklanır. */
let ed = null;
function addLog(s, text, by) {
  if (!text.trim()) return;
  s.log.push({ id: uid(), t: Date.now(), by: by || "", text });
  s.log.sort((a, b) => a.t - b.t);
  while (s.log.length > 6) s.log.shift();
}
function keepLog() {
  if (!ed) return;
  const e = ed;
  ed = null;
  const s = S && S.scenes[e.id];
  if (!s || !e.v.trim() || s.text === e.v || !s.text.trim()) return;
  const l = s.log[s.log.length - 1];
  if ((e.by || "") !== (db.name || "") || !l || Date.now() - l.t > 6e5) {
    addLog(s, e.v, e.by);
    save();
  }
}
$("#world").addEventListener("focusin", e => {
  const id = e.target.closest(".card")?.dataset.id;
  if (e.target.classList.contains("text") && e.target.tagName === "TEXTAREA" && (!ed || ed.id !== id)) {
    keepLog();
    const s = S.scenes[id];
    ed = { id, v: s.text, by: s.by };
  }
});
$("#world").addEventListener("focusout", e => {
  if (e.target.classList.contains("text"))
    setTimeout(() => {
      if (!document.activeElement?.classList.contains("text")) keepLog();
    }, 0);
});
