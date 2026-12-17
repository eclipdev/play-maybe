"use strict";
/* Yönetim paneli: kullanım sayıları, hatalar, bildirilen içerik ve yönetici listesi.
   Yöneticiler: Eclip hesabı ve Firebase konsolunda /yoneticiler altına eklenen e-postalar.
   Yetki tarayıcıda değil database.rules.json içinde denetlenir; buradaki kontrol yalnızca menüyü gösterir. */
let yonetici = { e: null, ok: false };
const isAdmin = () => {
  const u = Ortak.var && Ortak.user();
  return !!u && (u.email === Ortak.admin || (yonetici.e === u.email && yonetici.ok));
};
/* Girişten sonra bir kez sorulur; sonuç değişince menü yeniden çizilir. */
function adminDenetle(email, sonra) {
  if (!email || yonetici.e === email) return;
  yonetici = { e: email, ok: false };
  Ortak.yoneticiMi(email).then(ok => {
    if (yonetici.e !== email || !ok) return;
    yonetici.ok = true;
    sonra();
    if (["yonetim", "sayilar", "bildirilen"].includes(page)) showPage();
  });
}
const ONLY = `<p class="sub">Bu sayfa yalnızca yönetici hesaplarıyla açılır.</p>`;

/* ---------- Panel ---------- */
async function drawPanel() {
  const box = $("#panelBox");
  if (!isAdmin()) {
    box.innerHTML = ONLY;
    return;
  }
  box.innerHTML = `<div class="dacts panelacts"><a class="btn main" href="#sayilar">Kullanım sayıları</a><a class="btn" href="#bildirilen">Bildirilenler</a></div>
<h2 class="sec">Yöneticiler</h2><div id="admList"><p class="sub">Yükleniyor…</p></div>
<h2 class="sec">Yönetici eklemek</h2>
<ol class="adim"><li>Firebase konsolunda Play Maybe projesini aç, Realtime Database bölümüne gir.</li><li>Kökte <b translate="no">yoneticiler</b> düğümü yoksa ekle.</li><li>Altına kişinin e-postasını anahtar olarak ekle, değeri <b translate="no">true</b> olsun. Anahtarda nokta yerine virgül yazılır: <b translate="no">ad,soyad@gmail,com</b></li><li>Kişi siteye o Google hesabıyla girince hesap menüsünde Yönetim paneli görünür.</li></ol>
<p class="sub">Yöneticiyi kaldırmak için aynı satırı sil. Liste siteden değiştirilemez.</p>
<h2 class="sec">Arama motorları</h2>
<p class="sub">Site haritası: <a href="sitemap.xml" target="_blank" rel="noopener" translate="no">playmaybe.com/sitemap.xml</a>. Google Search Console ve Bing Webmaster Tools'a bu adres eklenir.</p>`;
  try {
    const l = await Ortak.yoneticiler();
    $("#admList").innerHTML = `<ul class="flags" translate="no">${[Ortak.admin, ...l.filter(x => x !== Ortak.admin)]
      .map(e => `<li><b>${esc(e)}</b></li>`)
      .join("")}</ul>`;
  } catch (e) {
    $("#admList").innerHTML = `<p class="sub">Liste okunamadı. Bağlantını kontrol et.</p>`;
  }
}

/* ---------- Hata sayımı ----------
   Sunucuya yalnızca dosya adı ve satır numarası gider: hata metni, kurgu ve kimlik gitmez. */
const faulted = new Set();
function fault(stack) {
  if (!Ortak.var) return;
  const m = String(stack || "").match(/\/([a-z]{2,12})\.js(?:\?[^:\s]*)?:(\d{1,4})/);
  if (!m) return;
  const k = m[1] + "-" + m[2];
  if (faulted.has(k) || faulted.size > 4) return;
  faulted.add(k);
  Ortak.fault(k);
}
addEventListener("error", e => fault(e.error && e.error.stack ? e.error.stack : `${e.filename}:${e.lineno}`));
addEventListener("unhandledrejection", e => fault(e.reason && e.reason.stack));

/* ---------- Sayılar ---------- */
async function drawNums() {
  const box = $("#numBox");
  if (!isAdmin()) {
    box.innerHTML = ONLY;
    return;
  }
  box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
  try {
    const from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10),
      [t, f] = await Promise.all([Ortak.nums(from), Ortak.faults(from)]),
      total = x => {
        const sum = {};
        for (const d in x) for (const k in x[d]) sum[k] = (sum[k] || 0) + x[d][k];
        return sum;
      },
      sum = total(t),
      bad = Object.entries(total(f))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15),
      top = sum.ilk || 0,
      part = k =>
        top && ["kurgu", "sahne5", "davet", "donus1", "donus7"].includes(k)
          ? `%${Math.round((100 * (sum[k] || 0)) / top)}`
          : "",
      table = rows =>
        `<table class="nums"><tbody>${rows.map(([n, p, v]) => `<tr><th scope="row">${n}</th><td>${p}</td><td>${v}</td></tr>`).join("")}</tbody></table>`;
    box.innerHTML = `<p class="sub">Son 30 gün. Yüzdeler ilk kez gelenlere göre. Sayaçlar kişi değil tarayıcı sayar.</p>${table(Object.entries(SAY).map(([k, n]) => [n, part(k), sum[k] || 0]))}<h2 class="sec">Hatalar</h2>${
      bad.length
        ? `<p class="sub">Dosya, satır ve kaç kez olduğu. Satır numaraları o günkü sürüme aittir.</p>${table(bad.map(([k, n]) => [esc(k.replace("-", ".js, satır ")), "", n]))}`
        : `<p class="sub">Son 30 günde ziyaretçilerde hata görülmedi.</p>`
    }`;
  } catch (e) {
    box.innerHTML = `<p class="sub">Sayılar okunamadı. Bağlantını kontrol et.</p>`;
  }
}

/* ---------- Bildirilen içerik ---------- */
async function drawFlags() {
  const box = $("#flagBox");
  if (!isAdmin()) {
    box.innerHTML = ONLY;
    return;
  }
  box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
  let f, bans;
  try {
    f = await Ortak.flagged();
    bans = await Promise.all(
      (await Ortak.bans()).map(async pub => ({ pub, title: (await Ortak.fetchPlay(pub).catch(() => null))?.title })),
    );
  } catch (e) {
    box.innerHTML = `<p class="sub">Liste okunamadı. Bağlantını kontrol et.</p>`;
    return;
  }
  const acts = l =>
      `<span class="dacts">${l.map(([k, t]) => `<button class="btn" type="button" data-f="${k}">${t}</button>`).join("")}</span>`,
    hid = n => (n >= 3 ? ", topluluktan gizlendi" : "");
  box.innerHTML = `<h2 class="sec">Kurgular</h2><ul class="flags">${
    f.posts
      .map(
        p =>
          `<li data-p="${esc(p.pub)}"><b>${esc(p.title || "Adsız kurgu")}</b><p>${esc(p.line || "")}</p>${p.note ? `<p>${esc(p.note)}</p>` : ""}<small>${esc(p.by)}, ${p.r} bildirim${hid(p.r)}</small>${acts(
            [
              ["open", "Aç"],
              ["okp", "Sorun yok"],
              ["ban", "Topluluktan kaldır"],
            ],
          )}</li>`,
      )
      .join("") || `<li class="sub">Bildirilen kurgu yok.</li>`
  }</ul>
    <h2 class="sec">Yorumlar</h2><ul class="flags">${
      f.talk
        .map(
          c =>
            `<li data-p="${esc(c.pub)}" data-c="${esc(c.id)}"><b>${esc(c.by)}</b><p>${esc(c.text)}</p><small>${day(c.t)}, ${c.n} bildirim${hid(c.n)}</small>${acts(
              [
                ["open", "Kurguyu aç"],
                ["okc", "Sorun yok"],
                ["cut", "Yorumu sil"],
              ],
            )}</li>`,
        )
        .join("") || `<li class="sub">Bildirilen yorum yok.</li>`
    }</ul>
    ${bans.length ? `<h2 class="sec">Kaldırdıkların</h2><ul class="flags">${bans.map(b => `<li data-p="${esc(b.pub)}"><b>${esc(b.title || "Silinmiş kurgu")}</b>${acts([["unban", "Yeniden izin ver"]])}</li>`).join("")}</ul>` : ""}`;
  box.onclick = async e => {
    const b = e.target.closest("[data-f]");
    if (!b) return;
    const li = b.closest("li"),
      p = li.dataset.p,
      c = li.dataset.c,
      a = b.dataset.f;
    if (a === "open") {
      go("#t=" + p);
      return;
    }
    b.disabled = true;
    try {
      await {
        okp: () => Ortak.clearPost(p),
        ban: () => Ortak.ban(p),
        okc: () => Ortak.clearComment(p, c),
        cut: () => Ortak.cutComment(p, c),
        unban: () => Ortak.unban(p),
      }[a]();
      posts = posts.filter(x => x.pub !== p);
      toast(
        {
          okp: "Kurgu toplulukta kalıyor.",
          ban: "Kurgu kaldırıldı. Yazarı yeniden yayınlayamaz.",
          okc: "Yorum yerinde kalıyor.",
          cut: "Yorum silindi.",
          unban: "Yazarı yeniden yayınlayabilir.",
        }[a],
      );
      drawFlags();
    } catch (x) {
      b.disabled = false;
      toast("Olmadı. Bağlantını kontrol et.");
    }
  };
}
