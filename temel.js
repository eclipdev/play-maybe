"use strict";
/* Ortak yardımcılar ve tarayıcıdaki kayıt. */
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const clone = o => JSON.parse(JSON.stringify(o));
/* Simgeler index.html içindeki çizimlerden gelir. */
const ico = n => `<svg class="ik" aria-hidden="true"><use href="#i-${n}"/></svg>`;
/* Her kişinin ve ekibin rengi kimliğinden gelir, herkeste aynı görünür. */
const TONES = ["#3f6fb5", "#7b55b3", "#a8487a", "#a5582a", "#2b7a69", "#5f6b2a", "#96433f", "#436079"];
const tone = u => TONES[[...String(u)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const first = n => esc([...String(n || "")][0]?.toLocaleUpperCase("tr") || "?");
const avatar = (u, n, c = "") => `<span class="av ${c}" style="--p:${tone(u)}" aria-hidden="true">${first(n)}</span>`;
const uid = () => "k" + Math.random().toString(36).slice(2, 9);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const X =
  '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

const STARTERS = [
  "Bir kasabada herkes aynı rüyayı görüyor, sen hariç.",
  "Okulun bodrumunda, haritada olmayan bir kapı buluyorsun.",
  "Babanın eski telefonuna yarının tarihiyle bir mesaj geliyor.",
];

let db = { mine: [], ideas: {}, me: uid() + uid(), posts: {}, seen: {}, gone: {} };
try {
  const j = JSON.parse(localStorage.getItem("playmaybe1") || localStorage.getItem("playforge2") || "null");
  if (j && Array.isArray(j.mine)) {
    db = Object.assign(db, j);
  }
} catch (e) {}
/* Eski sürümlerin herkese koyduğu örnek kurgu: dokunulmamışsa kaldırılır, düzenlenmişse sahte oyuncu fikirleri silinir.
   Tarayıcı kaydından ya da başka sekmeden geri gelmesin diye her okumada uygulanır. */
const oldSample = s => s.id === "yedigun" && !s.m && !s.room;
const fix = s => {
  tidy(s);
  for (const k in s.scenes) s.scenes[k].ideas = s.scenes[k].ideas.filter(i => i.by !== "Örnek oyuncu");
  return s;
};
db.mine = db.mine.filter(s => !oldSample(s)).map(fix);
let sv = 0,
  S = null;
/* Site iki sekmede açıksa her sekme yalnızca kendi açık kurgusunu yazar, diğerlerini kayıttaki halinden alır. */
const known = new Set(db.mine.map(s => s.id)),
  ours = new Set();
function mergeTabs() {
  let o;
  try {
    o = JSON.parse(localStorage.getItem("playmaybe1") || "null");
  } catch (e) {}
  if (!o || !Array.isArray(o.mine)) return;
  o.mine = o.mine.filter(s => !oldSample(s));
  const theirs = new Map(o.mine.map(s => [s.id, s])),
    mineIds = new Set(db.mine.map(s => s.id));
  db.mine = db.mine
    .filter(s => s === S || theirs.has(s.id) || !known.has(s.id))
    .map(s => (s === S || ours.has(s.id) || !theirs.has(s.id) ? s : fix(theirs.get(s.id))));
  for (const s of o.mine) if (!mineIds.has(s.id) && !known.has(s.id)) db.mine.push(fix(s));
  if (!db.name && o.name) db.name = o.name;
  db.posts = { ...o.posts, ...db.posts };
  db.gone = { ...o.gone, ...db.gone };
  db.mine.forEach(s => known.add(s.id));
}
let full_ = false;
const saveNow = () => {
  clearTimeout(sv);
  try {
    mergeTabs();
    localStorage.setItem("playmaybe1", JSON.stringify(db));
    db.mine.forEach(s => known.add(s.id));
    full_ = false;
  } catch (e) {
    if (!full_) {
      full_ = true;
      setTimeout(
        () => toast("Tarayıcı kaydedemiyor. Gizli pencereyi kapat ya da yer aç, yoksa yazdıkların kaybolur."),
        0,
      );
    }
  }
};
const save = () => {
  clearTimeout(sv);
  sv = setTimeout(saveNow, 200);
  if (S) {
    if (S.id !== "yedigun" && !play) {
      say("kurgu", 1);
      if (Object.keys(S.scenes).length > 4) say("sahne5", 1);
    }
    S.m = Date.now();
    Hesap.later();
    if (S.room) Ortak.push();
    if (S.team) Ekip.touch(S);
  }
};
addEventListener("pagehide", saveNow);

/* ---------- Kurgu ---------- */
let people = [],
  crew = null;
let at = null,
  tree = false,
  play = null,
  linking = null,
  sugs = [];
const opts = s => s.options.filter(o => o.text.trim());
const parentOf = id => {
  id = S.scenes[id]?.altOf || id;
  for (const s of Object.values(S.scenes)) for (const o of s.options) if (o.to === id) return { s, o };
  return null;
};
const ends = s => Kontrol.main(s).filter(x => x.end).length;
function gc() {
  const keep = new Set([S.start]),
    q = [S.start],
    add = k => {
      if (k && S.scenes[k] && !keep.has(k)) {
        keep.add(k);
        q.push(k);
      }
    };
  while (q.length) {
    const k = q.pop();
    S.scenes[k].options.forEach(o => add(o.to));
    Kontrol.alts(S, k).forEach(a => add(a.id));
  }
  let n = 0;
  for (const k in S.scenes)
    if (!keep.has(k)) {
      delete S.scenes[k];
      n++;
    }
  return n;
}
const blankScene = () => ({
  id: uid(),
  text: "",
  end: false,
  options: [
    { id: uid(), text: "", to: null },
    { id: uid(), text: "", to: null },
  ],
  ideas: [],
  votes: {},
  log: [],
});
