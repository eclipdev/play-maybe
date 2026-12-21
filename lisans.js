"use strict";
/* ---------- Lisans ve yazarlık kaydı ----------
   Lisans: Creative Commons 4.0 lisansları ya da "Tüm hakları saklı". Anahtarlar kurallardaki listeyle aynı (vitrin/lic).
   Yazarlık kaydı: kurgunun senaryo belgesinin SHA-256 parmak izi kayit/<iz> altına bir kez yazılır, tarihi sunucu koyar;
   aynı iz OpenTimestamps takvim sunucularına gönderilir (yalnızca 32 baytlık iz gider, metin gitmez). */
const LIC = {
  hakli: {
    ad: "Tüm hakları saklı",
    kisa: "Başkaları kurgunu Play Maybe'de oynayabilir. Kopyalamak, değiştirmek ya da kendi oyununda kullanmak için senden izin almaları gerekir.",
    oku: "Bu kurguyu Play Maybe'de oynayabilirsin. Kopyalamak, değiştirmek ya da kendi oyununda kullanmak için yazarından izin almalısın.",
    izin: [0, 0, 0],
    sart: "Senden izin almak",
  },
  by: {
    ad: "CC BY 4.0",
    kisa: "Herkes kurgunu paylaşabilir, değiştirebilir, satılan bir oyunda bile kullanabilir. Tek şart: adını yazmak.",
    oku: "Bu kurguyu paylaşabilir, değiştirebilir, satılan bir oyunda bile kullanabilirsin. Yazarın adını yazman yeter.",
    izin: [1, 1, 1],
    sart: "Adını yazmak",
    yol: "by",
  },
  bysa: {
    ad: "CC BY-SA 4.0",
    kisa: "Herkes kurgunu değiştirip satılan bir oyunda bile kullanabilir. Adını yazmaları ve ortaya çıkan işi aynı lisansla paylaşmaları gerekir.",
    oku: "Bu kurguyu değiştirip satılan bir oyunda bile kullanabilirsin. Yazarın adını yazmalı ve ortaya çıkan işi aynı lisansla paylaşmalısın.",
    izin: [1, 1, 1],
    sart: "Adını yazmak ve aynı lisansla paylaşmak",
    yol: "by-sa",
  },
  bync: {
    ad: "CC BY-NC 4.0",
    kisa: "Herkes kurgunu değiştirip kendi oyununda kullanabilir ama bundan para kazanamaz. Adını yazmaları gerekir.",
    oku: "Bu kurguyu değiştirip kendi oyununda kullanabilirsin ama bundan para kazanamazsın. Yazarın adını yazmalısın.",
    izin: [1, 1, 0],
    sart: "Adını yazmak",
    yol: "by-nc",
  },
  byncnd: {
    ad: "CC BY-NC-ND 4.0",
    kisa: "Herkes kurgunu olduğu gibi paylaşabilir. Değiştiremez ve bundan para kazanamaz. Adını yazmaları gerekir.",
    oku: "Bu kurguyu olduğu gibi paylaşabilirsin. Değiştiremez ve bundan para kazanamazsın. Yazarın adını yazmalısın.",
    izin: [1, 0, 0],
    sart: "Adını yazmak",
    yol: "by-nc-nd",
  },
  cc0: {
    ad: "CC0",
    kisa: "Kurgunu herkese bırakırsın. Adını yazmadan değiştirebilir, satabilir, istedikleri gibi kullanabilirler.",
    oku: "Bu kurguyu istediğin gibi kullanabilirsin. Yazarın adını yazman bile gerekmez.",
    izin: [1, 1, 1],
    sart: "Şart yok",
    yol: "cc0",
  },
};
const IZIN = ["Paylaşabilir", "Değiştirip kendi oyununda kullanabilir", "Para kazanabilir"];
const Lisans = (() => {
  const T = x => (typeof DIL === "undefined" ? x : DIL.cevir(x));
  const of = k => LIC[k] || LIC.hakli;
  /* Creative Commons'ın resmi sayfası, arayüz dilinde */
  const url = k => {
    const l = of(k);
    if (!l.yol) return "";
    const d = typeof DIL === "undefined" ? "tr" : DIL.kod;
    return l.yol === "cc0"
      ? `https://creativecommons.org/publicdomain/zero/1.0/deed.${d}`
      : `https://creativecommons.org/licenses/${l.yol}/4.0/deed.${d}`;
  };
  const link = k => (url(k) ? `<a href="${url(k)}" target="_blank" rel="noopener" translate="no">${of(k).ad}</a>` : of(k).ad);
  const grid = k =>
    `<ul class="izin">${IZIN.map((x, i) => `<li><span>${x}</span><b class="${of(k).izin[i] ? "ev" : "ha"}">${of(k).izin[i] ? "Evet" : "Hayır"}</b></li>`).join("")}<li><span>Şartı</span><b>${of(k).sart}</b></li></ul>`;

  /* Paylaş bölümündeki seçim: her lisans kendi cümlesiyle, seçilenin izinleri altında */
  function pick(cur) {
    const c = LIC[cur] ? cur : "hakli";
    return `<h3>Lisans</h3><p class="sub">Yazdığın metin zaten senin. Lisans, başkalarının onunla ne yapabileceğini söyler.</p><fieldset class="lic"><legend class="fl">Başkaları ne yapabilsin?</legend>${Object.entries(
      LIC,
    )
      .map(
        ([k, l]) =>
          `<label class="licp${k === c ? " on" : ""}"><input type="radio" name="lic" value="${k}" data-s="lic"${k === c ? " checked" : ""}><span><b${l.yol ? ' translate="no"' : ""}>${l.ad}</b><small>${l.kisa}</small></span></label>`,
      )
      .join("")}</fieldset>${grid(c)}${url(c) ? `<p class="sub"><span>Lisansın tam metni:</span> ${link(c)}</p>` : ""}<p class="sub">Lisansı sonradan değiştirebilirsin, ama önceki lisansla alınmış kopyalar o lisansla kalır.</p><button class="lnk" type="button" data-s="licall">Lisansları karşılaştır</button>`;
  }

  /* Bütün lisansları yan yana gösteren pencere */
  function compare() {
    dlg.innerHTML = `<h2 id="dlgT">Lisansları karşılaştır</h2><p class="sub">Creative Commons lisansları ücretsizdir, hukukçular tarafından yazılmıştır ve dünyada tanınır. Play Maybe yalnızca seçtiğin lisansı kurgunun yanında gösterir.</p><div class="licwrap"><table class="lict"><thead><tr><th scope="col">Lisans</th>${IZIN.map(x => `<th scope="col">${x}</th>`).join("")}<th scope="col">Şartı</th></tr></thead><tbody>${Object.keys(
      LIC,
    )
      .map(
        k =>
          `<tr><th scope="row">${link(k)}</th>${of(k)
            .izin.map((v, i) => `<td class="${v ? "ev" : "ha"}"><span class="lb">${IZIN[i]}</span>${v ? "Evet" : "Hayır"}</td>`)
            .join("")}<td><span class="lb">Şartı</span>${of(k).sart}</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><h3>Bilmen gerekenler</h3><ul class="licnot"><li>Fikirler lisansla korunmaz. Başkası aynı fikirle kendi hikâyesini yazabilir. Korunan, senin yazdığın metindir.</li><li>Lisans seçmezsen "Tüm hakları saklı" geçerlidir. Bu, en çok koruyan seçenektir.</li><li>Birlikte yazdığınız kurguda lisansı ekipçe konuşun: metin hepinizindir.</li><li>Biri kurallara uymazsa, yazarlık kaydın tarihi ve yazarı gösteren delildir. Kaydı Paylaş bölümünden alırsın.</li></ul><div class="dacts"><button class="btn main" type="button" data-d="x">Tamam</button></div>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    dlg.showModal();
  }

  /* Topluluk kartı ve oyun sonu için kısa satır */
  const chip = k => (LIC[k] && k !== "hakli" ? of(k).ad : "");
  const line = k => `<p class="licl"><span>Lisans:</span> ${link(k)}<br><span>${of(k).oku}</span></p>`;

  /* ---------- Yazarlık kaydı ---------- */
  const SAKLA = "playmaybe-kayit";
  const TAKVIM = ["https://a.pool.opentimestamps.org", "https://b.pool.opentimestamps.org", "https://a.pool.eternitywall.com"];
  const liste = () => {
    try {
      return JSON.parse(localStorage.getItem(SAKLA)) || {};
    } catch (e) {
      return {};
    }
  };
  const mine = id => liste()[id] || [];
  const ekle = (id, r) => {
    const l = liste();
    l[id] = [r, ...(l[id] || []).filter(x => x.h !== r.h)].slice(0, 20);
    try {
      localStorage.setItem(SAKLA, JSON.stringify(l));
    } catch (e) {}
  };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const iz = async text => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const b64 = u => btoa(String.fromCharCode(...u));
  /* OpenTimestamps: takvim sunucusunun yanıtı, parmak izinin zaman damgasıdır. Dosya = başlık + sürüm + sha256 + iz + yanıt. */
  const BASLIK = [
    0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f,
    0x6f, 0x66, 0x00, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
  ];
  async function damga(d) {
    for (const t of TAKVIM) {
      try {
        const c = new AbortController(),
          z = setTimeout(() => c.abort(), 12000);
        const r = await fetch(t + "/digest", { method: "POST", body: d, signal: c.signal });
        clearTimeout(z);
        if (!r.ok) continue;
        const y = new Uint8Array(await r.arrayBuffer());
        if (!y.length) continue;
        return b64(Uint8Array.from([...BASLIK, 0x01, 0x08, ...new Uint8Array(d), ...y]));
      } catch (e) {}
    }
    return "";
  }

  const when = t =>
    new Date(t).toLocaleString(typeof DIL === "undefined" ? "tr" : DIL.yer, {
      dateStyle: "long",
      timeStyle: "long",
    });

  function section(s) {
    if (!Ortak.var) return "";
    const l = mine(s.id);
    return `<h3>Yazarlık kaydı</h3><p class="sub">Kurgunun şu anki halinin parmak izini alır, tarihini Play Maybe'ye ve bağımsız bir zaman damgasına kaydeder. Biri kurgunu kopyalarsa, senin daha önce yazdığını bu belgeyle gösterebilirsin.</p><button class="btn main" type="button" data-s="kayit">Kaydı oluştur</button>${
      l.length
        ? `<ul class="kayitl">${l
            .map(
              r =>
                `<li><span><b>${esc(when(r.t))}</b><small translate="no">${esc(r.h.slice(0, 16))}…</small></span><button class="btn" type="button" data-s="belge" data-k="${esc(r.h)}">Belgeyi indir</button></li>`,
            )
            .join("")}</ul>`
        : ""
    }<p class="sub">Belge, metnin o tarihte var olduğunu ve senin hesabınla kaydedildiğini gösteren bir delildir; mahkeme kararı yerine geçmez. Kurguyu değiştirdikçe yeni bir kayıt alabilirsin.</p><p class="sub"><a href="dogrula.html" target="_blank" rel="noopener">Bir belgeyi doğrula</a></p>`;
  }

  async function create(s, b) {
    if (!Ortak.user()) {
      toast("Yazarlık kaydı için Google ile giriş yap. Kayıt hesabına bağlanır.");
      Hesap.askIn();
      return;
    }
    b.disabled = true;
    b.textContent = "Kaydediliyor…";
    try {
      const text = Kontrol.doc(s),
        d = await iz(text),
        h = hex(d),
        v = {
          title: String(s.title || T("Adsız kurgu")).slice(0, 60),
          by: [...String(db.name || Ortak.user().name || "Adsız")].slice(0, 24).join(""),
          lic: s.post && LIC[s.post.lic] ? s.post.lic : "hakli",
        };
      /* Aynı metin daha önce kaydedildiyse eski kayıt geçerlidir (daha erken tarih). */
      let r = await Ortak.kayit.al(h).catch(() => null);
      if (!r) {
        try {
          await Ortak.kayit.yaz(h, v);
        } catch (e) {
          await new Promise(z => setTimeout(z, 2300));
          await Ortak.kayit.yaz(h, v);
        }
        r = await Ortak.kayit.al(h);
      }
      if (!r) throw new Error("kayit");
      const ots = await damga(d);
      const k = { h, t: r.t, title: r.title, by: r.by, lic: r.lic || "hakli", ots, text };
      ekle(s.id, { h, t: r.t, ots });
      belge(k);
      if (!ots) toast("Zaman damgası alınamadı; belge yine de Play Maybe kaydını gösterir.");
    } catch (e) {
      toast("Kayıt oluşturulamadı. Bağlantını kontrol edip yeniden dene.");
    }
    drawSheet();
  }

  /* Daha önce alınmış kaydın belgesi: metin bu cihazdaki kurgudan yeniden üretilir, iz tutmazsa uyarılır. */
  async function again(s, h) {
    const r0 = mine(s.id).find(x => x.h === h);
    const text = Kontrol.doc(s);
    if (hex(await iz(text)) !== h) {
      toast("Kurgu bu kayıttan sonra değişti. Belgesi kayıt günü indirilen dosyadadır; yeni hali için yeni kayıt al.");
      return;
    }
    const r = await Ortak.kayit.al(h).catch(() => null);
    if (!r) {
      toast("Kayıt okunamadı. Bağlantını kontrol et.");
      return;
    }
    belge({ h, t: r.t, title: r.title, by: r.by, lic: r.lic || "hakli", ots: (r0 && r0.ots) || "", text });
  }

  /* Tek dosyalık belge: kayıt bilgisi, kurgunun tam metni, zaman damgası. Doğrulama sayfası bu dosyayı okur. */
  function belge(k) {
    const e = x => esc(T(x)),
      veri = JSON.stringify({ v: 1, h: k.h, t: k.t, title: k.title, by: k.by, lic: k.lic, ots: k.ots, text: k.text }).replace(
        /</g,
        "\\u003c",
      ),
      ad = String(k.title || "kurgu")
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .slice(0, 40),
      lu = url(k.lic);
    const html = `<!doctype html>
<html lang="${typeof DIL === "undefined" ? "tr" : DIL.kod}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e("Yazarlık kaydı")}: ${esc(k.title)}</title>
<style>
body{font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#17151c;background:#fff;margin:0;padding:24px max(16px,env(safe-area-inset-left,0px))}
main{max-width:720px;margin:0 auto}
h1{font-size:26px;margin:0 0 4px}
.k{border:2px solid #17151c;border-radius:12px;padding:16px 18px;margin:18px 0}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}
dt{font-weight:600}
dd{margin:0;overflow-wrap:anywhere}
code{font-family:ui-monospace,Consolas,monospace;font-size:14px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f2f7;border-radius:10px;padding:14px;font-size:14px}
button{font:inherit;padding:8px 14px;border-radius:10px;border:2px solid #17151c;background:#fff;cursor:pointer;margin:4px 8px 4px 0}
small{color:#555}
@media print{button,.yok{display:none}body{padding:0}pre{background:none;border:1px solid #ccc}}
</style>
</head>
<body>
<main>
<h1>${e("Yazarlık kaydı")}</h1>
<small>Play Maybe, playmaybe.com</small>
<div class="k"><dl>
<dt>${e("Eser")}</dt><dd>${esc(k.title)}</dd>
<dt>${e("Yazar")}</dt><dd>${esc(k.by)}</dd>
<dt>${e("Kayıt tarihi")}</dt><dd>${esc(when(k.t))}</dd>
<dt>${e("Lisans")}</dt><dd>${lu ? `<a href="${lu}">${esc(of(k.lic).ad)}</a>` : esc(T(of(k.lic).ad))}</dd>
<dt>${e("Parmak izi (SHA-256)")}</dt><dd><code>${k.h}</code></dd>
<dt>${e("Zaman damgası")}</dt><dd>${k.ots ? "OpenTimestamps" : e("Alınamadı")}</dd>
</dl></div>
<h2>${e("Bu belge neyi gösterir?")}</h2>
<p>${e("Aşağıdaki metin, yukarıdaki tarihte Play Maybe'de bu yazar adıyla kaydedildi. Metnin tek harfi bile değişse parmak izi değişir; bu yüzden parmak izi tutan metin, kayıt günündeki metnin aynısıdır.")}</p>
<p>${e("Belge bir delildir; mahkeme kararı ya da tescil yerine geçmez. Fikirleri değil, yazılmış metni gösterir.")}</p>
<h2>${e("Nasıl doğrulanır?")}</h2>
<p>${e("Bu dosyayı playmaybe.com/dogrula.html sayfasına bırak. Sayfa metnin parmak izini yeniden hesaplar ve Play Maybe'deki kayıtla karşılaştırır.")}</p>
${k.ots ? `<p>${e("Play Maybe'den bağımsız doğrulama için opentimestamps.org sitesine eser metnini ve zaman damgası dosyasını bırak. Zaman damgasının Bitcoin'e işlenmesi birkaç saat sürer; o zamana kadar bekliyor görünür.")}</p>` : ""}
<p class="yok"><button type="button" id="m">${e("Eser metnini indir")}</button>${k.ots ? `<button type="button" id="o">${e("Zaman damgasını indir (.ots)")}</button>` : ""}</p>
<h2>${e("Eser metni")}</h2>
<pre>${esc(k.text)}</pre>
</main>
<script type="application/json" id="pm-kayit">${veri}</script>
<script>
(function(){var k=JSON.parse(document.getElementById("pm-kayit").textContent);
function dl(n,b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();a.remove();}
var ad=${JSON.stringify(ad)};
document.getElementById("m").onclick=function(){dl(ad+".txt",new Blob([k.text],{type:"text/plain;charset=utf-8"}));};
var o=document.getElementById("o");if(o)o.onclick=function(){var s=atob(k.ots),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);dl(ad+".txt.ots",new Blob([u]));};})();
</script>
</body>
</html>
`;
    menu(k, html, ad);
  }

  const indir = (n, b) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = n;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  /* Belge hazır olunca biçimi kişi seçer: PDF (yazdırma penceresi), doğrulanabilir HTML, düz metin, zaman damgası. */
  function menu(k, html, ad) {
    const sat = (d, t, a) => `<li class="inv"><span><b>${t}</b><small>${a}</small></span><button class="btn${d === "pdf" ? " main" : ""}" type="button" data-b="${d}">İndir</button></li>`;
    dlg.innerHTML = `<h2 id="dlgT">Belgen hazır</h2><p class="sub">Hangi biçimde saklamak istersin? İstersen hepsini indir.</p><ul class="belgel">${sat("pdf", "PDF", "Yazdırma penceresi açılır. Hedef olarak “PDF olarak kaydet”i seç.")}${sat("html", "Doğrulanabilir belge (HTML)", "Doğrulama sayfası bu dosyayı okur. Saklaman en çok önerilen biçim.")}${sat("txt", "Eser metni (.txt)", "Kaydedilen metnin kendisi. Doğrulama sayfasına bu dosya da bırakılabilir.")}${k.ots ? sat("ots", "Zaman damgası (.ots)", "opentimestamps.org'da eser metniyle birlikte Play Maybe'den bağımsız doğrulanır.") : ""}</ul><div class="dacts"><button class="btn" type="button" data-d="x">Kapat</button></div>`;
    dlg.querySelector("[data-d]").onclick = () => dlg.close();
    dlg.querySelectorAll("[data-b]").forEach(
      b =>
        (b.onclick = () => {
          const d = b.dataset.b;
          if (d === "html") indir(`${ad}-yazarlik-kaydi.html`, new Blob([html], { type: "text/html;charset=utf-8" }));
          else if (d === "txt") indir(`${ad}.txt`, new Blob([k.text], { type: "text/plain;charset=utf-8" }));
          else if (d === "ots") {
            const t = atob(k.ots);
            indir(`${ad}.txt.ots`, new Blob([Uint8Array.from(t, c => c.charCodeAt(0))]));
          } else pdf(html);
        }),
    );
    dlg.showModal();
  }

  /* Belgeyi gizli bir çerçevede açıp yazdırma penceresini çağırır; kişi "PDF olarak kaydet"i seçer. */
  function pdf(html) {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;width:0;height:0;border:0;left:-9999px";
    document.body.appendChild(f);
    const d = f.contentDocument;
    d.open();
    d.write(html.replace(/<script[\s\S]*?<\/script>/g, m => (m.includes('id="pm-kayit"') ? m : "")));
    d.close();
    setTimeout(() => {
      try {
        f.contentWindow.focus();
        f.contentWindow.print();
      } catch (e) {
        toast("Yazdırma açılamadı. HTML belgesini indirip tarayıcıda açarak yazdırabilirsin.");
      }
      setTimeout(() => f.remove(), 60000);
    }, 300);
  }

  return { pick, compare, chip, line, section, create, again };
})();
