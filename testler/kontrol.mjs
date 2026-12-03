// Kurgu kontrolü, plan ve dışa aktarma testleri. Çalıştır: node testler/kontrol.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import vm from "node:vm";
const K = createRequire(import.meta.url)("../kontrol.js");
const sc = (id, text, o = [], x = {}) => ({
  id,
  text,
  end: o === "son",
  options: o === "son" ? [] : o.map(([t, to], i) => ({ id: id + i, text: t, to: to || null, n: i })),
  ideas: [],
  votes: {},
  log: [],
  ...x,
});
const st = (...l) => ({
  title: "Deneme",
  start: l[0].id,
  plan: {},
  theme: "",
  scenes: Object.fromEntries(l.map(s => [s.id, s])),
});
let bad = 0;
const ok = (ad, v) => {
  if (!v) bad++;
  console.log(v ? "gecti " : "KALDI ", ad);
};
const has = (s, t) => K.check(s).some(x => x.title.startsWith(t));
ok("yarim yol", has(st(sc("a", "Basla.", [["Git"]])), "Devamı yazılmamış"));
ok("secenek yok", has(st(sc("a", "Basla.")), "Seçenek yok"));
ok(
  "ayni yere giden secim",
  has(
    st(
      sc("a", "Basla.", [
        ["Git", "b"],
        ["Kos", "b"],
      ]),
      sc("b", "Bitti.", "son"),
    ),
    "Seçim bir şeyi",
  ),
);
ok(
  "zaman geri gidiyor",
  has(st(sc("a", "5. gün. Sabah.", [["Git", "b"]]), sc("b", "3. gün. Aksam.", "son")), "Zaman geriye"),
);
ok(
  "zaman duzgun",
  !has(st(sc("a", "3. gün. Sabah.", [["Git", "b"]]), sc("b", "5. gün. Aksam.", "son")), "Zaman geriye"),
);
ok(
  "cikissiz dongu",
  has(
    st(
      sc("a", "Bir.", [
        ["Git", "b"],
        ["Dur", "c"],
      ]),
      sc("b", "Iki.", [["Don", "d"]]),
      sc("d", "Uc.", [["Don", "b"]]),
      sc("c", "Son.", "son"),
    ),
    "Oyuncu sıkışıyor",
  ),
);
ok(
  "cikisli dongu sorun degil",
  !has(
    st(
      sc("a", "Bir.", [["Git", "b"]]),
      sc("b", "Iki.", [
        ["Don", "a"],
        ["Cik", "c"],
      ]),
      sc("c", "Son.", "son"),
    ),
    "Oyuncu sıkışıyor",
  ),
);
const ad = st(
  sc("a", "Yolda Jamal duruyor.", [["Git", "b"]]),
  sc("b", "Sonra Jamal gülüyor.", [["Git", "c"]]),
  sc("c", "Birden Jemal geliyor.", "son"),
);
ok("iki turlu yazilan ad", has(ad, "Aynı kişi") && K.check(ad).find(x => x.fix?.do === "rename").fix.to === "Jamal");
ok(
  "ekli ad ayni sayilir",
  K.names(st(sc("a", "Orada Jamal’ın evi var.", [["Git", "b"]]), sc("b", "Sonra Jamal'dan haber yok.", "son"))).find(
    n => n.name === "Jamal",
  )?.scenes.length === 2,
);
const dal = st(
  sc("a", "Bir.", [["Git", "b"]]),
  sc("b", "Iki.", "son"),
  sc("b2", "Baska iki.", [["Kos"]], { altOf: "b", by: "Ece" }),
);
ok(
  "uye dali hata sayilmaz",
  !K.check(dal).some(x => x.level === "hata") && K.main(dal).length === 2 && K.alts(dal, "b").length === 1,
);
ok("uye dali katkida gorunur", K.team(dal).find(t => t.name === "Ece").alts === 1);
ok("oyun uzunlugu", K.stats(ad).min === 2 && K.stats(ad).max === 2);
ad.plan = { sa: { who: "Efe", done: true }, tx: { text: "Muzik bul" } };
ok(
  "plan kurgudan dogar",
  K.tasks(ad).flatMap(g => g.items).length === 5 &&
    K.tasks(ad)
      .flatMap(g => g.items)
      .find(i => i.key === "sa").who === "Efe",
);
ok("belge", K.doc(ad).includes("### Sahne 3 (son)") && K.doc(ad).includes("[x]"));
ok("twine", /:: StoryData\n\{[\s\S]*"start": "Sahne 1"/.test(K.twee(ad)) && K.twee(ad).includes("[[Git->Sahne 2]]"));
ok("motor verisi", K.data(ad).scenes[0].choices[0].next === "scene_2" && K.data(ad).scenes[2].isEnding);
// Sayaç: ulaşılamayan seçenek, takılma ve dışa aktarma
const say = (min, bas = 0) => {
  const s = st(
    sc("a", "Bir.", [["Calis", "b"]]),
    sc("b", "Iki.", [
      ["Ode", "c"],
      ["Kac", "d"],
    ]),
    sc("c", "Bitti.", "son"),
    sc("d", "Kactin.", "son"),
  );
  s.cn = "Para";
  s.cs = bas;
  s.scenes.a.options[0].d = 500;
  s.scenes.b.options[0].min = min;
  return s;
};
ok("sayac yetince sorun yok", !K.check(say(500)).some(x => x.key.startsWith("sayac") || x.key.startsWith("kapali")));
ok("hic acilmayan secenek", has(say(501), "Bu seçenek hiç"));
const tik = say(501);
tik.scenes.b.options.pop();
ok("oyuncu takilir", has(tik, "Oyuncu burada takılabilir"));
const don = say(5000);
don.scenes.b.options[1].to = "a";
ok("donerek biriktirme acilir", !has(don, "Bu seçenek hiç") && !has(don, "Oyuncu burada takılabilir"));
ok(
  "sayac twine",
  K.twee(say(500)).includes("(set: $sayac to 0)") &&
    K.twee(say(500)).includes('(link: "Calis")[(set: $sayac to it + 500)(go-to: "Sahne 2")]') &&
    K.twee(say(500)).includes("(if: $sayac >= 500)[[[Ode->Sahne 3]]]"),
);
ok("sayac verisi", K.data(say(500)).counter.name === "Para" && K.data(say(500)).scenes[1].choices[0].requires === 500);
// Ortak katman: düzleştir ve geri çevir
const c = vm.createContext({ window: {}, addEventListener() {}, crypto, console });
vm.runInContext(
  fs.readFileSync(new URL("../ortak.js", import.meta.url), "utf8") + "\n;globalThis.T={toFlat,fromFlat,tidy};",
  c,
);
dal.scenes.b.votes = { u1: true };
dal.scenes.b.how = "Kosarak";
dal.scenes.b.log = [{ id: "l1", t: 5, by: "", text: "Eski" }];
dal.scenes.b.ideas = [{ id: "i1", text: "Kac", by: "Ali", votes: { u2: true } }];
dal.plan = { t1: { text: "Is", done: true } };
dal.theme = "gece";
dal.cn = "Para";
dal.cs = 5;
dal.scenes.a.options[0].d = -3;
dal.scenes.a.options[0].min = 0;
const f = c.T.toFlat(dal),
  g = c.T.toFlat(c.T.fromFlat(f, {}));
ok(
  "esitleme kayipsiz",
  JSON.stringify(Object.entries(f).sort()) === JSON.stringify(Object.entries(g).sort()) &&
    Object.keys(f).length > 15 &&
    f.cs === 5 &&
    Object.values(f).includes(-3),
);
console.log(bad ? bad + " test kaldi" : "hepsi gecti");
process.exit(bad ? 1 : 0);
