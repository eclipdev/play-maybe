"use strict";
/* ---------- Birlikte yazma ---------- */
let composing = false;
addEventListener("compositionstart", () => (composing = true));
addEventListener("compositionend", () => (composing = false));
let nt = 0;
function net(up) {
  clearTimeout(nt);
  if (up) $("#net").hidden = true;
  else nt = setTimeout(() => ($("#net").hidden = false), 2500);
}
function faces() {
  $("#people").innerHTML = people
    .filter(p => !Ses.has(p.uid))
    .slice(0, 4)
    .map(
      p =>
        `<span style="--p:${tone(p.uid)}" role="img" title="${esc(p.name)}" aria-label="${esc(p.name)} burada">${first(p.name)}</span>`,
    )
    .join("");
}
const save_ = () => {
  clearTimeout(sv);
  sv = setTimeout(saveNow, 200);
};
function link() {
  const id = S.room;
  Ortak.connect({
    id,
    pub: S.pub,
    seed: S.base,
    at,
    name: () => db.name || "Adsız",
    get: () => S,
    writing: () => penAt(),
    ses: t => Ses.update(t),
    chat: (t, me) => Sohbet.room(t, me),
    base: f => {
      S.base = f;
      save_();
    },
    set: applyRemote,
    list: l => {
      if (JSON.stringify(l) === JSON.stringify(people)) return;
      people = l;
      faces();
      marks();
    },
    crew: c => {
      if (JSON.stringify(c) === JSON.stringify(crew)) return;
      crew = c;
      if ((S.team || null) !== c.team) {
        if (c.team) S.team = c.team;
        else delete S.team;
        save_();
      }
      if (sheet.tab === "paylas" || sheet.tab === "sohbet") drawSheet();
    },
    state: (up, gone) => {
      if (S?.room !== id) return;
      net(up || gone);
      if (gone) {
        Ses.stop(true);
        Ortak.leave();
        people = [];
        faces();
        toast("Bu kurguya artık ulaşılamıyor. Sendeki kopya duruyor.", "Kendi kurgum yap", detach);
      }
    },
    idea: i => {
      const s = S.scenes[i.scene];
      if (!s || typeof i.text !== "string") return false;
      if (!s.ideas.some(x => x.id === i.id)) {
        s.ideas.push({ id: i.id, text: i.text, by: i.by || "Bir oyuncu", votes: {} });
        save();
        if (!play) {
          repaint(i.scene);
          marks();
          relayout({ follow: true });
        }
        Yeni.tell();
      }
      return true;
    },
  });
}
/* Sekme üç dakika arkada kalırsa canlı bağlantı bırakılır, öne gelince yeniden kurulur. */
let nap = 0,
  slept = false;
const live = () => S && S.room && !(play && play.other);
document.addEventListener("visibilitychange", () => {
  clearTimeout(nap);
  if (document.hidden) {
    if (live())
      nap = setTimeout(() => {
        if (live() && !Ses.on) {
          Ortak.leave();
          slept = true;
        }
      }, 180000);
  } else if (slept) {
    slept = false;
    if (live()) link();
  }
});
/* Yazı kilidi: biri sahne metnini yazarken öbürleri aynı metne giremez, kimsenin cümlesi silinmez.
   45 saniye tuşa basmayan kalemi bırakmış sayılır. */
let pen = null,
  penSaid = null,
  penT = 0;
const penAt = () => (pen && Date.now() - pen.t < 45000 ? pen.id : null);
const writer = id => (penAt() === id ? null : people.find(p => p.w === id));
function penTell() {
  clearTimeout(penT);
  penT = setTimeout(() => {
    const p = penAt();
    if (p === penSaid || !S || !S.room) return;
    penSaid = p;
    Ortak.here();
  }, 120);
}
function penTouch(id) {
  const was = penAt();
  pen = { id, t: Date.now() };
  if (was !== id) penTell();
}
$("#world").addEventListener("focusin", e => {
  const t = e.target,
    id = t.closest(".card")?.dataset.id;
  if (play || t.tagName !== "TEXTAREA" || !t.classList.contains("text")) return;
  const w = writer(id);
  if (w) toast(`${w.name} bu metni yazıyor. Bitirince sana açılır.`);
  else penTouch(id);
});
$("#world").addEventListener("focusout", e => {
  if (!e.target.classList.contains("text")) return;
  setTimeout(() => {
    if (document.activeElement?.classList.contains("text")) return;
    pen = null;
    penTell();
  }, 0);
});
setInterval(() => pen && !penAt() && penTell(), 5000);
function repaint(k) {
  const c = cards.get(k),
    a = document.activeElement,
    inn = c.full.contains(a);
  if (inn && composing) {
    setTimeout(() => S && S.scenes[k] && cards.has(k) && repaint(k), 400);
    return;
  }
  const id = inn && a.id,
    sel = inn && "selectionStart" in a ? [a.selectionStart, a.selectionEnd] : null,
    val = inn && a.tagName === "INPUT" ? a.value : null;
  paint(k);
  const n = id && document.getElementById(id);
  if (n) {
    if (val !== null) n.value = val;
    n.focus({ preventScroll: true });
    if (sel) n.setSelectionRange(...sel);
  }
}
function applyRemote(f) {
  if (!S) return;
  const was = {};
  for (const k in S.scenes) was[k] = JSON.stringify(S.scenes[k]);
  const old = S;
  swap(f);
  if (!S.scenes[S.start]) {
    const i = db.mine.indexOf(S);
    if (i >= 0) db.mine[i] = old;
    S = old;
    return;
  }
  gc();
  if (document.activeElement !== $("#title")) $("#title").value = S.title;
  let lost = false;
  if (!S.scenes[at]) {
    at = S.start;
    lost = true;
  }
  if (play && !play.path.every(k => S.scenes[k])) {
    play.path = [S.start];
    play.vals = [S.cs || 0];
    at = S.start;
    lost = true;
  }
  if (linking && (!S.scenes[linking.empty] || !S.scenes[linking.s]?.options.some(o => o.id === linking.o))) {
    linking = null;
    lost = true;
  }
  if (lost) tree = false;
  sync();
  for (const k in S.scenes)
    if (k in was && (was[k] !== JSON.stringify(S.scenes[k]) || cards.get(k).label !== parentOf(k)?.o.text)) repaint(k);
  if (lost) {
    paint(at);
    toast("Bulunduğun sahneyi ekipten biri kaldırdı.");
  }
  marks();
  relayout(lost ? {} : { follow: true });
  drawSheet();
  clearTimeout(sv);
  sv = setTimeout(saveNow, 200);
}

const dlg = $("#dlg");
dlg.addEventListener("click", e => {
  if (e.target === dlg) dlg.close();
});
function askName(sub, label) {
  return new Promise(ok => {
    let name = null;
    dlg.innerHTML = `<form id="nameForm"><h2 id="dlgT">Adın ne?</h2><p class="sub">${esc(sub)}</p><input class="field" id="nameIn" maxlength="24" autocomplete="given-name" aria-labelledby="dlgT" value="${esc(db.name || "")}"><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">${esc(label)}</button></div></form>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    $("#nameForm").onsubmit = e => {
      e.preventDefault();
      const v = $("#nameIn").value.trim();
      if (!v) {
        $("#nameIn").focus();
        return;
      }
      name = db.name = v;
      saveNow();
      dlg.close();
    };
    dlg.addEventListener("close", () => ok(name), { once: true });
    dlg.showModal();
    $("#nameIn").focus();
  });
}
const linkTo = (k, v) => location.origin + location.pathname + "#" + k + "=" + v;
$("#shareBtn").onclick = () => openSheet(sheet.tab === "paylas" ? null : "paylas");
