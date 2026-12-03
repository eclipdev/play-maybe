"use strict";
/* Sayaç: kurgunun saydığı tek şey (para, güven, gün). Kurguda cn = adı, cs = başlangıcı.
   Seçenekte d = seçilince ne kadar değişir, min = seçeneğin açılması için gereken en az miktar.
   Oynarken play.vals, geçilen her sahnedeki değeri tutar. */
const num = n => (n || 0).toLocaleString("tr").replace("-", "−");
const playNew = (s, other, post) => ({ path: [s.start], vals: [s.cs || 0], other, post });
const valAt = i => play.vals[i] ?? 0;
const shut = (o, v) => !!S.cn && o.min != null && v < o.min;
const cntText = o =>
  [o.d ? `${S.cn} ${o.d > 0 ? "+" : "−"}${num(Math.abs(o.d))}` : "", o.min != null ? `en az ${num(o.min)} gerekir` : ""]
    .filter(Boolean)
    .join(", ") || `${S.cn} değişmiyor`;
const cntRow = o => (S.cn ? `<button class="cnt" type="button" data-a="cnt">${esc(cntText(o))}</button>` : "");

const toNum = t => {
  const n = Number(String(t).replace(/[−–]/g, "-").replace(/[.\s]/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.max(-1e9, Math.min(1e9, Math.round(n))) : NaN;
};
function repaintAll() {
  save();
  for (const k in S.scenes) paint(k);
  marks();
  relayout({ keep: true });
  drawSheet();
}
/* Sayacın kendisi: adı, başlangıcı, kaldırma */
function cntSetup() {
  const on = !!S.cn;
  dlg.innerHTML = `<form id="cnF"><h2 id="dlgT">${on ? "Sayaç" : "Ne saysın?"}</h2><p class="sub">Oyuncu seçim yaptıkça artar ya da azalır. Yetmezse bazı seçenekler kapalı kalır.</p><label class="fl" for="cnN">Adı</label><input class="field" id="cnN" maxlength="16" placeholder="Para, güven, can" autocomplete="off" value="${esc(S.cn || "")}"><label class="fl" for="cnS">Oyun başlarken kaç?</label><input class="field" id="cnS" inputmode="numeric" maxlength="14" autocomplete="off" value="${num(S.cs)}"><p class="err" id="cnE" role="status"></p><div class="dacts">${on ? `<button class="btn" type="button" id="cnX">Sayacı kaldır</button>` : ""}<button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">${on ? "Kaydet" : "Sayacı ekle"}</button></div></form>`;
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  if (on)
    $("#cnX").onclick = () => {
      dlg.close();
      remember();
      S.cn = "";
      S.cs = 0;
      for (const s of Object.values(S.scenes))
        for (const o of s.options) {
          delete o.d;
          delete o.min;
        }
      repaintAll();
      toast("Sayaç kaldırıldı.", "Geri al", revert);
    };
  $("#cnF").onsubmit = e => {
    e.preventDefault();
    const n = $("#cnN").value.trim(),
      v = toNum($("#cnS").value || 0);
    if (!n || Number.isNaN(v)) {
      $("#cnE").textContent = n ? "Başlangıç bir sayı olsun." : "Sayacın adını yaz.";
      return;
    }
    remember();
    S.cn = n;
    S.cs = v;
    dlg.close();
    if (!on) say("sayac", 1);
    repaintAll();
    if (!on) toast(`Her seçeneğin altındaki “${n} değişmiyor” yazısına dokunup ayarla.`);
  };
  dlg.showModal();
  $("#cnN").focus();
}
/* Tek bir seçeneğin etkisi ve koşulu */
function cntOption(s, o) {
  dlg.innerHTML = `<form id="coF"><h2 id="dlgT">“${esc(cut(o.text.trim(), 40))}”</h2><label class="fl" for="coK">Seçilince ${esc(S.cn)}</label><div class="cor"><select class="field" id="coK"><option value="0">Değişmesin</option><option value="1"${o.d > 0 ? " selected" : ""}>Artsın</option><option value="-1"${o.d < 0 ? " selected" : ""}>Azalsın</option></select><input class="field" id="coD" inputmode="numeric" maxlength="14" autocomplete="off" aria-label="Ne kadar?" placeholder="Ne kadar?" value="${o.d ? num(Math.abs(o.d)) : ""}"></div><label class="fl" for="coM">Seçebilmek için en az kaç ${esc(S.cn)} gerekir?</label><input class="field" id="coM" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="Boş bırakırsan hep açık" value="${o.min != null ? num(o.min) : ""}"><p class="err" id="coE" role="status"></p><div class="dacts"><button class="btn" type="button" id="coX">Sayaç ayarı</button><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="submit">Kaydet</button></div></form>`;
  const k = $("#coK"),
    d = $("#coD"),
    show = () => (d.hidden = k.value === "0");
  show();
  k.onchange = () => {
    show();
    if (!d.hidden) d.focus();
  };
  dlg.querySelector("[data-d]").onclick = () => dlg.close();
  $("#coX").onclick = () => {
    dlg.close();
    cntSetup();
  };
  $("#coF").onsubmit = e => {
    e.preventDefault();
    const n = k.value === "0" ? 0 : Math.abs(toNum(d.value || 0)) * +k.value,
      m = $("#coM").value.trim() ? toNum($("#coM").value) : null;
    if (Number.isNaN(n) || Number.isNaN(m) || (k.value !== "0" && !n)) {
      $("#coE").textContent = "Miktarı sayıyla yaz.";
      return;
    }
    dlg.close();
    /* Pencere açıkken ekipten biri değiştirmiş olabilir: güncel kopyayı bul. */
    const x = S && S.scenes[s.id]?.options.find(y => y.id === o.id);
    if (!x) return;
    remember();
    if (n) x.d = n;
    else delete x.d;
    if (m != null) x.min = m;
    else delete x.min;
    repaintAll();
  };
  dlg.showModal();
}
