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
const wait = ms => new Promise(r => setTimeout(r, ms));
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
// Kimlikler HTML özniteliğine yazılır: tırnaklı ya da boşluklu kimlik reddedilir
check("tirnakli sahne kimligi reddedilir", await call(B, "PUT", `rooms/${R}/scenes/${encodeURIComponent('x" onx=1')}`, { text: "Bir" }), false);
check("tirnakli secenek kimligi reddedilir", await call(B, "PUT", `rooms/${R}/scenes/a/options/${encodeURIComponent("o'1")}`, { text: "Git", n: 1 }), false);
check("duz kimlik kabul edilir", await call(B, "PUT", `rooms/${R}/scenes/k1abc23`, { text: "Bir" }), true);
check("tirnakli sohbet kimligi reddedilir", await call(B, "PUT", `rooms/${R}/chat/${encodeURIComponent("<b>")}`, { uid: B.uid, by: "B", text: "x", t: { ".sv": "timestamp" } }), false);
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
const google = async (sub, email = sub + "@ornek.test") => {
  const j = await (
    await fetch(AUTH.replace("signUp", "signInWithIdp"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestUri: "http://localhost",
        returnSecureToken: true,
        postBody:
          "providerId=google.com&id_token=" + encodeURIComponent(JSON.stringify({ sub, email, email_verified: true })),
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
// Yorum yanıtı: tek düzey, aynı kurgudaki var olan yoruma
await call(G, "PUT", T + "c5", yorum(G));
check("yanit yazilir", await call(H, "PUT", T + "c6", yorum(H, { re: "c5" })), true);
check("yanita yanit yok", await call(G, "PUT", T + "c7", yorum(G, { re: "c6" })), false);
check("olmayan yoruma yanit yok", await call(G, "PUT", T + "c8", yorum(G, { re: "yokboyle" })), false);
check("kendine yanit yok", await call(G, "PUT", T + "c9", yorum(G, { re: "c9" })), false);
check("bos yanit isareti yok", await call(G, "PUT", T + "c9", yorum(G, { re: "" })), false);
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
// Sesli konusma: yalnizca uye, yalnizca kendi adina
const SES = `rooms/${R}/ses/`,
  ses = { n: "abc", t: { ".sv": "timestamp" }, m: false };
check("uye konusmaya katilir", await call(A, "PUT", SES + A.uid, ses), true);
check("baskasi adina konusulmaz", await call(A, "PUT", SES + B.uid, ses), false);
check("uye olmayan konusamaz", await call(X, "PUT", SES + X.uid, ses), false);
const teklif = { k: "offer", a: "abc", b: "def", id: "1", sdp: "v=0" };
check("baglanti teklifi", await call(A, "PUT", `${SES}${A.uid}/to/${B.uid}`, teklif), true);
check("bozuk teklif reddedilir", await call(A, "PUT", `${SES}${A.uid}/to/${B.uid}`, { ...teklif, k: "virus" }), false);
check(
  "dev teklif reddedilir",
  await call(A, "PUT", `${SES}${A.uid}/to/${B.uid}`, { ...teklif, sdp: "x".repeat(16001) }),
  false,
);
check("konusmadan cikar", await call(A, "DELETE", SES + A.uid), true);
// Sayac ve yazi kilidi alanlari
check(
  "kurgu sayaci",
  await call(A, "PATCH", "rooms/" + R, {
    cn: "Para",
    cs: 10,
    "scenes/a/options/o1/d": -5,
    "scenes/a/options/o1/min": 3,
  }),
  true,
);
check("sayac sayi olmali", await call(A, "PUT", `rooms/${R}/scenes/a/options/o1/min`, "cok"), false);
check(
  "yaziyor bilgisi",
  await call(A, "PUT", `rooms/${R}/here/${A.uid}`, { name: "Ada", at: "a", w: "a", t: { ".sv": "timestamp" } }),
  true,
);
// Yazili sohbet: yalnizca uye, yalnizca kendi adina, mesaj sonradan degistirilemez
const msj = (u, x = {}) => ({ uid: u.uid, by: "Ada", text: "Selam", t: { ".sv": "timestamp" }, ...x }),
  CH = `rooms/${R}/chat/`;
check("uye mesaj yazar", await call(A, "PATCH", "", { [CH + "m1"]: msj(A, { at: "a" }) }), true);
check("uye olmayan mesaj yazamaz", await call(X, "PUT", CH + "m2", msj(X)), false);
check("baskasi adina mesaj yok", await call(A, "PUT", CH + "m2", msj(B)), false);
check("mesaj degistirilemez", await call(A, "PUT", CH + "m1/text", "Baska"), false);
check("uzun mesaj reddedilir", await call(A, "PUT", CH + "m2", msj(A, { text: "x".repeat(501) })), false);
check("eski tarihli mesaj yok", await call(A, "PUT", CH + "m2", msj(A, { t: 5 })), false);
check("mesaj silinir", await call(A, "DELETE", CH + "m1"), true);
// Ekipler
const TM = id("t"),
  TT = "teams/" + TM,
  R3 = id("r"),
  K3 = "rooms/" + R3;
check("ekip kurma", await call(A, "PUT", TT, { name: "Kuzey", owner: A.uid, members: { [A.uid]: "Ada" } }), true);
check(
  "baskasi adina ekip kurulmaz",
  await call(X, "PUT", "teams/" + id("t"), { name: "K", owner: A.uid, members: { [A.uid]: "Ada" } }),
  false,
);
check("ekipler listelenemez", await call(B, "GET", "teams"), false);
check("davetli ekibi gorur", await call(B, "GET", TT), true);
check("katilmadan ekip sohbetine yazilmaz", await call(X, "PUT", TT + "/chat/m1", msj(X)), false);
check("katilmadan uye silinemez", await call(X, "DELETE", `${TT}/members/${A.uid}`), false);
check("davetli ekibe katilir", await call(B, "PUT", `${TT}/members/${B.uid}`, "Efe"), true);
check("uye baskasinin adini degistiremez", await call(B, "PUT", `${TT}/members/${A.uid}`, "Sahte"), false);
check("uye ekip sohbetine yazar", await call(B, "PUT", TT + "/chat/m1", msj(B)), true);
check("yeni mesaj sorgusu", await call(A, "GET", TT + "/chat"), true);
check("uye adi degistiremez", await call(B, "PUT", TT + "/name", "Guney"), false);
check("uye ekibi alamaz", await call(B, "PUT", TT + "/owner", B.uid), false);
check("uye ekibi silemez", await call(B, "DELETE", TT), false);
check("kurucu adi degistirir", await call(A, "PUT", TT + "/name", "Guney"), true);
// Ekip stili
check("kurucu stil secer", await call(A, "PUT", TT + "/style", { c: 3, k: "KZ", m: "Her cuma bir son", th: "orman" }), true);
check("uye stili degistiremez", await call(B, "PUT", TT + "/style/c", 1), false);
check("uye stili silemez", await call(B, "DELETE", TT + "/style"), false);
check("uye ekip yazarken stil kalir", await call(B, "PUT", TT + "/chat/m9", msj(B)), true);
check("disaridan stil yazilmaz", await call(X, "PUT", TT + "/style", { c: 1 }), false);
check("renk araligi", await call(A, "PUT", TT + "/style", { c: 10 }), false);
check("renk tam sayi", await call(A, "PUT", TT + "/style", { c: 1.5 }), false);
check("isaret en cok uc", await call(A, "PUT", TT + "/style", { c: 1, k: "ABCD" }), false);
check("slogan en cok 80", await call(A, "PUT", TT + "/style", { c: 1, m: "x".repeat(81) }), false);
check("bilinmeyen tema yok", await call(A, "PUT", TT + "/style", { c: 1, th: "kirmizi" }), false);
check("bilinmeyen alan yok", await call(A, "PUT", TT + "/style", { c: 1, css: "x" }), false);
check("renksiz stil yok", await call(A, "PUT", TT + "/style", { k: "A" }), false);
check("uye stili okur", await call(B, "GET", TT + "/style"), true);
check("kurucu varsayilana doner", await call(A, "DELETE", TT + "/style"), true);
await call(A, "PATCH", K3, {
  title: "T",
  start: "a",
  owner: A.uid,
  ["members/" + A.uid]: "Ada",
  "scenes/a": { text: "Bir" },
});
const giris = { title: "T", by: "Ada", n: 1, t: { ".sv": "timestamp" } };
check("ekibe ait olmayan kurgu listelenmez", await call(A, "PUT", `${TT}/rooms/${R3}`, giris), false);
check("yabanci ekibe kurgu konmaz", await call(X, "PATCH", K3, { team: TM }), false);
check("sahip kurguyu ekibe alir", await call(A, "PATCH", K3, { team: TM, closed: true }), true);
check("kurgu ekip listesine girer", await call(A, "PUT", `${TT}/rooms/${R3}`, giris), true);
check("ekip uyesi kapali kurguyu okur", await call(B, "GET", K3), true);
check("ekip uyesi kurguya katilir", await call(B, "PUT", `${K3}/members/${B.uid}`, "Efe"), true);
check("ekip uyesi yazar", await call(B, "PUT", K3 + "/scenes/a/text", "Iki"), true);
check("ekip disindaki okuyamaz", await call(X, "GET", K3), false);
check("uye kurguyu ekipten alamaz", await call(B, "DELETE", K3 + "/team"), false);
check("kurucu uyeyi cikarir", await call(A, "PATCH", TT, { ["members/" + B.uid]: null, closed: true }), true);
await call(A, "PATCH", K3, { ["members/" + B.uid]: null });
check("cikarilan ekibi okuyamaz", await call(B, "GET", TT), false);
check("cikarilan geri giremez", await call(B, "PUT", `${TT}/members/${B.uid}`, "Efe"), false);
check("cikarilan ekip kurgusunu okuyamaz", await call(B, "GET", K3), false);
check("kurucu ekibi siler", await call(A, "DELETE", TT), true);
check("kurgu sahibinde kalir", await call(A, "GET", K3), true);
check("hesaba ekip kaydi", await call(G, "PUT", `users/${G.uid}/teams/${TM}`, "Guney"), true);
// Inceleme: yalnizca Eclip hesabi
const E = await google("eclip", "eclipsoftware.dev@gmail.com");
await call(H, "PUT", T + "c9", yorum(H));
check("yorum sikayeti", await call(G, "PUT", `sikayet/${P}/c9/${G.uid}`, true), true);
check("anonim sikayet edemez", await call(X, "PUT", `sikayet/${P}/c9/${X.uid}`, true), false);
check("sikayetleri baskasi okuyamaz", await call(G, "GET", "sikayet"), false);
check("sikayetleri yonetici okur", await call(E, "GET", "sikayet"), true);
check("yonetici yorumu siler", await call(E, "PATCH", "", { [T + "c9"]: null, [`sikayet/${P}/c9`]: null }), true);
check("yonetici yorum degistiremez", await call(E, "PUT", T + "c9", yorum(H)), false);
await call(G, "PUT", `vitrin/${P}/r`, { ".sv": { increment: 1 } });
check("baskasi bildirimi sifirlayamaz", await call(G, "DELETE", `vitrin/${P}/r`), false);
check("yonetici bildirimi sifirlar", await call(E, "DELETE", `vitrin/${P}/r`), true);
check("baskasi yasaklayamaz", await call(G, "PUT", "yasak/" + P, true), false);
check("yonetici kaldirir", await call(E, "PATCH", "", { ["yasak/" + P]: true, ["vitrin/" + P]: null }), true);
check("kaldirilan yeniden yayinlanamaz", await call(A, "PATCH", "vitrin/" + P, post), false);
check("yonetici yeniden izin verir", await call(E, "DELETE", "yasak/" + P), true);
check("izin verilince yayinlanir", await call(A, "PATCH", "vitrin/" + P, post), true);
check("hata sayaci", await call(null, "PUT", "hata/2026-12-03/kart-120", { ".sv": { increment: 1 } }), true);
check(
  "hata metni yazilamaz",
  await call(null, "PUT", "hata/2026-12-03/gizli metin", { ".sv": { increment: 1 } }),
  false,
);
check("hatalari baskasi okuyamaz", await call(G, "GET", "hata"), false);
check("hatalari yonetici okur", await call(E, "GET", "hata"), true);
check("sayilari yonetici okur", await call(E, "GET", "stat"), true);
// Firebase konsolundan eklenen yoneticiler
{
  const Y = await google("ekip", "Ad.Soyad@ornek.test"),
    K = "yoneticiler/ad,soyad@ornek,test";
  check("listede olmayan sayilari okuyamaz", await call(Y, "GET", "stat"), false);
  check("yonetici listesi siteden yazilamaz", await call(Y, "PUT", K, true), false);
  check("eclip de listeyi siteden yazamaz", await call(E, "PUT", K, true), false);
  await fetch(`${DB}/${K}.json?ns=${NS}`, { method: "PUT", headers: { Authorization: "Bearer owner" }, body: "true" });
  check("kisi kendi kaydini okur", await call(Y, "GET", K), true);
  check("baskasi kaydi okuyamaz", await call(G, "GET", K), false);
  check("listedeki yonetici sayilari okur", await call(Y, "GET", "stat"), true);
  check("listedeki yonetici sikayetleri okur", await call(Y, "GET", "sikayet"), true);
  check("listedeki yonetici listeyi okur", await call(Y, "GET", "yoneticiler"), true);
  check("baskasi listeyi okuyamaz", await call(G, "GET", "yoneticiler"), false);
  await fetch(`${DB}/${K}.json?ns=${NS}`, { method: "DELETE", headers: { Authorization: "Bearer owner" } });
  check("listeden cikan okuyamaz", await call(Y, "GET", "stat"), false);
}
// Sayaclar
const D = "stat/2026-12-03/";
check("sayac kimliksiz artar", await call(null, "PUT", D + "gun", { ".sv": { increment: 1 } }), true);
check("sayac sisirilemez", await call(null, "PUT", D + "gun", 900), false);
check("bilinmeyen sayac yok", await call(null, "PUT", D + "virus", { ".sv": { increment: 1 } }), false);
check("sayaclari baskasi okuyamaz", await call(G, "GET", "stat"), false);
// Sosyal: profil, takip, begeni, bildirim, engel
{
  const S = await google("s1" + Date.now()),
    T = await google("s2" + Date.now()),
    Z = await google("s3" + Date.now()),
    an = A,
    sv = { ".sv": "timestamp" },
    prof = (name, vis) => ({ name, vis, t: Date.now() - 1000, bio: "Hikaye yaziyorum", skills: { yazar: true } });
  check("anonim profil acamaz", await call(an, "PUT", "profiles/" + an.uid, prof("Anon", "acik")), false);
  check("profil acilir", await call(S, "PUT", "profiles/" + S.uid, prof("Selin", "acik")), true);
  check("baskasinin profili yazilamaz", await call(T, "PUT", "profiles/" + S.uid, prof("Sahte", "acik")), false);
  check("bilinmeyen yetenek yok", await call(S, "PUT", "profiles/" + S.uid + "/skills/hacker", true), false);
  check("png gorsel yok", await call(S, "PUT", "profiles/" + S.uid + "/pic", "data:image/png;base64,AAAA"), false);
  check(
    "buyuk gorsel yok",
    await call(S, "PUT", "profiles/" + S.uid + "/pic", "data:image/jpeg;base64," + "A".repeat(70000)),
    false,
  );
  check("kucuk jpeg olur", await call(S, "PUT", "profiles/" + S.uid + "/pic", "data:image/jpeg;base64,AAAA"), true);
  check("acik profil okunur", await call(T, "GET", "profiles/" + S.uid), true);
  check("kesfet ozeti yazilir", await call(S, "PUT", "people/" + S.uid, { name: "Selin", t: Date.now() - 1000 }), true);
  check("gizliye gecerken ozet kalamaz", await call(S, "PUT", "profiles/" + S.uid + "/vis", "gizli"), false);
  check(
    "gizli + ozet silme birlikte",
    await call(S, "PATCH", "", { ["profiles/" + S.uid + "/vis"]: "gizli", ["people/" + S.uid]: null }),
    true,
  );
  check("gizli profil okunmaz", await call(T, "GET", "profiles/" + S.uid), false);
  check("gizli profil sahibine acik", await call(S, "GET", "profiles/" + S.uid), true);
  check(
    "gizliyken ozet yazilamaz",
    await call(S, "PUT", "people/" + S.uid, { name: "Selin", t: Date.now() - 1000 }),
    false,
  );
  await call(S, "PATCH", "", {
    ["profiles/" + S.uid + "/vis"]: "acik",
    ["people/" + S.uid]: { name: "Selin", t: Date.now() - 1000 },
  });
  await call(T, "PUT", "profiles/" + T.uid, prof("Tuna", "acik"));
  // Takip
  const fol = (a, b) => ({ ["follows/" + a.uid + "/" + b.uid]: true, ["followers/" + b.uid + "/" + a.uid]: true });
  check("takip edilir", await call(T, "PATCH", "", fol(T, S)), true);
  check("baskasi adina takip yok", await call(Z, "PATCH", "", fol(T, Z)), false);
  check("sahte takipci yok", await call(Z, "PUT", "followers/" + S.uid + "/" + T.uid, true), false);
  check("kendini takip yok", await call(S, "PATCH", "", fol(S, S)), false);
  check("profilsizi takip yok", await call(S, "PATCH", "", fol(S, Z)), false);
  check("takipciyi cikarabilir", await call(S, "DELETE", "followers/" + S.uid + "/" + T.uid), true);
  // Bildirim + hiz siniri
  const note = (from, to, k, n) => ({
    ["inbox/" + to.uid + "/" + n]: { k, from: from.uid, t: sv, ref: "x", x: "Merhaba", n: "Tuna" },
    ["lim/" + from.uid]: sv,
  });
  check("bildirim gider", await call(T, "PATCH", "", note(T, S, "takip", "n1")), true);
  check("hiz siniri", await call(T, "PATCH", "", note(T, S, "takip", "n2")), false);
  await wait(2200);
  check(
    "sinirsiz yazma yok (lim yok)",
    await call(T, "PUT", "inbox/" + S.uid + "/n3", { k: "takip", from: T.uid, t: sv }),
    false,
  );
  check(
    "baskasi adina bildirim yok",
    await call(T, "PATCH", "", {
      ["inbox/" + S.uid + "/n4"]: { k: "takip", from: Z.uid, t: sv },
      ["lim/" + T.uid]: sv,
    }),
    false,
  );
  check("bilinmeyen tur yok", await call(T, "PATCH", "", note(T, S, "reklam", "n5")), false);
  check("kendine bildirim yok", await call(S, "PATCH", "", note(S, S, "takip", "n6")), false);
  check("bildirim baskasina gizli", await call(T, "GET", "inbox/" + S.uid), false);
  check("alici okur", await call(S, "GET", "inbox/" + S.uid), true);
  check("alici okundu der", await call(S, "PUT", "inbox/" + S.uid + "/n1/seen", true), true);
  check("alici icerigi degistiremez", await call(S, "PUT", "inbox/" + S.uid + "/n1/from", S.uid), false);
  check("gonderen silemez", await call(T, "DELETE", "inbox/" + S.uid + "/n1"), false);
  check("alici siler", await call(S, "DELETE", "inbox/" + S.uid + "/n1"), true);
  check("lim gecmis zaman olamaz", await call(Z, "PUT", "lim/" + Z.uid, 5), false);
  // Engel
  check("engellenir", await call(S, "PUT", "blocks/" + S.uid + "/" + T.uid, true), true);
  await wait(2200);
  check("engelli bildirim atamaz", await call(T, "PATCH", "", note(T, S, "takip", "n7")), false);
  check("engelli takip edemez", await call(T, "PATCH", "", fol(T, S)), false);
  check("engel listesi gizli", await call(T, "GET", "blocks/" + S.uid), false);
  // Engel adı, bildirim tercihleri, ekip daveti
  check("engel adla yazilir", await call(S, "PUT", "blocks/" + S.uid + "/" + Z.uid, "Zeynep"), true);
  check("engel adi uzun olamaz", await call(S, "PUT", "blocks/" + S.uid + "/" + Z.uid, "x".repeat(41)), false);
  check("engel adi bos olamaz", await call(S, "PUT", "blocks/" + S.uid + "/" + Z.uid, ""), false);
  check("engel kaldirilir", await call(S, "DELETE", "blocks/" + S.uid + "/" + Z.uid), true);
  check("tercih yazilir", await call(S, "PUT", "nprefs/" + S.uid + "/yorum", false), true);
  check("tercih baskasina gizli", await call(T, "GET", "nprefs/" + S.uid), false);
  check("tercih sahibine acik", await call(S, "GET", "nprefs/" + S.uid), true);
  check("baskasinin tercihi yazilamaz", await call(T, "PUT", "nprefs/" + S.uid + "/takip", false), false);
  check("tercih true olamaz", await call(S, "PUT", "nprefs/" + S.uid + "/takip", true), false);
  check("bilinmeyen tercih yok", await call(S, "PUT", "nprefs/" + S.uid + "/reklam", false), false);
  check("anonim tercih yazamaz", await call(an, "PUT", "nprefs/" + an.uid + "/yorum", false), false);
  await wait(2200);
  check("kapali tur gonderilmez", await call(Z, "PATCH", "", note(Z, S, "yorum", "n8")), false);
  check("acik tur gider", await call(Z, "PATCH", "", note(Z, S, "takip", "n9")), true);
  const TM = id("t"),
    dv = (from, to, ref, n) => ({
      ["inbox/" + to.uid + "/" + n]: { k: "davet", from: from.uid, t: sv, ref, x: "Kuyu Ekibi", n: "Selin" },
      ["lim/" + from.uid]: sv,
    });
  check(
    "davet icin ekip",
    await call(S, "PUT", "teams/" + TM, { name: "Kuyu Ekibi", owner: S.uid, members: { [S.uid]: "Selin" } }),
    true,
  );
  check("uye davet gonderir", await call(S, "PATCH", "", dv(S, Z, TM, "d1")), true);
  await wait(2200);
  check("ekip disindan davet yok", await call(Z, "PATCH", "", dv(Z, T, TM, "d2")), false);
  check("davet bos ekiple olmaz", await call(Z, "PATCH", "", dv(Z, T, "", "d3")), false);
  check("davet kapatilir", await call(Z, "PUT", "nprefs/" + Z.uid + "/davet", false), true);
  await wait(2200);
  check("kapali davet gonderilmez", await call(S, "PATCH", "", dv(S, Z, TM, "d4")), false);
  check("tercih geri acilir", await call(Z, "DELETE", "nprefs/" + Z.uid + "/davet"), true);
  check("acilinca davet gider", await call(S, "PATCH", "", dv(S, Z, TM, "d5")), true);
  // Begeni sayaci
  const VP = id("v");
  const VR = id("r");
  check(
    "vitrin icin oda",
    await call(S, "PATCH", "rooms/" + VR, {
      title: "Kuyu",
      start: "a",
      pub: VP,
      ["members/" + S.uid]: true,
      "scenes/a": scene,
    }),
    true,
  );
  await call(S, "PUT", "pubs/" + VP, VR);
  const vpost = await call(S, "PATCH", "vitrin/" + VP, {
    title: "Kuyu",
    by: "Selin",
    want: "oyna",
    t: Date.now(),
    u: S.uid,
    g: "macera",
    s: "yapim",
  });
  check("vitrine yazar ve tur", vpost, true);
  check("yazar baskasi olamaz", await call(S, "PUT", "vitrin/" + VP + "/u", T.uid), false);
  check("bilinmeyen tur yok (vitrin)", await call(S, "PUT", "vitrin/" + VP + "/g", "kumar"), false);
  const like = (a, n) => ({ ["plays/" + VP + "/done/" + a.uid + "/l"]: true, ["vitrin/" + VP + "/lk"]: n });
  check("begeni", await call(Z, "PATCH", "", like(Z, 1)), true);
  check("cift begeni yok", await call(Z, "PATCH", "", like(Z, 2)), false);
  check("sayac tek basina artmaz", await call(Z, "PUT", "vitrin/" + VP + "/lk", 50), false);
  check("uye bile sisiremez", await call(S, "PUT", "vitrin/" + VP + "/lk", 50), false);
  check("begenmeden sayac artmaz", await call(T, "PATCH", "", { ["vitrin/" + VP + "/lk"]: 2 }), false);
  check(
    "begeni geri alinir",
    await call(Z, "PATCH", "", { ["plays/" + VP + "/done/" + Z.uid + "/l"]: false, ["vitrin/" + VP + "/lk"]: 0 }),
    true,
  );
  check("kaydetme ozel", await call(T, "PUT", "users/" + S.uid + "/saved/" + VP, Date.now()), false);
  check("kaydetme", await call(S, "PUT", "users/" + S.uid + "/saved/" + VP, Date.now()), true);
}
// Forum
{
  const F1 = await google("forum1"),
    F2 = await google("forum2"),
    F3 = await google("forum3"),
    Y = await google("eclip", "eclipsoftware.dev@gmail.com"),
    sv = { ".sv": "timestamp" },
    konu = u => ({ u: u.uid, n: "Deniz", b: "Ekip arıyorum", x: "Korku oyunu için yazar lazım.", t: sv, k: "ekip" }),
    yanit = u => ({ u: u.uid, n: "Ada", x: "Ben varım.", t: sv }),
    K = "forum/" + id("f");
  check("anonim konu acamaz", await call(X, "PATCH", "", { [K]: konu(X), ["lim/" + X.uid]: sv }), false);
  check("hiz siniri olmadan konu yok", await call(F1, "PUT", K, konu(F1)), false);
  check("baskasi adina konu yok", await call(F1, "PATCH", "", { [K]: konu(F2), ["lim/" + F1.uid]: sv }), false);
  check("yanlis kategori yok", await call(F1, "PATCH", "", { [K]: { ...konu(F1), k: "reklam" }, ["lim/" + F1.uid]: sv }), false);
  check("konu acilir", await call(F1, "PATCH", "", { [K]: konu(F1), ["lim/" + F1.uid]: sv }), true);
  check("konu okunur", await call(X, "GET", K), true);
  check("liste okunur", await call(X, "GET", "forum"), true);
  check("oturumsuz okunmaz", await call(null, "GET", "forum"), false);
  check("konu degistirilemez", await call(F1, "PUT", K + "/x", "Baska metin"), false);
  check("baskasi konuyu silemez", await call(F2, "DELETE", K), false);
  await wait(2100);
  const R = "forumy/" + K.slice(6) + "/" + id("y");
  check("yanit yazilir", await call(F2, "PATCH", "", { [R]: yanit(F2), ["lim/" + F2.uid]: sv }), true);
  check("hemen ikinci yanit yok", await call(F2, "PATCH", "", { [R + "b"]: yanit(F2), ["lim/" + F2.uid]: sv }), false);
  check("olmayan konuya yanit yok", await call(F1, "PATCH", "", { ["forumy/yok/" + id("y")]: yanit(F1), ["lim/" + F1.uid]: sv }), false);
  check("konu bildirilir", await call(F2, "PUT", K + "/r/" + F2.uid, true), true);
  check("baskasi adina bildirim yok", await call(F2, "PUT", K + "/r/" + F1.uid, true), false);
  check("yanit bildirilir", await call(F1, "PUT", R + "/r/" + F1.uid, true), true);
  check("baskasi yaniti silemez", await call(F3, "DELETE", R), false);
  check("yazan yanitini siler", await call(F2, "DELETE", R), true);
  check("yonetici konuyu siler", await call(Y, "PATCH", "", { [K]: null, ["forumy/" + K.slice(6)]: null }), true);
  await wait(2100);
  const K2 = "forum/" + id("f");
  await call(F1, "PATCH", "", { [K2]: konu(F1), ["lim/" + F1.uid]: sv });
  check("yazan konuyu ve yanitlari siler", await call(F1, "PATCH", "", { [K2]: null, ["forumy/" + K2.slice(6)]: null }), true);
}
{
  /* Lisans ve yazarlık kaydı */
  check("lisans secilir", await call(A, "PUT", `vitrin/${P}/lic`, "bync"), true);
  check("gecersiz lisans reddedilir", await call(A, "PUT", `vitrin/${P}/lic`, "mit"), false);
  const K1 = await google("kayit1"),
    K2 = await google("kayit2"),
    Y = await google("eclip", "eclipsoftware.dev@gmail.com"),
    sv = { ".sv": "timestamp" },
    hx = () => [...Array(64)].map(() => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join(""),
    kay = (u, o = {}) => ({ u: u.uid, t: sv, title: "Kuyu", by: "Ada", lic: "hakli", ...o }),
    h1 = hx();
  check("google ile kayit olusur", await call(K1, "PATCH", "", { ["kayit/" + h1]: kay(K1), ["lim/" + K1.uid]: sv }), true);
  check("oturumsuz kayit okunur", await call(null, "GET", "kayit/" + h1), true);
  check("kayitlar listelenemez", await call(K1, "GET", "kayit"), false);
  await wait(2100);
  check("kayit degistirilemez", await call(K1, "PATCH", "", { ["kayit/" + h1]: kay(K1, { title: "Baska" }), ["lim/" + K1.uid]: sv }), false);
  check("kayit silinemez", await call(K1, "DELETE", "kayit/" + h1), false);
  check("misafir kayit olusturamaz", await call(A, "PATCH", "", { ["kayit/" + hx()]: kay(A), ["lim/" + A.uid]: sv }), false);
  check("baskasi adina kayit yok", await call(K2, "PATCH", "", { ["kayit/" + hx()]: kay(K1), ["lim/" + K2.uid]: sv }), false);
  check("gecersiz iz reddedilir", await call(K2, "PATCH", "", { ["kayit/ABC"]: kay(K2), ["lim/" + K2.uid]: sv }), false);
  check("tarih elle yazilamaz", await call(K2, "PATCH", "", { ["kayit/" + hx()]: kay(K2, { t: 1 }), ["lim/" + K2.uid]: sv }), false);
  check("hiz siniri olmadan kayit yok", await call(K2, "PUT", "kayit/" + hx(), kay(K2)), false);
  check("gecersiz kayit lisansi reddedilir", await call(K2, "PATCH", "", { ["kayit/" + hx()]: kay(K2, { lic: "mit" }), ["lim/" + K2.uid]: sv }), false);
  check("yonetici kaydi siler", await call(Y, "DELETE", "kayit/" + h1), true);
}
console.log(bad ? bad + " test kaldi" : "hepsi gecti");
process.exit(bad ? 1 : 0);
