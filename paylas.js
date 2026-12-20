"use strict";
/* ---------- Paylaş ---------- */
/* Kurguyu sunucuda ortak kurguya çevirir. */
async function makeRoom(s) {
  const base = toFlat(s),
    r = await Ortak.share(s, db.name),
    t = db.mine.find(x => x.id === s.id);
  if (!t) return null;
  ours.add(t.id);
  Object.assign(t, r, { base, m: Date.now() });
  Hesap.later();
  saveNow();
  ours.delete(t.id);
  return t;
}
async function ensureRoom() {
  if (!db.name && !(await askName("Ekibin seni bu adla görecek.", "Devam et"))) return false;
  if (!S) return false;
  if (!Ortak.var || S.room) return true;
  try {
    const t = await makeRoom(S);
    if (t && S === t) {
      link();
      setHash("#b=" + t.room, true);
      return true;
    }
  } catch (e) {
    toast("Link oluşmadı. Bağlantını kontrol edip yeniden dene.");
  }
  return false;
}
function vPaylas() {
  const p = S.post,
    i = sheet.in && sheet.in.id === S.id ? sheet.in : null;
  return `${Ortak.var ? `<ul>${row_("Birlikte yazın", crew && crew.closed ? "Yeni girişler kapalı. Link yalnızca yazarlarında ve ekibinde çalışır." : "Linki açan herkes bu kurguyu seninle yazar, yazışır ve isterseniz sesli konuşursunuz.", `<button class="btn main" type="button" data-s="lnk" data-k="b">Linki kopyala</button>`)}${row_("Yalnızca oynasınlar", "Açanlar oynar ve “Ben olsam…” diye fikir bırakır.", `<button class="btn" type="button" data-s="lnk" data-k="o">Linki kopyala</button>`)}</ul>` : `<p class="sub">Birlikte yazma ve oynama linkleri web sürümünde açılır. Burada topluluğu yalnızca sen görürsün.</p>`}${Ekip.section()}${vEkip()}
  <h3>Topluluk</h3><label class="sw"><input type="checkbox" id="pubOn" data-s="pub"${p ? " checked" : ""}><span>Toplulukta göster<small>Kapalıyken kurguyu yalnızca linki olanlar görür.${Ortak.var ? ` Açınca <a href="gizlilik.html" target="_blank" rel="noopener">topluluk kuralları</a> geçerli olur.` : ""}</small></span></label>
  ${
    p
      ? `<label class="fl" for="want">Ne istiyorsun?</label><select class="field" id="want" data-s="want">${Object.entries(
          WANT,
        )
          .map(([k, w]) => `<option value="${k}"${p.want === k ? " selected" : ""}>${w[0]}</option>`)
          .join(
            "",
          )}</select><label class="fl" for="pnote">Kısa not</label><input class="field" id="pnote" data-s="note" maxlength="90" placeholder="Örneğin: Çizer ve ses tasarımcısı arıyoruz." value="${esc(p.note || "")}"><div class="two2"><span><label class="fl" for="pgen">Tür</label><select class="field" id="pgen" data-s="gen"><option value="">Seç</option>${Object.entries(
          GENRE,
        )
          .map(([k, t]) => `<option value="${k}"${p.g === k ? " selected" : ""}>${t}</option>`)
          .join(
            "",
          )}</select></span><span><label class="fl" for="pst">Durum</label><select class="field" id="pst" data-s="st">${Object.entries(
          STAGE,
        )
          .map(([k, t]) => `<option value="${k}"${(p.s || "yapim") === k ? " selected" : ""}>${t}</option>`)
          .join(
            "",
          )}</select></span></div><label class="fl" for="ptags">Etiketler</label><input class="field" id="ptags" data-s="tags" maxlength="80" placeholder="Örneğin: okul, uzay, bulmaca" value="${esc(p.tags || "")}">
  ${Lisans.pick(p.lic)}
  <h3>Gelenler</h3>${
    i
      ? `<ul>${row_(i.talk ? `${i.talk} yorum` : "Henüz yorum yok", "", `<button class="btn" type="button" data-s="talk">Yorumları aç</button>`)}</ul><p class="sub">${i.st.total ? `${i.st.total} kişi bitirdi${i.st.likes ? `, ${i.st.likes} kişi devamını istiyor` : ""}.` : "Henüz bitiren olmadı."}</p>${
          i.st.total
            ? `<ul class="ends">${Kontrol.main(S)
                .filter(s => s.end)
                .map(s => {
                  const n = i.st.ends[s.id] || 0;
                  return `<li><span>${esc(Kontrol.short(s.text, 54))}</span><i style="transform:scaleX(${n / i.st.total})"></i><b>%${Math.round((100 * n) / i.st.total)}</b></li>`;
                })
                .join("")}</ul>`
            : ""
        }${i.joins.length ? `<ul class="joins">${i.joins.map(j => `<li><b>${esc(j.name)}</b><p>${esc(j.text)}</p><small>${esc(j.contact)}</small><span class="two"><button class="btn" type="button" data-s="cpjoin" data-k="${esc(j.id)}">Adresi kopyala</button><button class="btn" type="button" data-s="djoin" data-k="${esc(j.id)}">Kaldır</button></span></li>`).join("")}</ul>` : `<p class="sub">Katılmak isteyen olursa burada görünür.</p>`}`
      : `<p class="sub">Yükleniyor…</p>`
  }`
      : ""
  }${Lisans.section(S)}`;
}
const pubId = () => (Ortak.var ? S.pub : S.id);
async function incoming() {
  if (!S || !(S.post || S.pub)) return;
  const s = S,
    id = pubId();
  try {
    /* Ekipten biri yayınlamış ya da kaldırmış olabilir: doğrusu sunucudaki kayıt. */
    if (Ortak.var) {
      const p = await Ortak.postOf(id),
        had = s.post;
      if (p) s.post = { want: p.want, note: p.note || "", t: p.t, g: p.g || "", s: p.s || "", tags: p.tags || "", lic: p.lic || "" };
      else if (had && Date.now() - had.t > 8000) delete s.post;
      if (!!had !== !!s.post) saveNow();
    }
    if (!s.post) {
      if (S === s) drawSheet();
      return;
    }
    const [st, joins, talk] = await Promise.all([Meydan.stats(id), Meydan.joins(id), Meydan.comments(id)]);
    sheet.in = { id: s.id, st, joins, talk: talk.length };
    Yeni.mark(
      s,
      "join",
      joins.map(j => j.id),
    );
  } catch (e) {
    sheet.in = { id: s.id, st: { total: 0, likes: 0, ends: {} }, joins: [], talk: 0 };
  }
  if (S === s || S?.id === s.id) drawSheet();
}
const postData = () => ({
  title: S.title || "Adsız kurgu",
  line: Kontrol.short(S.scenes[S.start].text, 180),
  by: db.name || "Adsız",
  want: S.post.want,
  note: S.post.note || "",
  g: S.post.g || "",
  s: S.post.s || "yapim",
  tags: S.post.tags || "",
  lic: S.post.lic || "",
  ...(S.post.t ? { t: S.post.t } : {}),
});
let pt = 0;
const syncPost = () => {
  clearTimeout(pt);
  pt = setTimeout(() => {
    if (S && S.post) Meydan.post(pubId(), postData()).catch(() => toast("Topluluk kaydı güncellenemedi."));
  }, 500);
};
async function togglePost(on) {
  if (on) {
    const e = Kontrol.check(S).find(x => x.level === "hata");
    if (!(await ensureRoom())) {
      drawSheet();
      return;
    }
    S.post = { want: "oyna", note: "", t: Date.now() };
    S.m = Date.now();
    try {
      await Meydan.post(pubId(), postData());
      if (Ortak.var && Ortak.user()) Ortak.social.claim(pubId());
      say("topluluk", 1);
      saveNow();
      toast(e ? "Toplulukta göründü. Yarım yolları da tamamlarsan oynayan sıkışmaz." : "Kurgun toplulukta göründü.");
    } catch (x) {
      delete S.post;
      const no = Ortak.var && (await Ortak.banned(S.pub).catch(() => null));
      toast(
        no
          ? "Bu kurgu topluluk kurallarına uymadığı için kaldırıldı. Yanlışsa bize yaz."
          : "Toplulukta gösterilemedi. Bağlantını kontrol et.",
      );
    }
  } else {
    const p = S.post;
    delete S.post;
    S.m = Date.now();
    try {
      await Meydan.unpost(pubId());
      saveNow();
      toast("Topluluktan kaldırıldı.");
    } catch (x) {
      S.post = p;
      toast("Kaldırılamadı. Bağlantını kontrol et.");
    }
  }
  drawSheet();
  incoming();
}

SH.addEventListener("click", async e => {
  if (e.target.closest("#sheetX")) {
    openSheet(null);
    return;
  }
  const b = e.target.closest("button[data-s]");
  if (!b || !S) return;
  const a = b.dataset.s,
    k = b.dataset.k,
    narrow = !DOCK.matches;
  if (a === "go") {
    if (narrow) openSheet(null);
    goTo(b.dataset.at, { focus: false });
  } else if (a === "fix") {
    const x = Kontrol.check(S)[+b.dataset.i];
    if (x && x.fix) {
      if (narrow && x.fix.do === "write") openSheet(null);
      applyFix(x.fix, x.at);
    }
  } else if (a === "deepfix") {
    const x = sheet.deep.items[+b.dataset.i];
    sheet.deep.items = sheet.deep.items.filter(y => y !== x);
    if (S.scenes[x.at]) applyFix(x.fix, x.at);
  } else if (a === "deep") busy(b, "Okunuyor…", deepCheck);
  else if (a === "tab") openSheet(b.dataset.t);
  else if (a === "licall") Lisans.compare();
  else if (a === "kayit") Lisans.create(S, b);
  else if (a === "belge") Lisans.again(S, k);
  else if (a === "deltask") {
    remember();
    delete S.plan[k];
    save();
    drawSheet();
    toast("İş silindi.", "Geri al", () => {
      revert();
      drawSheet();
    });
  } else if (a === "aitasks") busy(b, "Düşünüyor…", aiTasks);
  else if (a === "cp") {
    copy(OUT[k].f(), b);
    say("cikti");
  } else if (a === "dl") {
    download(`${fileName()}.${OUT[k].e}`, OUT[k].f());
    say("cikti");
  } else if (a === "write") {
    const x = WRITE[k];
    busy(b, "Yazılıyor…", async () => {
      const v = await askAI(
        `${x.p} ${RULE}\nKurgu: ${Kontrol.compact(S)}\nYalnızca istenen metni yaz, giriş ve kapanış cümlesi ekleme.`,
        {},
      );
      if (!S) return;
      sheet.out = { id: S.id, t: x.t, v, k };
      drawSheet();
      $("#outT")?.scrollIntoView({ block: "nearest" });
    });
  } else if (a === "cpout") copy(sheet.out.v, b);
  else if (a === "dlout") download(`${fileName()}-${sheet.out.k}.md`, sheet.out.v);
  else if (a === "give") copy(`${GIVE[k].p} ${RULE}\n\nKurgu (JSON):\n${JSON.stringify(Kontrol.data(S), null, 1)}`, b);
  else if (a === "lnk") {
    b.disabled = true;
    const l = b.textContent;
    if (!S.room) b.textContent = "Hazırlanıyor…";
    const ok = await ensureRoom();
    b.disabled = false;
    b.textContent = l;
    if (!ok) return;
    if (k === "b") say("davet", 1);
    const u = linkTo(k, k === "b" ? S.room : S.pub);
    if (!fine && navigator.share) {
      try {
        await navigator.share({ title: S.title || "Play Maybe", url: u });
      } catch (x) {}
      return;
    }
    copy(u, b);
  } else if (a === "talk") go("#t=" + pubId());
  else if (a === "cpjoin") {
    const j = sheet.in.joins.find(x => x.id === k);
    copy(j.contact, b);
  } else if (a === "djoin") {
    sheet.in.joins = sheet.in.joins.filter(x => x.id !== k);
    drawSheet();
    Meydan.dropJoin(pubId(), k).catch(() => toast("Kaldırılamadı."));
  }
});
SH.addEventListener("change", e => {
  const t = e.target,
    a = t.dataset.s,
    k = t.dataset.k;
  if (!S) return;
  if (a === "done" || a === "who") {
    const p = (S.plan[k] = S.plan[k] || {});
    if (a === "done") p.done = t.checked;
    else p.who = t.value;
    if (!p.text && !p.who && !p.done) delete S.plan[k];
    save();
    drawSheet();
  } else if (a === "pub") togglePost(t.checked);
  else if (a === "gen" || a === "st") {
    S.post[a === "gen" ? "g" : "s"] = t.value;
    saveNow();
    syncPost();
  } else if (a === "lic") {
    S.post.lic = t.value;
    saveNow();
    syncPost();
    drawSheet();
  } else if (a === "want") {
    S.post.want = t.value;
    saveNow();
    syncPost();
  }
});
SH.addEventListener("input", e => {
  if (e.target.dataset.s === "tags") {
    S.post.tags = e.target.value;
    save();
    syncPost();
  } else if (e.target.dataset.s === "note") {
    S.post.note = e.target.value;
    save();
    syncPost();
  }
});
SH.addEventListener("submit", e => {
  e.preventDefault();
  const t = $("#taskT").value.trim();
  if (!t) return;
  S.plan["t" + uid()] = { text: t };
  save();
  drawSheet();
  $("#taskT").focus();
});
/* Telefonda başlıktan aşağı çekince kapanır */
{
  let d = null;
  const h = $("#sheetH");
  h.addEventListener("pointerdown", e => {
    if (e.target.closest("button") || DOCK.matches) return;
    d = { y: e.clientY, t: e.timeStamp, v: 0, ly: e.clientY };
    h.setPointerCapture(e.pointerId);
    SH.style.transition = "none";
  });
  h.addEventListener("pointermove", e => {
    if (!d) return;
    const y = e.clientY - d.y;
    d.v = (e.clientY - d.ly) / Math.max(1, e.timeStamp - d.t);
    d.ly = e.clientY;
    d.t = e.timeStamp;
    SH.style.transform = `translateY(${y > 0 ? y : y * 0.25}px)`;
  });
  const up = () => {
    if (!d) return;
    const y = d.ly - d.y,
      v = d.v;
    d = null;
    SH.style.transition = "";
    if (y > SH.offsetHeight * 0.35 || (v > 0.4 && y > 20)) openSheet(null);
    else SH.style.transform = "";
  };
  h.addEventListener("pointerup", up);
  h.addEventListener("pointercancel", up);
}
