"use strict";
/* Ekip: kurgunun sahibi, kilit, üye çıkarma, herkes için silme.
   Yedek: dosyaya kaydetme, dosyadan açma, önceki günlere dönme.
   Sayılar: kimlik tutmayan günlük kullanım sayaçları. */

/* ---------- Ekip ---------- */
const nameOf = v => (typeof v === "string" && v ? v : "Adsız");
function vEkip() {
  if (!Ortak.var || !S.room) return "";
  if (!crew) return `<h3>Ekip</h3><p class="sub">Yükleniyor…</p>`;
  const me = crew.me,
    own = crew.owner === me,
    l = Object.entries(crew.members).sort((a, b) => (b[0] === crew.owner) - (a[0] === crew.owner));
  return `<h3>Ekip</h3><ul class="crew">${l.map(([u, n]) => `<li><span>${esc(nameOf(n))}${u === me ? " (sen)" : ""}<small>${u === crew.owner ? "Sahibi" : "Yazar"}</small></span>${own && u !== me ? `<button class="btn" type="button" data-s="cikar" data-k="${esc(u)}" aria-label="${esc(nameOf(n))} adlı yazarı çıkar">Çıkar</button>` : ""}</li>`).join("")}</ul>
    ${
      own
        ? `<label class="sw"><input type="checkbox" id="kilit" data-s="kilit"${crew.closed ? " checked" : ""}><span>Yeni kişi girmesin<small>Açıkken yazma linki yalnızca bu listedekilerde çalışır.</small></span></label>
      ${Ortak.canGoogle && !Ortak.user() ? `<p class="sub">Sahipliğin yalnızca bu tarayıcıda duruyor. Kaybetmemek için ana sayfadan giriş yap.</p>` : ""}
      <button class="lnk" type="button" data-s="yoket">Kurguyu herkes için sil</button>`
        : crew.owner
          ? `<p class="sub">${crew.closed ? "Sahibi yeni girişleri kapattı." : "Yazarları yalnızca kurgunun sahibi çıkarabilir."}</p>`
          : `<p class="sub">Bu kurgunun sahibi belli değil.</p><button class="btn" type="button" data-s="sahip">Sahibi benim</button>`
    }`;
}
function sure(title, text, label, fn) {
  dlg.innerHTML = `<h2 id="dlgT">${title}</h2><p class="sub">${text}</p><p class="err" id="sE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="button" id="sOk">${label}</button></div>`;
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  $("#sOk").onclick = async e => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      await fn();
      dlg.close();
    } catch (x) {
      b.disabled = false;
      $("#sE").textContent = "Olmadı. Bağlantını kontrol edip yeniden dene.";
    }
  };
  dlg.showModal();
}
/* Kurguyu sunucudan ve bu cihazdan siler. */
async function destroy(s) {
  await Ortak.destroy(s);
  const was = S && S.id === s.id;
  db.mine = db.mine.filter(x => x.id !== s.id);
  if (s.sm) db.gone[s.id] = Date.now();
  if (was) {
    S = null;
    $("#back").click();
  } else {
    saveNow();
    home();
  }
  Hesap.later();
  toast("Kurgu herkes için silindi.");
}
const WIPE =
  "Kurgu, oynama linki, yorumlar ve gelen istekler sunucudan kalıcı olarak silinir. Ekipte açık kalan kopyalar kendi cihazlarında durur. Bu işlem geri alınamaz.";
SH.addEventListener("click", async e => {
  const b = e.target.closest("button[data-s]");
  if (!b || !S || !S.room) return;
  const a = b.dataset.s,
    k = b.dataset.k,
    s = S;
  if (a === "cikar")
    sure(
      `${esc(nameOf(crew.members[k]))} çıkarılsın mı?`,
      "Kurguyu artık göremez ve değiştiremez. Aynı linkle geri girmesin diye yeni girişler de kapanır.",
      "Çıkar",
      () => Ortak.kick(s.room, k),
    );
  else if (a === "yoket") sure("Herkes için silinsin mi?", WIPE, "Kalıcı olarak sil", () => destroy(s));
  else if (a === "sahip") {
    b.disabled = true;
    try {
      await Ortak.claim(s.room);
    } catch (x) {
      b.disabled = false;
      toast("Olmadı. Bağlantını kontrol et.");
    }
  }
});
SH.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.s !== "kilit" || !S) return;
  const on = t.checked;
  try {
    await Ortak.lock(S.room, on);
    toast(on ? "Artık linkle yeni kişi giremez." : "Linki olan yeniden girebilir.");
  } catch (x) {
    t.checked = !on;
    toast("Olmadı. Bağlantını kontrol et.");
  }
});
/* Listeden kaldırırken sahibine, kurguyu sunucudan da silmek isteyip istemediğini sorar. */
async function askRemove(s, leave) {
  let own = false;
  try {
    own = await Ortak.owns(s.room);
  } catch (e) {}
  if (!own) {
    leave();
    return;
  }
  dlg.innerHTML = `<h2 id="dlgT">Bu kurgunun sahibi sensin</h2><p class="sub">Yalnızca kendi listenden kaldırırsan ekibin yazmaya devam eder. Herkes için silersen geri getirilemez.</p><p class="err" id="sE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn" type="button" id="rAll">Herkes için sil</button><button class="btn main" type="button" id="rMe">Listemden kaldır</button></div>`;
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  $("#rMe").onclick = () => {
    dlg.close();
    leave();
  };
  $("#rAll").onclick = async e => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      await destroy(s);
      dlg.close();
    } catch (x) {
      b.disabled = false;
      $("#sE").textContent = "Silinemedi. Bağlantını kontrol edip yeniden dene.";
    }
  };
  dlg.showModal();
}
/* Ortak kurguya ulaşılamaz olunca eldeki kopyayı kişisel kurguya çevirir. */
function detach() {
  if (!S || !S.room) return;
  for (const k of ["room", "pub", "base", "post"]) delete S[k];
  crew = null;
  save();
  setHash("#k=" + S.id, true);
  drawSheet();
  toast("Bu kopya artık yalnızca senin.");
}

/* ---------- Yedek ---------- */
const pure = s => ({ title: s.title, start: s.start, theme: s.theme || "", plan: s.plan || {}, scenes: s.scenes });
const DAYS = "pm-gun-",
  daysOf = id => {
    try {
      return JSON.parse(localStorage.getItem(DAYS + id)) || [];
    } catch (e) {
      return [];
    }
  };
/* Her gün ilk açılışta kurgunun o anki halini saklar, son beş günü tutar. */
function snap(s) {
  if (!s.m) return;
  const l = daysOf(s.id),
    d = new Date().toLocaleDateString("sv");
  if (l[0] && l[0].d === d) return;
  const t = JSON.stringify(pure(s));
  if (l[0] && l[0].t === t) return;
  try {
    localStorage.setItem(DAYS + s.id, JSON.stringify([{ d, t }, ...l].slice(0, 5)));
  } catch (e) {}
}
function sweep() {
  try {
    const ids = new Set(db.mine.map(s => DAYS + s.id));
    for (const k of Object.keys(localStorage)) if (k.startsWith(DAYS) && !ids.has(k)) localStorage.removeItem(k);
  } catch (e) {}
}
const dayName = d => new Date(d + "T12:00").toLocaleDateString("tr", { day: "numeric", month: "long" });
function vYedek() {
  const l = daysOf(S.id);
  return `<h3>Yedek</h3><ul>${row_("Yedek dosyası", "Kurgunun tamamı. Kurgularım sayfasından geri açılır.", `<button class="btn" type="button" data-s="yedek">İndir</button>`)}${l.map((x, i) => row_(dayName(x.d), i ? "" : "Her gün ilk açtığında kurgunun o anki hali bu cihazda saklanır.", `<button class="btn" type="button" data-s="gun" data-k="${i}">Kopyasını aç</button>`)).join("")}</ul>`;
}
/* Dosyadan gelen veri güvenilir sayılmaz: yalnızca tanıdık alanlar, sınırlı uzunlukta alınır. */
function readStory(j) {
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : ""),
    ok = k => typeof k === "string" && /^[a-z0-9]{1,20}$/i.test(k),
    arr = v => (Array.isArray(v) ? v : []),
    scenes = {};
  if (!j || typeof j !== "object" || !j.scenes || typeof j.scenes !== "object") throw 0;
  for (const k of Object.keys(j.scenes).slice(0, 2000)) {
    const c = j.scenes[k];
    if (!ok(k) || !c || typeof c !== "object") continue;
    scenes[k] = {
      id: k,
      text: str(c.text, 600),
      end: !!c.end,
      votes: {},
      log: arr(c.log)
        .filter(l => l && ok(l.id) && l.text)
        .slice(-30)
        .map(l => ({ id: l.id, t: +l.t || 0, by: str(l.by, 24), text: str(l.text, 600) })),
      options: arr(c.options)
        .filter(o => o && ok(o.id))
        .slice(0, 12)
        .map((o, n) => ({
          id: o.id,
          n,
          text: str(o.text, 90),
          to: ok(o.to) ? o.to : null,
          ...(o.by ? { by: str(o.by, 24) } : {}),
        })),
      ideas: arr(c.ideas)
        .filter(i => i && ok(i.id) && i.text)
        .slice(0, 100)
        .map(i => ({ id: i.id, text: str(i.text, 90), by: str(i.by, 24), votes: {} })),
    };
    for (const [f, n] of [
      ["how", 400],
      ["by", 24],
      ["altOf", 20],
      ["review", 1500],
    ])
      if (str(c[f], n)) scenes[k][f] = str(c[f], n);
  }
  if (!ok(j.start) || !Object.hasOwn(scenes, j.start)) throw 0;
  for (const k in scenes) {
    const c = scenes[k];
    c.options.forEach(o => {
      if (o.to && !Object.hasOwn(scenes, o.to)) o.to = null;
    });
    if (c.altOf && (c.altOf === k || !Object.hasOwn(scenes, c.altOf))) delete c.altOf;
  }
  const plan = {};
  for (const k of Object.keys(j.plan || {}).slice(0, 500)) {
    const p = j.plan[k];
    if (!/^[a-z0-9]{1,40}$/i.test(k) || !p) continue;
    plan[k] = {};
    if (p.text) plan[k].text = str(p.text, 120);
    if (p.who) plan[k].who = str(p.who, 24);
    if (p.done) plan[k].done = true;
  }
  return tidy({
    id: uid(),
    title: str(j.title, 60),
    start: j.start,
    theme: str(j.theme, 12),
    plan,
    scenes,
    m: Date.now(),
  });
}
function openCopy(j, tail) {
  const s = readStory(j);
  if (tail) s.title = cut(s.title || "Adsız kurgu", 40) + ", " + tail;
  db.mine.unshift(s);
  save();
  saveNow();
  Hesap.later();
  openStory(s, {});
  return s;
}
SH.addEventListener("click", e => {
  const b = e.target.closest("button[data-s]");
  if (!b || !S) return;
  if (b.dataset.s === "yedek") download(`${fileName()}-yedek.json`, JSON.stringify({ playmaybe: 1, story: pure(S) }));
  else if (b.dataset.s === "gun") {
    const x = daysOf(S.id)[+b.dataset.k];
    if (x) {
      openCopy(JSON.parse(x.t), dayName(x.d));
      toast("O günkü hali ayrı bir kurgu olarak açıldı.");
    }
  }
});
$("#impBtn").onclick = () => $("#impFile").click();
$("#impFile").onchange = async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 3e6) throw 0;
    const j = JSON.parse(await f.text());
    openCopy(j.story || j);
    toast("Yedek açıldı.");
  } catch (x) {
    toast("Bu dosya bir Play Maybe yedeği değil ya da bozuk.");
  }
};

/* ---------- Sayılar ---------- */
const SAY = {
  ilk: "İlk kez gelen",
  kurgu: "Yazmaya başlayan",
  sahne5: "5 sahneye ulaşan",
  davet: "Ekibini davet eden",
  katildi: "Davetle katılan",
  topluluk: "Toplulukta gösteren",
  donus1: "Başka bir gün dönen",
  donus7: "7 gün sonra dönen",
  gun: "Günlük ziyaret",
  oyna: "Açılan oyun",
  bitir: "Bitirilen oyun",
  aikopya: "Kopyalanan yapay zekâ talimatı",
  aiyanit: "Geri getirilen yanıt",
  cikti: "Dışa aktarma",
};
/* once: bu tarayıcıda yalnızca bir kez sayılır. Sunucuya yalnızca sayacın adı gider. */
function say(name, once) {
  if (!Ortak.var) return;
  if (once) {
    try {
      const j = JSON.parse(localStorage.getItem("pm-say")) || {};
      if (j[name]) return;
      j[name] = 1;
      localStorage.setItem("pm-say", JSON.stringify(j));
    } catch (e) {
      return;
    }
  }
  Ortak.count(name);
}
function visit_() {
  if (!Ortak.var) return;
  const d = new Date().toLocaleDateString("sv");
  let j;
  try {
    j = JSON.parse(localStorage.getItem("pm-say")) || {};
    if (j.son === d) return;
    j.son = d;
    j.bas = j.bas || d;
    localStorage.setItem("pm-say", JSON.stringify(j));
  } catch (e) {
    return;
  }
  const n = Math.round((new Date(d) - new Date(j.bas)) / 864e5);
  say("ilk", 1);
  say("gun");
  if (n >= 1) say("donus1", 1);
  if (n >= 7) say("donus7", 1);
}
const isAdmin = () => Ortak.var && (Ortak.user() || {}).email === Ortak.admin;
async function drawNums() {
  const box = $("#numBox");
  if (!isAdmin()) {
    box.innerHTML = `<p class="sub">Bu sayfa yalnızca Eclip hesabıyla açılır.</p>`;
    return;
  }
  box.innerHTML = `<p class="sub">Yükleniyor…</p>`;
  try {
    const t = await Ortak.nums(new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)),
      sum = {};
    for (const d in t) for (const k in t[d]) sum[k] = (sum[k] || 0) + t[d][k];
    const top = sum.ilk || 0,
      part = k =>
        top && ["kurgu", "sahne5", "davet", "donus1", "donus7"].includes(k)
          ? `%${Math.round((100 * (sum[k] || 0)) / top)}`
          : "";
    box.innerHTML = `<p class="sub">Son 30 gün. Yüzdeler ilk kez gelenlere göre. Sayaçlar kişi değil tarayıcı sayar.</p><table class="nums"><tbody>${Object.entries(
      SAY,
    )
      .map(([k, n]) => `<tr><th scope="row">${n}</th><td>${part(k)}</td><td>${sum[k] || 0}</td></tr>`)
      .join("")}</tbody></table>`;
  } catch (e) {
    box.innerHTML = `<p class="sub">Sayılar okunamadı. Bağlantını kontrol et.</p>`;
  }
}
