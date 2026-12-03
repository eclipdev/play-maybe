// Güvenlik kuralları testi. Önce yerel benzetici açık olmalı: bkz. KURULUM.md
const DB = "http://127.0.0.1:9000",
  NS = "demo-playmaybe-default-rtdb",
  AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=yerel";
const user = async () => {
  const j = await (
    await fetch(AUTH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"returnSecureToken":true}',
    })
  ).json();
  return { uid: j.localId, t: j.idToken };
};
const call = async (u, m, p, b) =>
  (
    await fetch(`${DB}/${p}.json?ns=${NS}${u ? "&auth=" + u.t : ""}`, {
      method: m,
      body: b === undefined ? undefined : JSON.stringify(b),
    })
  ).status;
const id = c =>
  (c + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + "aaaaaaaaaaaaaaaa")
    .replace(/[^a-z0-9]/g, "a")
    .slice(0, 22);
let bad = 0;
const check = (ad, got, ok) => {
  const t = got < 300 === ok;
  if (!t) bad++;
  console.log(t ? "gecti " : "KALDI ", ad, got);
};
const A = await user(),
  B = await user(),
  X = await user(),
  G0 = await user(),
  R = id("r"),
  P = id("p");
const scene = { text: "Bir", options: { o1: { text: "Git", n: 0, to: "b" } } };
check(
  "oda acma",
  await call(A, "PATCH", "rooms/" + R, {
    title: "T",
    start: "a",
    pub: P,
    ["members/" + A.uid]: true,
    "scenes/a": scene,
    "scenes/b": { text: "" },
  }),
  true,
);
check("oyun kimligi", await call(A, "PUT", "pubs/" + P, R), true);
check("oyun kopyasi", await call(A, "PATCH", `plays/${P}/story`, { title: "T", start: "a", "scenes/a": scene }), true);
check("oturumsuz okuma yok", await call(null, "GET", "rooms/" + R), false);
check("odalar listelenemez", await call(B, "GET", "rooms"), false);
check("oyun kimliginden odaya gecilemez", await call(X, "GET", "pubs/" + P), false);
check("davetli okur", await call(B, "GET", "rooms/" + R), true);
check("davetli katilir", await call(B, "PUT", `rooms/${R}/members/${B.uid}`, true), true);
check("uye olmayan baskasini uye yapamaz", await call(X, "PUT", `rooms/${R}/members/${G0.uid}`, true), false);
check(
  "davetli iki yere birden yazar",
  await call(B, "PATCH", "", { [`rooms/${R}/scenes/a/text`]: "Iki", [`plays/${P}/story/scenes/a/text`]: "Iki" }),
  true,
);
check(
  "burada bilgisi",
  await call(B, "PUT", `rooms/${R}/here/${B.uid}`, { name: "Efe", at: "a", t: { ".sv": "timestamp" } }),
  true,
);
check("uzun metin reddedilir", await call(B, "PUT", `rooms/${R}/scenes/a/text`, "x".repeat(601)), false);
check("tanimsiz alan reddedilir", await call(B, "PUT", `rooms/${R}/scenes/a/virus`, "x"), false);
check("oda silinemez", await call(B, "DELETE", "rooms/" + R), false);
check("oyuncu oyunu okur", await call(X, "GET", `plays/${P}/story`), true);
check("oyuncu kurguyu degistiremez", await call(X, "PUT", `plays/${P}/story/scenes/a/text`, "hack"), false);
check(
  "oyuncu fikir birakir",
  await call(X, "PUT", `plays/${P}/ideas/i1`, { scene: "a", text: "Kacardim", by: "Biri" }),
  true,
);
check(
  "oyuncu fikri ezemez",
  await call(X, "PUT", `plays/${P}/ideas/i1`, { scene: "a", text: "Baska", by: "Biri" }),
  false,
);
check(
  "olmayan sahneye fikir yok",
  await call(X, "PUT", `plays/${P}/ideas/i2`, { scene: "zz", text: "a", by: "Biri" }),
  false,
);
check("oyuncu fikirleri okuyamaz", await call(X, "GET", `plays/${P}/ideas`), false);
check("yazar fikirleri okur", await call(B, "GET", `plays/${P}/ideas`), true);
check("yazar fikri siler", await call(B, "DELETE", `plays/${P}/ideas/i1`), true);
check("oyun kimligi baska odaya baglanamaz", await call(X, "PUT", "pubs/" + P, id("z")), false);

// Üye dalları, oylar, plan, tema
check(
  "dal ve oy",
  await call(B, "PATCH", "rooms/" + R, {
    "scenes/a2": { text: "Baska", altOf: "a", by: "Efe", votes: { v1: true } },
    "scenes/a/how": "Kosarak",
    "plan/sa": { who: "Efe", done: true },
    theme: "gece",
  }),
  true,
);
check("gecmis", await call(B, "PUT", `rooms/${R}/scenes/a/log/l1`, { t: 5, by: "Efe", text: "Eski" }), true);
check("planda tanimsiz alan reddedilir", await call(B, "PUT", `rooms/${R}/plan/sa/kod`, "x"), false);
// Topluluk
await call(A, "PATCH", "", {
  [`rooms/${R}/scenes/son`]: { text: "Bitti", end: true },
  [`plays/${P}/story/scenes/son`]: { text: "Bitti", end: true },
});
const post = { title: "T", line: "Bir", by: "Yusuf", want: "ekip", note: "Cizer", t: { ".sv": "timestamp" } };
check("yabanci vitrine koyamaz", await call(X, "PATCH", "vitrin/" + P, post), false);
check("uye vitrine koyar", await call(A, "PATCH", "vitrin/" + P, post), true);
check("gecersiz istek turu reddedilir", await call(A, "PUT", `vitrin/${P}/want`, "para"), false);
check("herkes vitrini gorur", await call(X, "GET", "vitrin"), true);
check("oturumsuz vitrin yok", await call(null, "GET", "vitrin"), false);
check("oynama sayisi bir artar", await call(X, "PUT", `vitrin/${P}/n`, { ".sv": { increment: 1 } }), true);
check("sayi sisirilemez", await call(X, "PUT", `vitrin/${P}/n`, 500), false);
check("bitirdigi son", await call(X, "PUT", `plays/${P}/done/${X.uid}/e`, "son"), true);
check("son olmayan sahne sayilmaz", await call(X, "PUT", `plays/${P}/done/${X.uid}/e`, "a"), false);
check("ayni kisi ikinci kez saydiramaz", await call(X, "PUT", `vitrin/${P}/n`, { ".sv": { increment: 1 } }), false);
check("baskasi adina bitiremez", await call(X, "PUT", `plays/${P}/done/${B.uid}/e`, "son"), false);
check(
  "katilma istegi",
  await call(X, "PUT", `plays/${P}/join/${X.uid}`, { name: "Ali", contact: "@ali", text: "Cizerim" }),
  true,
);
check("istekleri yabanci okuyamaz", await call(X, "GET", `plays/${P}/join`), false);
check("istekleri uye okur", await call(B, "GET", `plays/${P}/join`), true);
check("istegi uye kaldirir", await call(B, "DELETE", `plays/${P}/join/${X.uid}`), true);
check("bildirim sayaci", await call(X, "PUT", `vitrin/${P}/r`, { ".sv": { increment: 1 } }), true);
check("bildirim kaydi", await call(X, "PUT", `reports/${P}/${X.uid}`, true), true);
check("ikinci bildirim sayilmaz", await call(X, "PUT", `vitrin/${P}/r`, { ".sv": { increment: 1 } }), false);
check("yabanci vitrinden kaldiramaz", await call(X, "DELETE", "vitrin/" + P), false);
check("uye vitrinden kaldirir", await call(B, "DELETE", "vitrin/" + P), true);
// Hesap: Google ile giren yalnızca kendi kurgularına ulaşır
const google = async sub => {
  const j = await (
    await fetch(AUTH.replace("signUp", "signInWithIdp"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestUri: "http://localhost",
        returnSecureToken: true,
        postBody:
          "providerId=google.com&id_token=" +
          encodeURIComponent(JSON.stringify({ sub, email: sub + "@ornek.test", email_verified: true })),
      }),
    })
  ).json();
  return { uid: j.localId, t: j.idToken };
};
const G = await google("g1"),
  H = await google("g2");
check("hesaba kaydetme", await call(G, "PATCH", "users/" + G.uid, { "docs/s1": "{}", "index/s1": { t: 5 } }), true);
check("hesabini okuma", await call(G, "GET", "users/" + G.uid + "/index"), true);
check("baskasinin hesabi okunamaz", await call(H, "GET", "users/" + G.uid + "/index"), false);
check("baskasinin hesabina yazilamaz", await call(H, "PUT", "users/" + G.uid + "/docs/s1", "x"), false);
check("anonim hesaba kaydedemez", await call(A, "PUT", "users/" + A.uid + "/docs/s1", "x"), false);
check("hesap listelenemez", await call(G, "GET", "users"), false);
check("hesabini silme", await call(G, "DELETE", "users/" + G.uid), true);
// Yorumlar: giriş yapan yazar, sahibi ya da kurgunun ekibi siler
await call(A, "PATCH", "vitrin/" + P, post);
const yorum = (u, x = {}) => ({ uid: u.uid, by: "Biri", text: "Guzel", t: { ".sv": "timestamp" }, ...x }),
  T = `plays/${P}/talk/`;
check("girmeyen yorum yazamaz", await call(X, "PUT", T + "c1", yorum(X)), false);
check("giren yorum yazar", await call(G, "PUT", T + "c1", yorum(G)), true);
check("baskasi adina yorum yok", await call(H, "PUT", T + "c2", yorum(G)), false);
check("yorum degistirilemez", await call(H, "PUT", T + "c1", yorum(H)), false);
check("uzun yorum reddedilir", await call(H, "PUT", T + "c3", yorum(H, { text: "x".repeat(281) })), false);
check("herkes yorumu okur", await call(X, "GET", `plays/${P}/talk`), true);
check("yorum bildirilir", await call(H, "PUT", T + "c1/r/" + H.uid, true), true);
check("baskasi adina bildirim yok", await call(H, "PUT", T + "c1/r/" + G.uid, true), false);
check("yabanci yorum silemez", await call(H, "DELETE", T + "c1"), false);
check("kurgunun ekibi yorumu siler", await call(A, "DELETE", T + "c1"), true);
await call(H, "PUT", T + "c4", yorum(H));
check("yorumunu siler", await call(H, "DELETE", T + "c4"), true);
// Sahiplik ve kilit
const R2 = id("r"),
  P2 = id("p"),
  K = "rooms/" + R2;
check(
  "sahipli oda acma",
  await call(A, "PATCH", K, {
    title: "T",
    start: "a",
    pub: P2,
    owner: A.uid,
    ["members/" + A.uid]: "Ada",
    "scenes/a": { text: "Bir" },
  }),
  true,
);
await call(A, "PUT", "pubs/" + P2, R2);
await call(A, "PATCH", `plays/${P2}/story`, { title: "T", start: "a", "scenes/a": { text: "Bir" } });
check("davetli adiyla katilir", await call(B, "PUT", `${K}/members/${B.uid}`, "Efe"), true);
check("uye sahipligi alamaz", await call(B, "PUT", K + "/owner", B.uid), false);
check("uye sahipligi silemez", await call(B, "DELETE", K + "/owner"), false);
check("uye kilitleyemez", await call(B, "PUT", K + "/closed", true), false);
check("uye odayi silemez", await call(B, "DELETE", K), false);
check("sahip kilitler", await call(A, "PUT", K + "/closed", true), true);
check("kilitliyken yabanci okuyamaz", await call(X, "GET", K), false);
check("kilitliyken yabanci katilamaz", await call(X, "PUT", `${K}/members/${X.uid}`, "X"), false);
check("kilitliyken uye yazar", await call(B, "PUT", K + "/scenes/a/text", "Iki"), true);
check("uye kilidi acamaz", await call(B, "DELETE", K + "/closed"), false);
check("uye kendi yeni kimligini ekler", await call(B, "PUT", `${K}/members/${G0.uid}`, "Efe"), true);
check("sahip uyeyi cikarir", await call(A, "PATCH", K, { ["members/" + B.uid]: null, closed: true }), true);
check("cikarilan okuyamaz", await call(B, "GET", K), false);
check("cikarilan yazamaz", await call(B, "PUT", K + "/scenes/a/text", "Uc"), false);
check("cikarilan oyun kopyasini degistiremez", await call(B, "PUT", `plays/${P2}/story/scenes/a/text`, "Uc"), false);
check("sahiplik uye olmayana gecmez", await call(A, "PUT", K + "/owner", X.uid), false);
check("sahiplik uyeye gecer", await call(A, "PUT", K + "/owner", G0.uid), true);
check(
  "eski sahip silemez",
  await call(A, "PATCH", "", { [K]: null, ["plays/" + P2]: null, ["pubs/" + P2]: null }),
  false,
);
check(
  "sahip her seyi siler",
  await call(G0, "PATCH", "", { [K]: null, ["plays/" + P2]: null, ["vitrin/" + P2]: null, ["pubs/" + P2]: null }),
  true,
);
check("silinen odaya yazilamaz", await call(A, "PUT", K + "/scenes/a/text", "Hayalet"), false);
check("sahipsiz eski odaya uye sahip olur", await call(A, "PUT", `rooms/${R}/owner`, A.uid), true);
check("sahipli odaya ikinci sahip olunmaz", await call(B, "PUT", `rooms/${R}/owner`, B.uid), false);
// Sayaclar
const D = "stat/2026-12-03/";
check("sayac kimliksiz artar", await call(null, "PUT", D + "gun", { ".sv": { increment: 1 } }), true);
check("sayac sisirilemez", await call(null, "PUT", D + "gun", 900), false);
check("bilinmeyen sayac yok", await call(null, "PUT", D + "virus", { ".sv": { increment: 1 } }), false);
check("sayaclari baskasi okuyamaz", await call(G, "GET", "stat"), false);
console.log(bad ? bad + " test kaldi" : "hepsi gecti");
process.exit(bad ? 1 : 0);
