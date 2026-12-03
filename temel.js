"use strict";
/* Ortak yardımcılar, örnek kurgular ve tarayıcıdaki kayıt. */
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const clone = o => JSON.parse(JSON.stringify(o));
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
const SEVEN = () => {
  const s = make("yedigun", "7 Days to Pay", {
    a: ["Telefon çalıyor. “Borcunu unutmadın değil mi Tarık?” 64.000 TL için yedi günün var.", [["Dükkânı aç", "b"]]],
    b: [
      "2. gün. Yolda Jamal önünü kesiyor. “Biraz para verebilir misin?”",
      [
        ["Para ver", "c"],
        ["Verme", "d"],
      ],
      [["Dükkânda iş teklif ederdim", "Deniz", 2]],
    ],
    c: [
      "3. gün. Jamal dükkânın kapısında. “Bomba gibiyim. Biraz takılalım mı?”",
      [
        ["Takıl", "e"],
        ["İşin olduğunu söyle", "g"],
      ],
    ],
    d: ["3. gün. Jamal sana kızgın. Laf lafı açıyor, kavga çıkıyor. Jamal ortadan kayboluyor.", [["Dükkâna dön", "f"]]],
    e: [
      "4. gün. Jamal seni kuzenlerinin kumarhanesine götürüyor. Slot makinesi boş.",
      [
        ["Slot oyna", "h"],
        ["Para koyma", "g"],
      ],
    ],
    f: [
      "4. gün. Yaşlı bir teyze eşinden kalan radyoyu getiriyor. “Beş parasız kaldım” diyor.",
      [
        ["Ücretsiz tamir et", "i"],
        ["Geri çevir", null],
      ],
    ],
    h: [
      "Makaralar duruyor. Üç yedi. Borcun büyük kısmı önünde duruyor.",
      [
        ["Parayı al, çık", "j"],
        ["Bir el daha oyna", "g"],
      ],
    ],
    g: [
      "5. gün. Bir müşteri bilgisayarını bırakıyor. Borca iki gün kaldı.",
      [
        ["Tamir et", "k"],
        ["Gizlice mining yükle", "l"],
      ],
      [["Müşteriye borcumu anlatırdım", "Ece"]],
    ],
    i: [
      "5. gün. Bir müşteri bilgisayarını bırakıyor. Jamal'dan hâlâ ses yok.",
      [
        ["Tamir et", "m"],
        ["Gizlice mining yükle", "l"],
      ],
    ],
    k: ["7. gün. Telefonda tek cümle var: “Dışarı çık.” Paran yetmiyor, kaçıyorsun.", [["Çıkmaz sokağa sap", "n"]]],
    m: ["7. gün. Telefonda tek cümle var: “Dışarı çık.” Paran yetmiyor, yalnızsın.", [["Kaç", "o"]]],
    j: ["Parayı masaya koyuyorsun. Sayıyorlar ve gidiyorlar. Borç bitti.", "son"],
    l: ["Dükkâna polisler geliyor. Tutuklanıyorsun.", "son"],
    n: ["Tam köşeye sıkıştığın anda Jamal ve kuzenleri geliyor, seni oradan çıkarıyorlar.", "son"],
    o: ["Kurtuldum dediğin anda arkandan Jamal yaklaşıyor. Tek kurşun.", "son"],
  });
  /* Örnek üye dalları: aynı sahnenin iki farklı düşüncesi */
  const dal = (id, by, text, how, o, v) =>
    (s.scenes[id] = {
      id,
      text,
      how,
      by,
      end: false,
      altOf: "f",
      options: o.map(t => ({ id: uid(), text: t, to: null })),
      ideas: [],
      votes: fake(v),
      log: [],
    });
  dal(
    "f2",
    "Deniz",
    "4. gün. Teyzenin radyosunun içinden eşinin yazdığı mektuplar çıkıyor.",
    "Radyo sökülürken mektup parçaları bulunur, oyuncu onları sıraya dizer.",
    ["Mektupları oku", "Olduğu gibi geri ver"],
    2,
  );
  dal(
    "f3",
    "Ece",
    "4. gün. Teyze radyoyu bırakıyor ve gidiyor. Radyo geceleri kendi kendine açılıyor.",
    "",
    ["Frekansı takip et", "Fişini çek"],
    1,
  );
  s.theme = "gece";
  /* Örneğin parası sayılır: kumarhaneye giden yol tam 64.000 eder. */
  s.cn = "Para";
  s.cs = 10000;
  const pay = (k, t, x) =>
    Object.assign(
      s.scenes[k].options.find(o => o.text === t),
      x,
    );
  pay("b", "Para ver", { d: -2000 });
  pay("e", "Slot oyna", { d: 56000 });
  pay("g", "Tamir et", { d: 3000 });
  pay("i", "Tamir et", { d: 3000 });
  pay("h", "Parayı al, çık", { min: 64000 });
  return s;
};
const OTHERS = [
  make("vapur", "Son Vapur", {
    a: [
      "Fırtına geliyor. Adadan kalkan son vapurda tek bilet kaldı. Arkanda bir çocuk bekliyor.",
      [
        ["Bileti al", "b"],
        ["Bileti çocuğa ver", "c"],
      ],
    ],
    b: [
      "Çocuk sana bakıyor. Vapur düdük çalıyor.",
      [
        ["Bin", "d"],
        ["Onu paltonun altında sakla", "e"],
      ],
    ],
    c: [
      "Çocuk biniyor. Çay ocağının sahibi sana el sallıyor: “Gel, ısın.”",
      [
        ["İçeri gir", "f"],
        ["Kayıkla peşlerinden git", "g"],
      ],
    ],
    d: ["Karşıya geçtin. Yanındaki koltuk boş.", "son"],
    e: ["Kaptan ikinizi de görüyor. Bir şey söylemeden kapıyı kapatıyor. Karşı kıyıda çocuk elini bırakmıyor.", "son"],
    f: ["Çay ocağının ışığı sabaha kadar yanıyor. Adayı ilk kez seviyorsun.", "son"],
    g: ["Dalga kayığı çeviriyor. Vapurdan atılan halatı çocuk tutuyor.", "son"],
  }),
  make("frekans", "Kayıp Frekans", {
    a: [
      "Gece radyosunda canlı yayındasın. Arayan ses, üç yıl önce kaybolan ablana benziyor.",
      [
        ["Yayında konuş", "b"],
        ["Reklama gir", "c"],
      ],
    ],
    b: [
      "“Beni hatırladın mı?” diyor. Bütün şehir dinliyor. Müdür yayını kesmeni istiyor.",
      [
        ["Yayını kes", "d"],
        ["Nerede olduğunu sor", "e"],
      ],
    ],
    c: [
      "Reklam dönüyor ama hat hâlâ açık. Ses fısıldıyor: “Arşivdeki kasete bak.”",
      [
        ["Arşive in", "e"],
        ["Telefonu kapat", "d"],
      ],
    ],
    d: ["Işık sönüyor. Telefon bir daha çalmıyor.", "son"],
    e: [
      "Sinyal binanın içinden geliyor. Verici kulesinin kapısı aralık.",
      [
        ["Kuleye çık", "f"],
        ["Polisi ara", "g"],
      ],
    ],
    f: ["Kulede bir ahize sallanıyor. “Geç kaldın” diyor, gülerek.", "son"],
    g: ["Sabah kulede kimse bulunmuyor. Bantta yalnızca senin sesin var.", "son"],
  }),
];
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
        o.title = cut((o.title || "7 Days to Pay") + ", önceki", 60);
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
  for (const s of db.mine) if (!s.m && (s.id !== "yedigun" || s.room || t(s) !== e)) s.m = Date.now();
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
