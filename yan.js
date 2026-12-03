"use strict";
/* ---------- Yan sayfa: Kontrol, Plan, Dışa aktar, Paylaş ---------- */
const sheet = { tab: null, deep: null, out: null, in: null },
  SH = $("#sheet"),
  DOCK = matchMedia("(min-width:1100px)"),
  HEAD = { sohbet: "Sohbet", kontrol: "Kontrol", plan: "Plan", disa: "Dışa aktar", paylas: "Paylaş" };
function openSheet(t) {
  const w = vw(),
    had = sheet.tab;
  sheet.tab = t;
  document.body.classList.toggle("dock", !!t);
  SH.classList.toggle("chatty", t === "sohbet");
  /* Panel açılınca yüzey daralır; kamera o anki görüntüden yeni ortaya kayar. */
  if (S && L && vw() !== w) {
    cam.x.x += (vw() - w) / 2 / Math.exp(cam.z.x);
    if (!dragging) aim(true);
    run();
  }
  SH.classList.toggle("in", !!t);
  SH.inert = !t;
  SH.style.transform = "";
  if (S) bar();
  $("#shareBtn").setAttribute("aria-pressed", t === "paylas");
  if (t) {
    drawSheet(true);
    if (t === "paylas") incoming();
    if (t === "sohbet" && fine && had !== t) Sohbet.focus();
  }
}
function drawSheet(top) {
  if (!sheet.tab || !S || play) return;
  if (sheet.tab === "sohbet") {
    $("#sheetT").textContent = HEAD.sohbet;
    Sohbet.draw();
    return;
  }
  const b = $("#sheetB"),
    y = b.scrollTop,
    f = b.contains(document.activeElement) && document.activeElement.id;
  $("#sheetT").textContent = HEAD[sheet.tab];
  b.innerHTML = { kontrol: vKontrol, plan: vPlan, disa: vDisa, paylas: vPaylas }[sheet.tab]();
  b.scrollTop = top ? 0 : y;
  if (f) document.getElementById(f)?.focus({ preventScroll: true });
}
let dst = 0;
const later = () => {
  clearTimeout(dst);
  dst = setTimeout(() => {
    if (!SH.contains(document.activeElement) || document.activeElement.tagName === "BUTTON") drawSheet();
  }, 350);
};
$("#world").addEventListener("input", later);
$("#world").addEventListener("click", later);

const finding = (x, i, d) =>
  `<li class="fi"><button class="go" type="button" data-s="go" data-at="${x.at}"><b>${esc(x.title)}</b><span>${esc(x.text)}</span></button>${x.fix ? `<button class="btn" type="button" data-s="${d ? "deepfix" : "fix"}" data-i="${i}">${esc(x.fix.label)}</button>` : ""}</li>`;
function vKontrol() {
  const c = Kontrol.check(S),
    h = c.filter(x => x.level === "hata"),
    o = c.filter(x => x.level !== "hata"),
    d = sheet.deep;
  return `${h.length ? `<ul>${h.map(x => finding(x, c.indexOf(x))).join("")}</ul>` : `<p class="ok">Yarım yol, kopuk seçim ya da zaman hatası yok.</p>`}${o.length ? `<h3>Düşünmek istersen</h3><ul>${o.map(x => finding(x, c.indexOf(x))).join("")}</ul>` : ""}
  <h3>Hikâye tutarlı mı?</h3><p class="sub">Yapay zekâ kurgunun tamamını okur; ölen karakterin geri dönmesi gibi çelişkileri bulup düzeltme önerir.</p><button class="btn" type="button" data-s="deep" style="margin-top:10px">Tutarlılığı denetle</button>
  ${d && d.id === S.id ? (d.items.length ? `<ul style="margin-top:14px">${d.items.map((x, i) => finding(x, i, true)).join("")}</ul>` : `<p class="ok" style="margin-top:14px">Çelişki bulunmadı.</p>`) : ""}`;
}
async function deepCheck() {
  const st = S,
    r = await askAI(
      `Dallanan bir oyun kurgusunun tutarlılığını denetle. Her yolu ayrı düşün: bir çelişki ancak aynı yol üzerindeki sahneler arasında varsa gerçektir. Ölen ya da giden karakterin dönmesi, bilinmeyen bir şeyin biliniyor sayılması, yer ve zaman uyuşmazlığı, sebepsiz davranış ara. Emin olmadığını yazma, en çok 6 bulgu ver. ${RULE}
Kurgu: ${Kontrol.compact(S)}
Yalnızca JSON dizi: [{"sahne":"sahne id","sorun":"en çok 8 kelimelik başlık","aciklama":"tek cümle","yeniMetin":"sahnenin çelişkiyi gideren, üslubu koruyan yeni metni"}]. Çelişki yoksa [].`,
      { json: true },
    );
  if (!S || S.id !== st.id) return;
  sheet.deep = {
    id: S.id,
    items: (Array.isArray(r) ? r : [])
      .slice(0, 6)
      .filter(x => S.scenes[x.sahne])
      .map(x => ({
        at: x.sahne,
        title: s1(x.sorun, 90),
        text: s1(x.aciklama, 260) + (x.yeniMetin ? ` Öneri: “${s1(x.yeniMetin, 600)}”` : ""),
        fix: x.yeniMetin ? { label: "Öneriyi uygula", text: s1(x.yeniMetin, 600) } : null,
      })),
  };
  drawSheet();
}
function applyFix(f, id) {
  const s = S.scenes[id];
  if (f.do === "write") {
    follow(
      s,
      s.options.find(o => o.id === f.option),
    );
    return;
  }
  remember();
  if (f.do === "end") s.end = true;
  else if (f.do === "split") {
    const n = blankScene();
    S.scenes[n.id] = n;
    s.options.find(o => o.id === f.option).to = n.id;
  } else if (f.do === "rename") {
    const re = new RegExp(`(^|[^\\p{L}])${f.from}(?![\\p{L}])`, "gu"),
      c = t => t.replace(re, `$1${f.to}`);
    for (const x of Object.values(S.scenes)) {
      x.text = c(x.text);
      if (x.how) x.how = c(x.how);
      x.options.forEach(o => (o.text = c(o.text)));
    }
  } else if (f.text) {
    addLog(s, s.text, s.by);
    s.text = f.text;
  }
  gc();
  save();
  sync();
  for (const k in S.scenes) paint(k);
  goTo(id, { focus: false });
  drawSheet();
  toast("Düzeltildi.", "Geri al", revert);
}

function names_() {
  return [
    ...new Set(
      [
        db.name,
        ...people.map(p => p.name),
        ...Kontrol.team(S).map(t => t.name),
        ...Object.values(S.plan).map(p => p.who),
      ].filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "tr"));
}
function vPlan() {
  const k = Kontrol.stats(S),
    g = Kontrol.tasks(S),
    all = g.flatMap(x => x.items),
    done = all.filter(x => x.done).length,
    n = names_(),
    team = Kontrol.team(S);
  return `<p class="sub">${k.scenes} sahne, ${k.ends} son. ${k.max ? `Bir oyun ${k.min === k.max ? k.min : `${k.min} ile ${k.max}`} seçim sürüyor.` : ""}</p><div class="prog" role="img" aria-label="${all.length} işten ${done} tanesi bitti"><i style="transform:scaleX(${all.length ? done / all.length : 0})"></i></div><p class="sub">${all.length} işten ${done} tanesi bitti. Kurguya sahne ekledikçe işler de eklenir.</p>
  ${g.map(x => `<h3>${x.title}</h3><ul class="tasks">${x.items.map(i => `<li class="${i.done ? "dn" : ""}"><label><input type="checkbox" id="k-${i.key}" data-s="done" data-k="${i.key}"${i.done ? " checked" : ""}><span>${esc(i.text)}</span></label><select id="w-${i.key}" data-s="who" data-k="${i.key}" aria-label="Kim yapacak?"><option value="">Kimse</option>${n.map(y => `<option${y === i.who ? " selected" : ""}>${esc(y)}</option>`).join("")}</select>${x.own ? `<button class="x" type="button" data-s="deltask" data-k="${i.key}" aria-label="İşi sil">${X}</button>` : ""}</li>`).join("")}</ul>${x.own ? `<form class="mine" id="taskF"><input id="taskT" maxlength="120" aria-label="Yeni iş" placeholder="Örneğin: Menü müziğini bul" autocomplete="off"><button class="btn" type="submit">Ekle</button></form><button class="btn ghost" type="button" data-s="aitasks">Yapay zekâ eksik işleri bulsun</button>` : ""}`).join("")}
  ${team.length ? `<h3>Kim ne kattı?</h3><ul class="team">${team.map(t => `<li><b>${esc(t.name)}</b><span>${[t.scenes ? `${t.scenes} sahne` : "", t.ideas ? `${t.ideas} kabul edilen fikir` : "", t.alts ? `${t.alts} açık dal` : ""].filter(Boolean).join(", ")}</span></li>`).join("")}</ul>` : ""}
  <h3>Kurguyu dışarı al</h3><button class="btn" type="button" data-s="tab" data-t="disa">Dışa aktar</button>`;
}
async function aiTasks() {
  const st = S,
    have = Kontrol.tasks(S).flatMap(x => x.items.map(i => i.text)),
    r = await askAI(
      `Küçük ve deneyimsiz bir ekip bu kurgudan oyun yapacak. Listede olmayan, oyunu bitirmek için gerçekten gereken en çok 8 iş yaz. Her iş tek kişinin birkaç günde bitirebileceği kadar küçük olsun. ${RULE}
Kurgu: ${Kontrol.compact(S)}
Var olan işler: ${JSON.stringify(have)}
Yalnızca JSON dizi: [{"rol":"Çizim|Ses|Kod|Yazı|Test","is":"en çok 10 kelime"}]`,
      { json: true },
    );
  if (!S || S.id !== st.id) return;
  const l = (Array.isArray(r) ? r : []).slice(0, 8).filter(x => x.is);
  if (!l.length) throw { code: "invalid_json" };
  l.forEach(x => (S.plan["t" + uid()] = { text: s1((x.rol ? x.rol + ": " : "") + x.is, 120) }));
  save();
  drawSheet();
  toast(`${l.length} iş eklendi.`);
}

/* ---------- Dışa aktarma ---------- */
const fileName = () =>
  (S.title || "kurgu")
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "kurgu";
const OUT = {
  belge: {
    t: "Senaryo belgesi",
    d: "Sahneler, karakterler ve iş planı. Word ya da Google Docs'a yapıştır.",
    e: "md",
    f: () => Kontrol.doc(S),
  },
  twine: {
    t: "Twine dosyası",
    d: "Ücretsiz Twine programında açılır, tek dosyalık web oyununa dönüşür.",
    e: "twee",
    f: () => Kontrol.twee(S),
  },
  veri: {
    t: "Oyun motoru verisi",
    d: "Unity, Godot ve Unreal'da okunabilen JSON.",
    e: "json",
    f: () => JSON.stringify(Kontrol.data(S), null, 2),
  },
};
const WRITE = {
  tasarim: {
    t: "Oyun tasarım belgesi",
    p: "Bu kurgu için küçük bir ekibin kullanacağı oyun tasarım belgesi yaz: oyunun tek cümlelik özeti, hedef oyuncu, oynanış döngüsü, karakterler, bölüm bölüm akış, görsel ve ses yönü, ilk oynanabilir sürümün kapsamı. Kurguda olmayan olay uydurma, eksik kararları soru olarak listele.",
  },
  tanitim: {
    t: "Tanıtım yazısı",
    p: "Bu kurgu için mağaza sayfası tanıtımı yaz: tek cümlelik kanca, en çok 90 kelimelik açıklama, 4 maddelik özellik listesi ve bir sosyal medya gönderisi. Sonları açık etme, abartılı iddia kullanma.",
  },
  cizim: {
    t: "Karakter çizim komutları",
    p: "Bu kurgudaki her karakter ve önemli yer için görsel üreten yapay zekâ araçlarında kullanılacak İngilizce çizim komutu yaz. Hepsi aynı üslupta olsun. Her komuttan önce Türkçe ad yaz. Gerçek kişi, marka ya da sanatçı adı kullanma.",
  },
};
const GIVE = {
  prototip: {
    t: "Oyunun ilk halini kodlat",
    p: "Bu kurguyu telefonda da çalışan tek dosyalık bir HTML oyununa çevir. Sahne metnini ve seçenekleri göster, geçişleri yumuşak yap, sonda baştan oynama düğmesi koy. Dış kütüphane kullanma, metinleri değiştirme.",
  },
  unity: {
    t: "Unity için kod yazdır",
    p: "Bu JSON kurguyu okuyup sahne metnini ve seçenek düğmelerini gösteren Unity C# betikleri yaz. Kurulum adımlarını Unity'yi ilk kez kullanan birine anlatır gibi sırala.",
  },
  diyalog: {
    t: "Diyalogları yazdır",
    p: "Bu kurgunun her sahnesi için kısa diyalog yaz. Her karakterin kendine özgü konuşma biçimi olsun. Olayları ve seçenekleri değiştirme.",
  },
};
const row_ = (t, d, b) =>
  `<li class="inv"><span><b>${t}</b>${d ? `<small>${d}</small>` : ""}</span><span class="two">${b}</span></li>`;
function vDisa() {
  const o = sheet.out;
  return `<button class="lnk" type="button" data-s="tab" data-t="plan">Plana dön</button><ul>${Object.entries(OUT)
    .map(([k, x]) =>
      row_(
        x.t,
        x.d,
        `<button class="btn" type="button" data-s="cp" data-k="${k}">Kopyala</button><button class="btn" type="button" data-s="dl" data-k="${k}">İndir</button>`,
      ),
    )
    .join("")}</ul>
  <h3>Yapay zekâ hazırlasın</h3><ul>${Object.entries(WRITE)
    .map(([k, x]) => row_(x.t, "", `<button class="btn" type="button" data-s="write" data-k="${k}">Hazırla</button>`))
    .join("")}</ul>
  ${o && o.id === S.id ? `<div class="outbox"><b>${esc(o.t)}</b><textarea class="field tall" readonly id="outT" aria-label="${esc(o.t)}">${esc(o.v)}</textarea><div class="two"><button class="btn" type="button" data-s="cpout">Kopyala</button><button class="btn" type="button" data-s="dlout">İndir</button></div></div>` : ""}
  <h3>Kullandığın araca ver</h3><p class="sub">Kurgunun tamamı talimatla birlikte kopyalanır. Yapıştırman yeter.</p><ul>${Object.entries(
    GIVE,
  )
    .map(([k, x]) => row_(x.t, "", `<button class="btn" type="button" data-s="give" data-k="${k}">Kopyala</button>`))
    .join("")}</ul>${TOOLS}${vYedek()}`;
}
async function download(name, text) {
  if (window.claude && claude.use) {
    const d = await claude.use("downloads").catch(() => null);
    if (d) {
      try {
        await d.save({ filename: name, data: text });
      } catch (e) {
        if (!/declin|cancel|dismiss/.test(e.code || "")) toast("İndirilemedi. Kopyala düğmesini kullan.");
      }
      return;
    }
    toast("Burada indirme kapalı. Kopyala düğmesini kullan.");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
