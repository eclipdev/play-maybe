"use strict";
/* Ortak yardımcılar, örnek kurgular ve tarayıcıdaki kayıt. */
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

/* Örnekler: [metin, [[seçenek, hedef]…] ya da "son", fikirler] */
function make(id, title, o) {
  const scenes = {};
  for (const k in o) {
    const [t, n, i] = o[k];
    scenes[k] = {
      id: k,
      text: t,
      end: n === "son",
      options: n === "son" ? [] : n.map(([text, to]) => ({ id: uid(), text, to: to || null })),
      ideas: (i || []).map(([text, by, n]) => ({ id: uid(), text, by, votes: fake(n) })),
      votes: {},
      log: [],
    };
  }
  return { id, title, start: Object.keys(o)[0], scenes, plan: {}, theme: "" };
}
const fake = n => Object.fromEntries(Array.from({ length: n || 0 }, (_, i) => ["ornek" + i, true]));
/* Herkesin Kurgularım'da gördüğü örnek. Okul ortamına uygun olmalı: şiddet, kumar, para hırsı yok.
   Kimlik "yedigun" eski sürümle aynı kalır; dokunulmamış eski örnek açılışta bununla değişir. */
const SEVEN = () => {
  const s = make("yedigun", "Susuz Köy", {
    a: [
      "Köyün kuyusu bir gecede kurudu. Muhtar seni çağırıyor: “Üç gün içinde su bulamazsak hasat yanar.”",
      [
        ["Kuyuya in", "b"],
        ["Derenin yolunu izle", "c"],
      ],
    ],
    b: [
      "Kuyunun dibinde taştan bir kapı var. Arkasından su sesi geliyor.",
      [
        ["Kapıyı zorla", "d"],
        ["Arkadaşlarını çağır", "e"],
      ],
      [["Önce ip bağlardım", "Örnek oyuncu", 3]],
    ],
    c: [
      "Dere ormanda ikiye ayrılıyor. Bir kolun önüne dallar yığılmış.",
      [
        ["Dalları temizle", "f"],
        ["Yukarı doğru yürü", "g"],
      ],
    ],
    d: ["Kapı yerinden oynamıyor. Bileğin sızlıyor, ama ardındaki su sesi daha yakın.", [["Arkadaşlarını çağır", "e"]]],
    e: [
      "Arkadaşlarınla haritayı açıyorsunuz. Eski bir su kemeri çizilmiş, bir de orman yolu.",
      [
        ["Su kemerine git", "h"],
        ["Ormana git", "f"],
      ],
    ],
    f: [
      "Dalların altında bir kunduz yuvası çıkıyor. Suyu tutan onlar.",
      [
        ["Yuvayı koru, kanal aç", "i"],
        ["Yuvayı taşı", "j"],
      ],
      [["Köylülere sorardım", "Örnek oyuncu", 1]],
    ],
    g: [
      "Tepede terk edilmiş bir su değirmeni buluyorsun. Çarkı kırık.",
      [
        ["Çarkı onar", "k"],
        ["Köye dön", "e"],
      ],
    ],
    h: [
      "Kemerin taşlarından biri düşmüş. Yerine koymak için birkaç kişi gerekiyor.",
      [
        ["Taşı birlikte kaldırın", "l"],
        ["Köyden yardım topla", "e"],
      ],
    ],
    i: ["Su hem köye hem yuvaya yetiyor. Köylüler kanala senin adını veriyor.", "son"],
    j: ["Köye su geliyor ama kunduzlar gidiyor. Bir yıl sonra dere yeniden kuruyor.", "son"],
    k: ["Değirmen dönmeye başlıyor. Köye su ve un birlikte geliyor.", "son"],
    l: ["Taş yerine oturuyor, su kemerden köye akıyor. Kuyu yeniden doluyor.", "son"],
  });
  s.theme = "orman";
  /* Örnek sayaç: yardım eden arkadaş sayısı. Kemeri onarmak için en az üç kişi gerekir. */
  s.cn = "Yardımcı";
  s.cs = 1;
  const set = (k, t, x) =>
    Object.assign(
      s.scenes[k].options.find(o => o.text === t),
      x,
    );
  set("b", "Arkadaşlarını çağır", { d: 2 });
  set("d", "Arkadaşlarını çağır", { d: 2 });
  set("h", "Taşı birlikte kaldırın", { min: 3 });
  set("h", "Köyden yardım topla", { d: 2 });
  return s;
};
const STARTERS = [
  "Bir kasabada herkes aynı rüyayı görüyor, sen hariç.",
  "Okulun bodrumunda, haritada olmayan bir kapı buluyorsun.",
  "Babanın eski telefonuna yarının tarihiyle bir mesaj geliyor.",
];

let db = { mine: [SEVEN()], ideas: {}, me: uid() + uid(), posts: {}, seen: {}, gone: {} };
try {
  const j = JSON.parse(localStorage.getItem("playmaybe1") || localStorage.getItem("playforge2") || "null");
  if (j && Array.isArray(j.mine)) {
    if (!localStorage.getItem("playmaybe1")) {
      const o = j.mine.find(x => x.id === "yedigun");
      if (o) {
        o.id = uid();
        o.title = cut((o.title || "Örnek") + ", önceki", 60);
      }
      j.mine.unshift(SEVEN());
    }
    db = Object.assign(db, j);
  }
} catch (e) {}
db.mine.forEach(tidy);
/* Hesaptan önce yazılmış kurgular da ilk girişte hesaba gitsin; dokunulmamış örnek gitmesin. */
{
  const t = s =>
      Object.values(s.scenes)
        .map(x => x.text + x.options.map(o => o.text).join())
        .join(),
    e = t(SEVEN());
  for (const s of db.mine)
    if (!s.m && (s.id !== "yedigun" || s.room || (t(s) !== e && s.title !== "7 Days to Pay"))) s.m = Date.now();
  /* Dokunulmamış örnek her zaman güncel halinden açılır. */
  db.mine = db.mine.map(s => (s.id === "yedigun" && !s.m ? SEVEN() : s));
}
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
  const theirs = new Map(o.mine.map(s => [s.id, s])),
    mineIds = new Set(db.mine.map(s => s.id));
  db.mine = db.mine
    .filter(s => s === S || theirs.has(s.id) || !known.has(s.id))
    .map(s => (s === S || ours.has(s.id) || !theirs.has(s.id) ? s : tidy(theirs.get(s.id))));
  for (const s of o.mine) if (!mineIds.has(s.id) && !known.has(s.id)) db.mine.push(tidy(s));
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
  ai = null,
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
