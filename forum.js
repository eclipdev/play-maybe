"use strict";
/* Forum: oyun ekiplerinin soru sorduğu, ekip aradığı, fikir ve kurgu paylaştığı konular.
   Okumak için giriş gerekmez (anonim oturum yeter); yazmak için Google ile giriş gerekir.
   Veri yalnızca Play Maybe'nin kendi Firebase veritabanında durur. Kullanıcı metni esc() ile basılır. */
const Forum = (() => {
  const KAT = { soru: "Soru", fikir: "Fikir", ekip: "Ekip arıyorum", paylas: "Kurgumu paylaşıyorum", diger: "Diğer" };
  const GIZLE = 3; /* bu kadar bildirim alan yazı yalnız yöneticiye görünür */
  let filtre = "";
  const yazar = () => Ortak.var && Ortak.user();
  const sayi = x => Object.keys(x || {}).length;
  const gorunur = x => sayi(x.r) < GIZLE || isAdmin();
  const benim = x => yazar() && x.u === Ortak.user().uid;
  const girisKutusu = why =>
    Ortak.canGoogle
      ? `<div class="askin"><p>${why}</p><button class="btn main" type="button" data-fo="in">Google ile giriş yap</button></div>`
      : "";
  const yok = `<p class="sub">Forum için internet bağlantısı gerekir.</p>`;

  async function liste() {
    const box = $("#forumBox");
    if (!Ortak.var) return (box.innerHTML = yok);
    const form = yazar()
      ? `<form class="fyeni" id="fYeni"><h2 class="sec">Konu aç</h2>
        <label class="flbl">Konu türü<select class="field" id="fK">${Object.entries(KAT)
          .map(([k, t]) => `<option value="${k}">${t}</option>`)
          .join("")}</select></label>
        <label class="flbl">Başlık<input class="field" id="fB" maxlength="100" minlength="3" required placeholder="Korku oyunumuza yazar arıyoruz"></label>
        <label class="flbl">Metin<textarea class="field" id="fX" maxlength="2000" rows="4" required placeholder="Ne arıyorsun, ne sormak istiyorsun? Ayrıntı yazarsan yanıt gelmesi kolaylaşır."></textarea></label>
        <div class="dacts"><button class="btn main" type="submit">Konuyu aç</button></div></form>`
      : girisKutusu("Konu açmak ve yanıt yazmak için giriş yap. Okumak için gerekmez.");
    box.innerHTML = `<p class="sub">Soru sor, ekip arkadaşı bul, fikrini ya da kurguna yorum iste. Kurallar <a href="gizlilik.html">gizlilik ve topluluk kuralları</a> sayfasında.</p>
      <div class="fkat" role="group" aria-label="Konu türü"><button type="button" class="chip" data-fk="" aria-pressed="${!filtre}">Hepsi</button>${Object.entries(
        KAT,
      )
        .map(([k, t]) => `<button type="button" class="chip" data-fk="${k}" aria-pressed="${filtre === k}">${t}</button>`)
        .join("")}</div>
      <ul class="flist" id="fList"><li class="sub">Yükleniyor…</li></ul>${form}`;
    try {
      const l = (await Ortak.forum.konular()).filter(gorunur).filter(x => !filtre || x.k === filtre);
      if (page !== "forum") return;
      $("#fList").innerHTML =
        l
          .map(
            x =>
              `<li><a href="#f=${esc(x.id)}"><span class="tg">${KAT[x.k] || ""}</span><b translate="no">${esc(x.b)}</b><small><span translate="no">${esc(x.n)}</span>, ${day(x.t)}${isAdmin() && sayi(x.r) ? `, ${sayi(x.r)} bildirim` : ""}</small></a></li>`,
          )
          .join("") || `<li class="sub">${filtre ? "Bu türde henüz konu yok." : "Henüz konu yok. İlk konuyu sen aç."}</li>`;
    } catch (e) {
      $("#fList").innerHTML = `<li class="sub">Konular okunamadı. Bağlantını kontrol et.</li>`;
    }
  }

  async function konu(id) {
    const box = $("#konuBox");
    if (!Ortak.var) return (box.innerHTML = yok);
    box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
    let k, y;
    try {
      [k, y] = await Promise.all([Ortak.forum.konu(id), Ortak.forum.yanitlar(id)]);
    } catch (e) {
      box.innerHTML = `<p class="sub">Konu okunamadı. Bağlantını kontrol et.</p>`;
      return;
    }
    if (page !== "konu") return;
    if (!k || !gorunur(k)) {
      box.innerHTML = `<h1>Bu konu yok</h1><p class="sub">Silinmiş ya da linki eksik olabilir.</p><p><a class="btn" href="#forum">Foruma dön</a></p>`;
      return;
    }
    document.title = `${k.b} | Play Maybe`;
    const acts = (x, r) =>
      benim(x) || isAdmin()
        ? `<button class="lnk" type="button" data-fo="${r ? "ysil" : "sil"}">Sil</button>`
        : yazar()
          ? `<button class="lnk" type="button" data-fo="${r ? "ybil" : "bil"}">Bildir</button>`
          : "";
    const not = x => (isAdmin() && sayi(x.r) ? ` <small>${sayi(x.r)} bildirim</small>` : "");
    y = y.filter(gorunur);
    box.innerHTML = `<p><a class="lnk" href="#forum">Forum</a></p>
      <article class="fkonu"><span class="tg">${KAT[k.k] || ""}</span><h1 translate="no">${esc(k.b)}</h1>
      <p class="sub"><span translate="no">${esc(k.n)}</span>, ${day(k.t)}${not(k)}</p>
      <p class="fx" translate="no">${esc(k.x)}</p><span class="cacts">${acts(k)}</span></article>
      <h2 class="sec">Yanıtlar</h2>
      <ul class="talk">${
        y
          .map(
            r =>
              `<li data-r="${esc(r.id)}"><b translate="no">${esc(r.n)}</b> <small>${day(r.t)}</small>${not(r)}<p translate="no">${esc(r.x)}</p><span class="cacts">${acts(r, true)}</span></li>`,
          )
          .join("") || `<li class="sub">Henüz yanıt yok.</li>`
      }</ul>
      ${
        yazar()
          ? `<form id="fY"><textarea class="field" id="fYx" maxlength="1000" rows="3" required aria-label="Yanıtın" placeholder="Yanıtını yaz"></textarea><div class="dacts"><button class="btn main" type="submit">Yanıtla</button></div></form>`
          : girisKutusu("Yanıt yazmak için giriş yap.")
      }`;
    box.dataset.id = id;
  }

  /* Tıklamalar ve formlar: tek dinleyici, iki sayfa. */
  async function tik(e) {
    const f = e.target.closest("[data-fk]");
    if (f) {
      filtre = f.dataset.fk;
      return liste();
    }
    const a = e.target.closest("[data-fo]")?.dataset.fo;
    if (!a) return;
    if (a === "in") return Hesap.askIn();
    const id = $("#konuBox").dataset.id,
      r = e.target.closest("[data-r]")?.dataset.r;
    /* Silme iki basışla olur: ilk basış düğmeyi onaya çevirir. */
    if (a === "sil" || a === "ysil") {
      const b = e.target.closest("[data-fo]");
      b.dataset.fo = a + "2";
      b.textContent = a === "sil" ? "Konu ve yanıtları silinsin: yeniden bas" : "Silmek için yeniden bas";
      return;
    }
    try {
      if (a === "sil2") {
        await Ortak.forum.sil(id);
        toast("Konu silindi.");
        go("#forum");
      } else if (a === "ysil2") {
        await Ortak.forum.yanitSil(id, r);
        toast("Yanıt silindi.");
        konu(id);
      } else {
        await Ortak.forum.bildir(id, a === "ybil" ? r : "");
        toast("Bildirildi. Yöneticiler inceleyecek.");
      }
    } catch (err) {
      toast("Olmadı. Bağlantını kontrol et.");
    }
  }
  async function gonder(e) {
    e.preventDefault();
    const b = e.target.querySelector("[type=submit]");
    b.disabled = true;
    try {
      if (e.target.id === "fYeni") {
        const id = await Ortak.forum.ac($("#fK").value, $("#fB").value.trim(), $("#fX").value.trim());
        toast("Konu açıldı.");
        go("#f=" + id);
      } else {
        const id = $("#konuBox").dataset.id;
        await Ortak.forum.yanitla(id, $("#fYx").value.trim());
        await konu(id);
      }
    } catch (err) {
      toast("Gönderilemedi. Bağlantını kontrol et ve biraz sonra yeniden dene.");
      b.disabled = false;
    }
  }
  for (const s of ["#forumBox", "#konuBox"]) {
    $(s).addEventListener("click", tik);
    $(s).addEventListener("submit", gonder);
  }
  return { liste, konu };
})();
