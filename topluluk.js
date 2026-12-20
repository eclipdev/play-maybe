"use strict";
/* ---------- Topluluk ---------- */
const WANT = {
  oyna: ["Yalnızca oynansın", "", ""],
  ekip: ["Ekip arkadaşı arıyorum", "Ekip arıyor", "Ekibe katılmak istiyorum"],
  devir: ["Fikrimi devretmek istiyorum", "Fikrini devrediyor", "Bu fikri devralmak istiyorum"],
  takas: ["Fikir takası istiyorum", "Fikir takası istiyor", "Takas önermek istiyorum"],
};
/* Keşfet süzgeçleri: kurallardaki listeyle aynı anahtarlar (database.rules.json, vitrin/g ve vitrin/s) */
const GENRE = {
  macera: "Macera",
  gizem: "Gizem",
  gerilim: "Gerilim",
  bilimkurgu: "Bilimkurgu",
  fantastik: "Fantastik",
  gunluk: "Günlük hayat",
  komedi: "Komedi",
  egitim: "Eğitici",
  diger: "Diğer",
};
const STAGE = { fikir: "Fikir", plan: "Planlanıyor", yapim: "Yazılıyor", test: "Deneniyor", bitti: "Tamamlandı" };
/* Firebase bağlantısı yoksa (yerel geliştirme) yalnızca bu tarayıcı */
const Meydan = Ortak.var
  ? Ortak
  : {
      posts: async () =>
        Object.entries(db.posts)
          .map(([pub, p]) => ({ pub, ...p }))
          .sort((a, b) => b.t - a.t),
      post: async (pub, p) => {
        db.posts[pub] = { ...p, t: p.t || Date.now() };
        saveNow();
      },
      unpost: async pub => {
        delete db.posts[pub];
        saveNow();
      },
      finish: async () => {},
      like: async () => {},
      report: async () => {},
      join: async (pub, o) => {
        db.joins = db.joins || {};
        (db.joins[pub] = db.joins[pub] || []).push({ id: uid(), ...o });
        saveNow();
      },
      joins: async pub => (db.joins || {})[pub] || [],
      dropJoin: async (pub, id) => {
        db.joins[pub] = db.joins[pub].filter(j => j.id !== id);
        saveNow();
      },
      stats: async () => ({ total: 0, likes: 0, ends: {} }),
      comments: async pub => [...((db.talk || {})[pub] || [])].reverse(),
      comment: async (pub, c) => {
        const x = { id: uid(), uid: db.me, t: Date.now(), ...c };
        db.talk = db.talk || {};
        (db.talk[pub] = db.talk[pub] || []).push(x);
        saveNow();
        return x;
      },
      dropComment: async (pub, id) => {
        db.talk[pub] = db.talk[pub].filter(c => c.id !== id);
        saveNow();
      },
      reportComment: async () => {},
      fetchPlay: async pub => clone(db.mine.find(s => s.id === pub) || null),
    };
async function playPost(pub, post) {
  post = post || (await getPost(pub).catch(() => null));
  const s = await Meydan.fetchPlay(pub);
  if (!s) throw 0;
  s.id = "o" + pub.slice(0, 8);
  if (!Ortak.var) {
    delete s.pub;
    delete s.room;
  }
  tidy(s);
  for (const k in s.scenes) if (s.scenes[k].altOf) delete s.scenes[k];
  if (!post && Ortak.var) post = { pub, want: "oyna" };
  say("oyna");
  openStory(s, { play: true, post });
  gc();
  sync();
  relayout({ snap: true });
}
function endExtra(s) {
  const p = play.post;
  if (!p || !play.other) return "";
  const w = WANT[p.want] || WANT.oyna,
    t = play.stats,
    n = t && t.total > 1 ? t.total : 0,
    h = n ? Math.round((100 * (t.ends[s.id] || 0)) / n) : 0;
  return `${n && s.end ? `<p class="pct">${n} oyuncunun %${h} kadarı bu sonu gördü.</p>` : ""}<button class="btn" type="button" data-a="like" aria-pressed="${!!play.liked}">${play.liked ? "Devamını istiyorsun" : "Devamını isterim"}</button>${w[2] ? `<button class="btn" type="button" data-a="join">${w[2]}</button>` : ""}<button class="btn ghost" type="button" data-a="report">Bildir</button>${Lisans.line(p.lic)}`;
}
function redoEnd() {
  if (S && play && S.scenes[at]) {
    paint(at);
    relayout({ keep: true });
  }
}
async function reached(id) {
  const p = play && play.post;
  if (!p || !play.other) return;
  const pl = play;
  say("bitir");
  try {
    await Meydan.finish(p.pub, id);
    pl.stats = await Meydan.stats(p.pub);
    if (play === pl && at === id) redoEnd();
  } catch (e) {}
}
function joinForm(p) {
  dlg.innerHTML = `<form id="joinF"><h2 id="dlgT">${WANT[p.want][2]}</h2><p class="sub">Yazdıklarını yalnızca bu kurgunun ekibi görür. Ev adresi ya da telefon yazma.</p><input class="field" id="jn" maxlength="24" placeholder="Adın" aria-label="Adın" value="${esc(db.name || "")}"><input class="field" id="jc" maxlength="80" placeholder="Instagram adın ya da e-postan" aria-label="Sana nasıl ulaşsınlar?" autocomplete="off"><textarea class="field tall" id="jt" maxlength="300" placeholder="Ne katabilirsin? Daha önce ne yaptın?" aria-label="Mesajın"></textarea><p class="err" id="jE" role="status"></p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">Gönder</button></div></form>`;
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  $("#joinF").oninput = () => ($("#jE").textContent = "");
  $("#joinF").onsubmit = async e => {
    e.preventDefault();
    const name = $("#jn").value.trim(),
      contact = $("#jc").value.trim(),
      text = $("#jt").value.trim();
    if (!name || !contact || !text) {
      $("#jE").textContent = "Üç kutuyu da doldur, sana ulaşabilsinler.";
      return;
    }
    db.name = name;
    saveNow();
    try {
      await Meydan.join(p.pub, { name, contact, text });
      if (p.u && Ortak.var && Ortak.user()) Ortak.social.notify(p.u, "istek", p.pub, p.title);
      dlg.close();
      toast("İsteğin ekibe gitti.");
    } catch (x) {
      $("#jE").textContent = "Gönderilemedi. Bağlantını kontrol edip yeniden dene.";
    }
  };
  dlg.showModal();
}
