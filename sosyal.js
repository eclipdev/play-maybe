"use strict";
/* Sosyal katman: profil, üretici sayfası, bildirimler, ana sayfa panosu ve Keşfet'teki yaratıcılar.
   Yalnızca Google ile girenler için. Veriler Ortak.social'dan gelir, yetkiyi kurallar denetler. */
const SKILL = {
  yazar: "Hikâye yazarı",
  tasarim: "Oyun tasarımcısı",
  cizer: "Çizer",
  karakter: "Karakter tasarımcısı",
  ses: "Ses tasarımcısı",
  kod: "Programcı",
  test: "Test oyuncusu",
};
const Sosyal = (() => {
  const live = () => !!(Ortak.var && Ortak.user());
  let my = null,
    myId = null,
    inbox = [],
    following = null,
    timer = 0,
    shown = null;
  const isPic = v => typeof v === "string" && v.startsWith("data:image/jpeg;base64,");
  const initials = n =>
    String(n || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(w => w[0])
      .join("")
      .toLocaleUpperCase("tr");
  const avatar = (p, cls = "") =>
    p && isPic(p.pic)
      ? `<img class="pav ${cls}" src="${esc(p.pic)}" alt="">`
      : `<span class="pav ${cls}" aria-hidden="true">${esc(initials(p && p.name))}</span>`;
  const skills = s =>
    Object.keys(s || {})
      .filter(k => SKILL[k])
      .map(k => `<span class="tg">${SKILL[k]}</span>`)
      .join("");
  const ago = t => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "az önce";
    if (m < 60) return m + " dk önce";
    if (m < 1440) return Math.round(m / 60) + " sa önce";
    if (m < 10080) return Math.round(m / 1440) + " gün önce";
    return new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  };
  const signInBox = why =>
    `<div class="askin"><p>${why}</p><button class="btn main" type="button" data-so="in">Google ile giriş yap</button></div>`;

  /* Profil fotoğrafı: kare kırpılır, 256 piksele küçültülür, kural sınırına (≈48 KB) inene kadar sıkıştırılır. */
  async function shrink(file) {
    const img = await createImageBitmap(file);
    const n = Math.min(img.width, img.height),
      c = document.createElement("canvas");
    c.width = c.height = 256;
    c.getContext("2d").drawImage(img, (img.width - n) / 2, (img.height - n) / 2, n, n, 0, 0, 256, 256);
    for (let q = 0.86; q > 0.3; q -= 0.08) {
      const d = c.toDataURL("image/jpeg", q);
      if (d.length <= 64000) return d;
    }
    throw new Error("buyuk");
  }

  async function refresh() {
    clearInterval(timer);
    const nav = $("#bell");
    if (!live()) {
      my = myId = following = null;
      inbox = [];
      if (nav) nav.hidden = true;
      return;
    }
    if (nav) nav.hidden = false;
    try {
      myId = await Ortak.social.me();
      my = await Ortak.social.profile(myId);
    } catch (e) {}
    poll();
    /* Canlı bağlantı yerine yoklama: ücretsiz planda aynı anda ~100 bağlantı sınırı var. */
    timer = setInterval(() => document.visibilityState === "visible" && !S && poll(), 90000);
  }
  async function poll() {
    if (!live()) return;
    try {
      inbox = await Ortak.social.inbox();
    } catch (e) {
      return;
    }
    bell();
    if (!S && page === "bildirimler") drawInbox();
  }
  function bell() {
    const n = inbox.filter(x => !x.seen).length,
      b = $("#bellN");
    if (!b) return;
    b.textContent = n > 9 ? "9+" : n || "";
    b.hidden = !n;
    $("#bell").setAttribute("aria-label", n ? `Bildirimler, ${n} yeni` : "Bildirimler");
  }

  /* ---------- Bildirimler ---------- */
  const TEXT = {
    takip: () => "seni takip etmeye başladı.",
    yorum: x => `kurguna yorum yazdı${x ? `: “${esc(cut(x, 80))}”` : "."}`,
    yanit: x => `yorumuna yanıt verdi${x ? `: “${esc(cut(x, 80))}”` : "."}`,
    istek: x => `“${esc(x || "kurgun")}” ekibine katılmak istiyor.`,
    davet: x => `seni “${esc(x || "ekibine")}” ekibine çağırdı.`,
    begeni: x => `“${esc(x || "kurgun")}” devamını istiyor.`,
  };
  const target = n => (n.k === "takip" ? "#u=" + n.from : n.k === "davet" ? "#e=" + n.ref : "#t=" + n.ref);
  function drawInbox() {
    const box = $("#inboxBox");
    if (!live()) {
      box.innerHTML = signInBox(
        "Bildirimler giriş yapanlar içindir. Biri seni takip ettiğinde, kurguna yorum yazdığında ya da ekibine katılmak istediğinde burada görürsün.",
      );
      return;
    }
    box.innerHTML = inbox.length
      ? `<ul class="inbox">${inbox
          .map(
            n =>
              `<li class="${n.seen ? "" : "new"}"><a href="${esc(target(n))}"><b>${esc(n.n || "Biri")}</b> ${(TEXT[n.k] || (() => ""))(n.x)}<small>${ago(n.t)}</small></a><button class="x" type="button" data-so="del" data-id="${esc(n.id)}" aria-label="Bildirimi sil"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></li>`,
          )
          .join("")}</ul>`
      : `<p class="empty"><b>Henüz bildirim yok</b>Biri seni takip ettiğinde, kurguna yorum yazdığında ya da ekibine katılmak istediğinde burada görürsün.</p>`;
    const fresh = inbox.filter(x => !x.seen).map(x => x.id);
    if (fresh.length)
      Ortak.social
        .seen(fresh)
        .then(() => {
          inbox.forEach(x => (x.seen = true));
          bell();
        })
        .catch(() => {});
  }

  /* ---------- Profil düzenleme ---------- */
  function drawEdit() {
    const box = $("#profBox");
    if (!live()) {
      box.innerHTML = signInBox(
        "Profil açmak için Google ile giriş yap. Profilin yalnızca sen istersen toplulukta görünür.",
      );
      return;
    }
    const p = my || { name: db.name || Ortak.user().name || "", vis: "gizli", skills: {} };
    let pic = p.pic || "";
    box.innerHTML = `<form id="profF" class="pform" novalidate>
      <div class="picrow"><span id="pfPic">${avatar(p, "big")}</span><span class="two"><button class="btn" type="button" data-so="pick">Fotoğraf seç</button><button class="lnk" type="button" data-so="nopic"${pic ? "" : " hidden"}>Kaldır</button></span><input type="file" id="pfFile" accept="image/*" hidden></div>
      <label class="fl" for="pfName">Görünen ad</label><input class="field" id="pfName" maxlength="40" autocomplete="nickname" value="${esc(p.name || "")}">
      <label class="fl" for="pfBio">Hakkında</label><textarea class="field tall" id="pfBio" maxlength="300" placeholder="Ne tür oyunlar yazmayı seviyorsun? Hangi projelerde çalıştın?">${esc(p.bio || "")}</textarea>
      <label class="fl" for="pfLikes">İlgi alanları</label><input class="field" id="pfLikes" maxlength="120" placeholder="Örneğin: bulmaca, bilimkurgu, piksel sanat" value="${esc(p.likes || "")}">
      <fieldset><legend class="fl">Neler yaparsın?</legend><div class="optcs">${Object.entries(SKILL)
        .map(
          ([k, t]) =>
            `<label class="optc"><input type="checkbox" name="sk" value="${k}"${p.skills && p.skills[k] ? " checked" : ""}><span>${t}</span></label>`,
        )
        .join("")}</div></fieldset>
      <fieldset><legend class="fl">Profilini kim görsün?</legend>
        <label class="optc wide"><input type="radio" name="vis" value="gizli"${p.vis !== "acik" ? " checked" : ""}><span>Yalnızca ben<small>Kimse profilini göremez ve seni takip edemez.</small></span></label>
        <label class="optc wide"><input type="radio" name="vis" value="acik"${p.vis === "acik" ? " checked" : ""}><span>Toplulukta herkes<small>Adın, fotoğrafın, yazdıkların ve kurguların görünür. Ev adresi, okul ya da telefon yazma.</small></span></label>
        <label class="chk" id="pfAgeRow"${p.vis === "acik" ? "" : " hidden"}><input type="checkbox" id="pfAge"${p.vis === "acik" ? " checked" : ""}> 13 yaşından büyüğüm</label>
      </fieldset>
      <p class="err" id="pfE" role="status"></p>
      <div class="dacts">${my ? `<a class="btn" href="#u=${esc(myId)}">Profilime bak</a>` : ""}<button class="btn main" type="submit">Kaydet</button></div>
    </form>
    <section class="psec"><h2 class="sec" id="pfNotH">Bildirimler</h2><p class="sub">Kapattığın türde bildirim sana hiç gönderilmez.</p><div class="optcs col" id="pfNot" role="group" aria-labelledby="pfNotH"><p class="sub">Yükleniyor…</p></div></section>
    <section class="psec"><h2 class="sec">Engellediklerin</h2><ul class="blks" id="pfBlk"><li class="sub">Yükleniyor…</li></ul></section>
    ${my ? `<p class="danger"><button class="lnk" type="button" data-so="drop">Profili sil</button></p>` : ""}`;
    drawPrefs();
    drawBlocks();
    const f = $("#profF");
    f.oninput = e => {
      $("#pfE").textContent = "";
      if (e.target.name === "vis") $("#pfAgeRow").hidden = e.target.value !== "acik";
    };
    $("#pfFile").onchange = async e => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try {
        pic = await shrink(file);
        $("#pfPic").innerHTML = avatar({ pic }, "big");
        f.querySelector("[data-so=nopic]").hidden = false;
      } catch (x) {
        $("#pfE").textContent = "Bu dosya açılamadı. Başka bir fotoğraf seç.";
      }
    };
    box.onclick = async e => {
      const a = e.target.closest("[data-so]")?.dataset.so;
      if (a === "pick") $("#pfFile").click();
      else if (a === "nopic") {
        pic = "";
        $("#pfPic").innerHTML = avatar({ name: $("#pfName").value }, "big");
        e.target.hidden = true;
      } else if (a === "drop") dropAsk();
      else if (a === "unb") {
        const b = e.target.closest("button");
        b.disabled = true;
        try {
          await Ortak.social.block(b.dataset.u, false);
          toast("Engel kaldırıldı.");
          drawBlocks();
        } catch (x) {
          b.disabled = false;
          toast("Olmadı. Bağlantını kontrol et.");
        }
      }
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const name = $("#pfName").value.trim(),
        vis = f.vis.value,
        sk = {};
      f.querySelectorAll("[name=sk]:checked").forEach(c => (sk[c.value] = true));
      if (!name) return ($("#pfE").textContent = "Bir ad yaz. Takma ad da olur.");
      if (vis === "acik" && !$("#pfAge").checked)
        return ($("#pfE").textContent =
          "Topluluk 13 yaş ve üstü içindir. Daha küçüksen profilini yalnızca kendine açık tut.");
      const b = f.querySelector("[type=submit]");
      b.disabled = true;
      const next = { name, bio: $("#pfBio").value.trim(), likes: $("#pfLikes").value.trim(), skills: sk, vis, pic };
      try {
        await Ortak.social.saveProfile(next);
        my = { ...next, t: Date.now() };
        if (!pic) delete my.pic;
        toast(
          vis === "acik"
            ? "Profilin kaydedildi ve toplulukta görünüyor."
            : "Profilin kaydedildi. Yalnızca sen görüyorsun.",
        );
        drawEdit();
      } catch (x) {
        b.disabled = false;
        $("#pfE").textContent = "Kaydedilemedi. Bağlantını kontrol edip yeniden dene.";
      }
    };
  }
  /* ---------- Bildirim tercihleri ve engellenenler (Profilim) ---------- */
  const PREF = {
    takip: "Biri seni takip ettiğinde",
    yorum: "Kurguna yorum yazıldığında",
    yanit: "Yorumuna yanıt verildiğinde",
    istek: "Biri ekibine katılmak istediğinde",
    davet: "Biri seni ekibine çağırdığında",
    begeni: "Biri kurgunun devamını istediğinde",
  };
  async function drawPrefs() {
    const el = $("#pfNot");
    let off = {};
    try {
      off = await Ortak.social.prefs();
    } catch (e) {
      if (el) el.innerHTML = `<p class="sub">Tercihler yüklenemedi. Sayfayı yenileyip dene.</p>`;
      return;
    }
    if (!el || !el.isConnected) return;
    el.innerHTML = Object.entries(PREF)
      .map(
        ([k, t]) =>
          `<label class="chk"><input type="checkbox" data-pref="${k}"${off[k] === false ? "" : " checked"}> ${t}</label>`,
      )
      .join("");
    el.onchange = async e => {
      const c = e.target.closest("[data-pref]");
      if (!c) return;
      c.disabled = true;
      try {
        await Ortak.social.pref(c.dataset.pref, c.checked);
        toast(c.checked ? "Bu bildirimler yeniden açık." : "Bu bildirimler artık gelmeyecek.");
      } catch (x) {
        c.checked = !c.checked;
        toast("Kaydedilemedi. Bağlantını kontrol et.");
      }
      c.disabled = false;
    };
  }
  async function drawBlocks() {
    const el = $("#pfBlk");
    let l = [];
    try {
      l = await Ortak.social.blockedList();
    } catch (e) {
      if (el) el.innerHTML = `<li class="sub">Liste yüklenemedi. Sayfayı yenileyip dene.</li>`;
      return;
    }
    if (!el || !el.isConnected) return;
    el.innerHTML = l.length
      ? l
          .map(
            b =>
              `<li><a href="#u=${esc(b.uid)}">${esc(b.name || "Adı kaydedilmemiş kişi")}</a><button class="btn" type="button" data-so="unb" data-u="${esc(b.uid)}">Engeli kaldır</button></li>`,
          )
          .join("")
      : `<li class="sub">Kimseyi engellemedin. Engellediğin kişi seni takip edemez, sana bildirim gönderemez ve yorumlarını görmezsin.</li>`;
  }
  /* ---------- Ekibime çağır ---------- */
  function inviteAsk(uid, name) {
    const l = Ekip.all();
    dlg.innerHTML = `<h2 id="dlgT">${esc(name)} hangi ekibe çağrılsın?</h2><p class="sub">Davet bildirim olarak gider. Kabul ederse ekibe katılır, ekibin kurgularını ve sohbetini görür.</p>
      <form id="ivF"><div class="optcs col">${l
        .map(
          (t, i) =>
            `<label class="optc wide"><input type="radio" name="tm" value="${esc(t.id)}"${i ? "" : " checked"}><span>${esc(t.name)}</span></label>`,
        )
        .join(
          "",
        )}</div><p class="err" id="ivE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">Davet gönder</button></div></form>`;
    dlg.onclick = e => {
      if (e.target.closest("[data-d=x]")) dlg.close();
    };
    $("#ivF").onsubmit = async e => {
      e.preventDefault();
      const id = e.target.tm.value,
        t = l.find(x => x.id === id),
        b = e.target.querySelector("[type=submit]"),
        err = m => ((b.disabled = false), ($("#ivE").textContent = m));
      b.disabled = true;
      let team = null;
      try {
        team = await Ortak.team.get(id);
      } catch (x) {}
      if (!team) return err("Ekip açılamadı. Bağlantını kontrol et.");
      if (team.members && team.members[uid]) return err(`${name} zaten bu ekipte.`);
      if (team.closed)
        return err("Bu ekip yeni kişilere kapalı. Önce ekip sayfasında “Yeni kişi girmesin” seçeneğini kapat.");
      const ok = await Ortak.social.notify(uid, "davet", id, t.name).catch(() => false);
      if (!ok) return err("Davet gönderilemedi. Bu kişi ekip davetlerini kapatmış olabilir.");
      dlg.close();
      toast("Davet gönderildi.");
    };
    dlg.showModal();
  }
  function dropAsk() {
    dlg.innerHTML = `<h2 id="dlgT">Profilin silinsin mi?</h2><p class="sub">Profilin, takip ettiklerin ve bildirimlerin silinir. Kurguların ve ekiplerin kalır. Bu geri alınamaz.</p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn danger" type="button" data-d="ok">Profili sil</button></div>`;
    dlg.onclick = async e => {
      const d = e.target.closest("[data-d]")?.dataset.d;
      if (!d) return;
      if (d === "x") return dlg.close();
      try {
        await Ortak.social.dropProfile();
        my = null;
        inbox = [];
        bell();
        dlg.close();
        toast("Profilin silindi.");
        drawEdit();
      } catch (x) {
        toast("Silinemedi. Bağlantını kontrol et.");
      }
    };
    dlg.showModal();
  }

  /* ---------- Üretici sayfası (#u=) ---------- */
  async function drawPerson(uid) {
    const box = $("#personBox"),
      same = () => !S && page === "kisi" && shown === uid;
    shown = uid;
    box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
    if (!Ortak.var) return (box.innerHTML = `<p class="sub">Profiller bu sürümde yok.</p>`);
    let p = null,
      fr = [],
      fg = [],
      blocked = [];
    try {
      [p, fr, fg] = await Promise.all([
        Ortak.social.profile(uid),
        Ortak.social.followers(uid),
        Ortak.social.following(uid),
      ]);
      if (live()) blocked = await Ortak.social.blocked();
    } catch (e) {}
    if (!same()) return;
    if (!p) {
      box.innerHTML = `<h1>Bu profil görünmüyor</h1><p class="sub">Sahibi gizlemiş ya da silmiş olabilir.</p>`;
      return;
    }
    document.title = `${p.name} | Play Maybe`;
    const own = uid === myId,
      iFollow = myId && fr.includes(myId),
      iBlock = blocked.includes(uid);
    if (!posts.length)
      await Meydan.posts()
        .then(l => (posts = l))
        .catch(() => {});
    if (!same()) return;
    const theirs = posts.filter(x => x.u === uid);
    box.innerHTML = `<div class="prof">${avatar(p, "big")}<div><h1>${esc(p.name)}</h1><p class="tgs">${skills(p.skills)}</p>
      <p class="counts"><span><b>${fr.length}</b> takipçi</span><span><b>${fg.length}</b> takip</span><span><b>${theirs.length}</b> kurgu</span></p></div>
      <div class="two">${
        own
          ? `<a class="btn" href="#profil">Profili düzenle</a>`
          : live()
            ? iBlock
              ? `<button class="btn" type="button" data-so="unblock">Engeli kaldır</button>`
              : `<button class="btn ${iFollow ? "" : "main"}" type="button" data-so="follow" aria-pressed="${!!iFollow}">${iFollow ? "Takip ediliyor" : "Takip et"}</button>${Ekip.all().length ? `<button class="btn" type="button" data-so="invite">Ekibime çağır</button>` : ""}`
            : `<button class="btn main" type="button" data-so="in">Takip etmek için giriş yap</button>`
      }</div></div>
      ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ""}${p.likes ? `<p class="sub">İlgi alanları: ${esc(p.likes)}</p>` : ""}
      <h2 class="sec">Kurguları</h2><ul class="grid posts">${theirs.map(postCard).join("") || `<li class="empty">Toplulukta gösterdiği kurgu yok.</li>`}</ul>
      ${!own && live() && !iBlock ? `<p class="danger"><button class="lnk" type="button" data-so="block">Bu kişiyi engelle</button></p>` : ""}`;
    box.onclick = async e => {
      const b = e.target.closest("[data-so],[data-p]");
      if (!b) return;
      if (b.dataset.p) return go("#t=" + b.dataset.p);
      const a = b.dataset.so;
      if (a === "follow") {
        b.disabled = true;
        try {
          await Ortak.social.follow(uid, !iFollow);
          if (!iFollow) Ortak.social.notify(uid, "takip", myId, "");
          following = null;
          drawPerson(uid);
        } catch (x) {
          b.disabled = false;
          toast(
            my ? "Olmadı. Bağlantını kontrol et." : "Takip etmek için önce kendi profilini kaydet.",
            my ? "" : "Profilim",
            () => go("#profil"),
          );
        }
      } else if (a === "invite") inviteAsk(uid, p.name);
      else if (a === "block" || a === "unblock") {
        try {
          await Ortak.social.block(uid, a === "block", p.name);
          toast(a === "block" ? "Engellendi. Seni takip edemez ve bildirim gönderemez." : "Engel kaldırıldı.");
          drawPerson(uid);
        } catch (x) {
          toast("Olmadı. Bağlantını kontrol et.");
        }
      }
    };
  }

  /* ---------- Keşfet: yaratıcılar ---------- */
  let crowd = null,
    crowdSkill = "";
  async function drawCrowd() {
    const box = $("#crowd");
    box.innerHTML = `<div class="halls" role="group" aria-label="Yetenek">${[["", "Herkes"], ...Object.entries(SKILL)]
      .map(([k, t]) => `<button type="button" data-sk="${k}" aria-pressed="${crowdSkill === k}">${t}</button>`)
      .join("")}</div><ul class="people" id="crowdList"><li class="empty">Yükleniyor…</li></ul>`;
    try {
      crowd = await Ortak.social.people();
    } catch (e) {
      crowd = null;
    }
    paintCrowd();
  }
  function paintCrowd() {
    const l = $("#crowdList");
    if (!l) return;
    const q = (look.q || "").toLocaleLowerCase("tr");
    const list = (crowd || [])
      .filter(
        p => (!crowdSkill || (p.skills && p.skills[crowdSkill])) && (!q || p.name.toLocaleLowerCase("tr").includes(q)),
      )
      .sort((a, b) => b.t - a.t);
    l.innerHTML =
      list
        .map(
          p =>
            `<li><a class="person" href="#u=${esc(p.uid)}">${avatar(p)}<span><b>${esc(p.name)}</b><small>${
              Object.keys(p.skills || {})
                .filter(k => SKILL[k])
                .map(k => SKILL[k])
                .join(", ") || "Yetenek eklememiş"
            }</small></span></a></li>`,
        )
        .join("") ||
      `<li class="empty">${crowd === null ? "Yüklenemedi. Bağlantını kontrol et." : crowdSkill || q ? "Buna uyan kimse yok." : "<b>Henüz profilini açan yok</b>Profilini toplulukta herkese açan ilk kişi sen ol."}</li>`;
  }
  document.addEventListener("click", e => {
    const s = e.target.closest("#crowd [data-sk]");
    if (s) {
      crowdSkill = s.dataset.sk;
      document.querySelectorAll("#crowd [data-sk]").forEach(x => x.setAttribute("aria-pressed", x === s));
      paintCrowd();
    }
    if (e.target.closest("[data-so=in]")) Hesap.askIn();
  });

  /* ---------- Ana sayfa panosu ---------- */
  const GUIDE = "playmaybe-rehber";
  async function drawDash() {
    const box = $("#dash");
    if (!box) return;
    let guide = false;
    try {
      guide = !db.mine.some(s => s.m) && !localStorage.getItem(GUIDE);
    } catch (e) {}
    const parts = [];
    if (guide)
      parts.push(`<section class="guide" aria-labelledby="gT"><h2 class="sec" id="gT">Üç adımda ilk kurgun</h2><ol>
        <li><b>Başlangıcı yaz.</b> Yukarıdaki kutuya oyunun ilk anını bir iki cümleyle yaz.</li>
        <li><b>Seçenekleri ekle.</b> Oyuncu ne yapabilir? Her seçenek yeni bir sahne açar.</li>
        <li><b>Oyna ve paylaş.</b> Linki arkadaşlarına gönder, birlikte yazın ya da oynayıp fikir bıraksınlar.</li>
      </ol><button class="lnk" type="button" data-so="guide">Anladım, gizle</button></section>`);
    if (live()) {
      const fresh = inbox.filter(x => !x.seen).slice(0, 3);
      if (fresh.length)
        parts.push(
          `<section><div class="sh"><h2 class="sec">Yeni bildirimler</h2><a class="lnk" href="#bildirimler">Tümü</a></div><ul class="inbox">${fresh
            .map(
              n =>
                `<li class="new"><a href="${esc(target(n))}"><b>${esc(n.n || "Biri")}</b> ${(TEXT[n.k] || (() => ""))(n.x)}<small>${ago(n.t)}</small></a></li>`,
            )
            .join("")}</ul></section>`,
        );
      parts.push(`<section id="dashFeed"></section>`);
    } else if (Ortak.canGoogle)
      parts.push(
        `<section class="askin"><p>Giriş yaparsan bir profilin olur, beğendiğin üreticileri takip eder ve kurgularına gelen yorumlardan haberdar olursun.</p><button class="btn" type="button" data-so="in">Google ile giriş yap</button></section>`,
      );
    box.innerHTML = parts.join("");
    box.onclick = e => {
      const a = e.target.closest("[data-so]")?.dataset.so;
      if (a === "guide") {
        try {
          localStorage.setItem(GUIDE, "1");
        } catch (x) {}
        drawDash();
      } else if (e.target.closest("[data-p]")) go("#t=" + e.target.closest("[data-p]").dataset.p);
    };
    if (live()) feed();
  }
  /* Takip edilenlerin topluluktaki kurguları ve kaydedilenler: gerçek veriden, yoksa bölüm hiç çizilmez. */
  async function feed() {
    try {
      if (!myId) myId = await Ortak.social.me();
      if (!following) following = await Ortak.social.following(myId);
      const [all, saved] = await Promise.all([posts.length ? posts : Meydan.posts(), Ortak.social.saved()]);
      posts = all;
      const box = $("#dashFeed");
      if (!box || S || page !== "yaz") return;
      const fol = all.filter(p => p.u && following.includes(p.u)).slice(0, 6),
        sv = all.filter(p => saved[p.pub]).slice(0, 6);
      box.innerHTML =
        (fol.length
          ? `<div class="sh"><h2 class="sec">Takip ettiklerinden</h2><a class="lnk" href="#topluluk">Keşfet</a></div><ul class="grid posts">${fol.map(postCard).join("")}</ul>`
          : "") +
        (sv.length
          ? `<h2 class="sec">Kaydettiklerin</h2><ul class="grid posts">${sv.map(postCard).join("")}</ul>`
          : "");
    } catch (e) {}
  }

  return {
    refresh,
    poll,
    myName: () => (my && my.name) || "",
    uid: () => myId,
    hasProfile: () => !!my,
    avatar,
    drawInbox,
    drawEdit,
    drawPerson,
    drawCrowd,
    paintCrowd,
    drawDash,
    async drop(id) {
      inbox = inbox.filter(x => x.id !== id);
      bell();
      drawInbox();
      await Ortak.social.drop(id).catch(() => {});
    },
  };
})();
document.addEventListener("click", e => {
  const b = e.target.closest("#inboxBox [data-so=del]");
  if (b) Sosyal.drop(b.dataset.id);
});
