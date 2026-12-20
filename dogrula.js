"use strict";
/* Yazarlık kaydı doğrulama: metnin SHA-256 izi bu cihazda hesaplanır, yalnızca iz kayit/<iz> adresinden sorulur. */
(() => {
  const C = window.PLAYMAYBE_AYAR,
    $ = s => document.querySelector(s),
    T = x => (typeof DIL === "undefined" ? x : DIL.cevir(x)),
    out = $("#sonuc");
  const LIC = {
    hakli: "Tüm hakları saklı",
    by: "CC BY 4.0",
    bysa: "CC BY-SA 4.0",
    bync: "CC BY-NC 4.0",
    byncnd: "CC BY-NC-ND 4.0",
    cc0: "CC0",
  };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const iz = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  const al = async h => {
    const r = await fetch(`${C.databaseURL}/kayit/${h}.json${C.ns ? "?ns=" + C.ns : ""}`);
    if (!r.ok) throw new Error("okuma");
    return r.json();
  };
  /* Belge dosyasıysa içindeki eser metni, değilse dosyanın kendisi */
  const metniAl = s => {
    const m = /<script type="application\/json" id="pm-kayit">([\s\S]*?)<\/script>/.exec(s);
    if (m) {
      try {
        return JSON.parse(m[1]).text;
      } catch (e) {}
    }
    return s;
  };
  const yaz = (ok, baslik, satir) => {
    out.textContent = "";
    const d = document.createElement("div");
    d.className = "sonuc";
    const b = document.createElement("b");
    b.textContent = T(baslik);
    d.append(b);
    if (satir) {
      const dl = document.createElement("dl");
      for (const [k, v] of satir) {
        const dt = document.createElement("dt"),
          dd = document.createElement("dd");
        dt.textContent = T(k);
        dd.textContent = v;
        dl.append(dt, dd);
      }
      d.append(dl);
    } else if (!ok) {
      const p = document.createElement("p");
      p.textContent = T("Metnin tek harfi bile değişse parmak izi değişir. Belgeyi ya da kayıt günü indirilen eser metnini olduğu gibi bırak.");
      d.append(p);
    }
    out.append(d);
  };
  async function bak(s) {
    const t = metniAl(s);
    if (!t.trim()) {
      yaz(false, "Önce bir belge ya da metin bırak.");
      return;
    }
    yaz(true, "Bakılıyor…");
    try {
      /* Metin düzenleyicide açılıp kaydedildiyse satır sonları değişmiş olabilir: ikisine de bakılır. */
      const adaylar = [...new Set([t, t.replace(/\r\n/g, "\n")])];
      for (const a of adaylar) {
        const h = await iz(a),
          r = await al(h);
        if (r && r.t) {
          yaz(true, "Kayıt bulundu.", [
            ["Eser", r.title],
            ["Yazar", r.by],
            [
              "Kayıt tarihi",
              new Date(r.t).toLocaleString(typeof DIL === "undefined" ? "tr" : DIL.yer, {
                dateStyle: "long",
                timeStyle: "long",
              }),
            ],
            ["Lisans", T(LIC[r.lic] || LIC.hakli)],
            ["Parmak izi (SHA-256)", h],
          ]);
          return;
        }
      }
      yaz(false, "Bu metnin kaydı yok.");
    } catch (e) {
      yaz(false, "Kayıt okunamadı. Bağlantını kontrol edip yeniden dene.");
    }
  }
  const oku = f => {
    const r = new FileReader();
    r.onload = () => bak(String(r.result));
    r.readAsText(f, "utf-8");
  };
  $("#dosya").onchange = e => e.target.files[0] && oku(e.target.files[0]);
  $("#bak").onclick = () => bak($("#metin").value);
  const dz = $("#drop");
  dz.ondragover = e => {
    e.preventDefault();
    dz.classList.add("on");
  };
  dz.ondragleave = () => dz.classList.remove("on");
  dz.ondrop = e => {
    e.preventDefault();
    dz.classList.remove("on");
    const f = e.dataTransfer.files[0];
    if (f) oku(f);
  };
})();
