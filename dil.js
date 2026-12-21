/* Arayüz dili. Kaynak metin Türkçe; başka dilde sayfadaki her metin düğümü ve
   placeholder / aria-label / title / alt değeri diller/<kod>.js sözlüğünden çevrilir.
   Kullanıcının yazdığı içerik (sahne, mesaj, ad) translate="no" işaretli yerlerde durur, çevrilmez.
   Sözlükte "{}" içeren anahtar kalıptır: "{} sahne" -> "{} scenes". Değer dizi ise [tekil, çoğul]. */
const DIL = (() => {
  const DILLER = { tr: "Türkçe", en: "English", de: "Deutsch", es: "Español" };
  const YER = { tr: "tr", en: "en-GB", de: "de", es: "es" };
  /* surum.py doldurur; sözlük değişince tarayıcı yenisini alır. */
  const SURUM = {"de": "ed5bcc56", "en": "6906e5ec", "es": "86d05657"};
  const ANAHTAR = "playmaybe-dil";

  /* Arama motorları için her dilin kendi adresi var: ?lang=en. Botlar Türkçe kökü görür. */
  const parametre = new URLSearchParams(location.search).get("lang");
  const bot = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview/i.test(navigator.userAgent);
  const secili = () => {
    if (DILLER[parametre]) return parametre;
    if (bot) return "tr";
    try {
      const k = localStorage.getItem(ANAHTAR);
      if (DILLER[k]) return k;
    } catch (e) {}
    for (const l of navigator.languages || [navigator.language || "tr"]) {
      const k = String(l).slice(0, 2).toLowerCase();
      if (DILLER[k]) return k;
    }
    return "en";
  };
  const kod = secili();
  document.documentElement.lang = kod;
  /* ?lang= ile açılan sayfanın kanonik adresi kendisidir. */
  if (DILLER[parametre] && parametre !== "tr") {
    const k = document.querySelector('link[rel=canonical]');
    if (k) k.href = k.href.split("?")[0] + "?lang=" + parametre;
    const u = document.querySelector('meta[property="og:url"]');
    if (u) u.setAttribute("content", u.getAttribute("content").split("?")[0] + "?lang=" + parametre);
  }

  if (kod !== "tr") document.write(`<script src="diller/${kod}.js?v=${SURUM[kod]}"><\/script>`);

  let tam = null,
    kaliplar = [];
  const hazirla = () => {
    if (tam) return true;
    const s = window.SOZLUK;
    if (!s) return false;
    tam = new Map();
    for (const [k, v] of Object.entries(s)) {
      if (k.includes("{}")) {
        const r = k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\}/g, "(.+?)");
        kaliplar.push([new RegExp("^" + r + "$", "s"), v, k.length]);
      } else tam.set(k, v);
    }
    /* Uzun kalıp önce: "{} sahne silindi" "{} sahne"den önce denenir. */
    kaliplar.sort((a, b) => b[2] - a[2]);
    return true;
  };
  const doldur = (v, g) => {
    if (Array.isArray(v)) v = g.length && /^1$/.test(g[0].trim()) ? v[0] : v[1];
    let i = 0;
    return v.replace(/\{(\d?)\}/g, (_, n) => {
      const x = n ? g[+n - 1] : g[i++];
      return x === undefined ? "" : cevir(x);
    });
  };
  /* Tek bir metnin çevirisi; bulunamazsa kendisi. */
  function cevir(m) {
    if (kod === "tr" || !hazirla()) return m;
    const c = m.trim();
    if (!c || !/\p{L}/u.test(c)) return m;
    let t = tam.get(c);
    if (t === undefined) {
      for (const [r, v] of kaliplar) {
        const x = c.match(r);
        if (x) {
          t = doldur(v, x.slice(1));
          break;
        }
      }
    }
    /* Parça parça birleşmiş metin: "3 sahne, 2 son, ortak" ya da "Kurgu | Play Maybe". */
    for (const ay of [" | ", ", "])
      if (t === undefined && c.includes(ay)) {
        const p = c.split(ay),
          q = p.map(cevir);
        if (q.some((x, i) => x !== p[i])) t = q.join(ay);
      }
    if (t === undefined) return m;
    if (Array.isArray(t)) t = t[1];
    /* Kaynak ", ..." ile başlayıp çeviri kelimeyle başlıyorsa önceki kelimeden bir boşlukla ayrılır. */
    if (/^[,;:]/.test(c) && !/^[\s.,;:!?]/.test(t)) t = " " + t;
    const i = m.indexOf(c);
    /* Noktalama ile başlayan çeviri, önündeki kelimeye yapışır: "adresine yaz." -> "." */
    return (/^[.,;:!?]/.test(t) ? m.slice(0, i).replace(/\s+$/, "") : m.slice(0, i)) + t + m.slice(i + c.length);
  };

  const ATTR = ["placeholder", "aria-label", "title", "alt"];
  /* Kullanıcı içeriği: translate="no" altı ve yazı alanlarının içi çevrilmez; alanların placeholder'ı çevrilir. */
  const atla = el => !el || el.closest("[translate=no], script, style");
  const metin = n => {
    if (atla(n.parentElement) || n.parentElement.closest("textarea, [contenteditable]")) return;
    const t = cevir(n.data);
    if (t !== n.data) n.data = t;
  };
  const oge = el => {
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (v) {
        const t = cevir(v);
        if (t !== v) el.setAttribute(a, t);
      }
    }
  };
  const agac = kok => {
    if (kok.nodeType === 3) return metin(kok);
    if (kok.nodeType !== 1 || atla(kok)) return;
    oge(kok);
    const w = document.createTreeWalker(kok, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.nodeType === 1 && atla(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? metin(n) : oge(n);
  };

  if (kod !== "tr") {
    const izle = new MutationObserver(l => {
      for (const m of l) {
        if (m.type === "childList") m.addedNodes.forEach(agac);
        else if (m.type === "characterData") metin(m.target);
        else if (m.type === "attributes") atla(m.target) || oge(m.target);
      }
    });
    izle.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTR,
    });
    const ilk = () => {
      /* Arama ve paylaşım önizlemesi: açıklama, anahtar kelimeler, og ve twitter metinleri. */
      document
        .querySelectorAll('meta[name=description],meta[name=keywords],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"],meta[name="twitter:title"],meta[name="twitter:description"]')
        .forEach(m => m.setAttribute("content", cevir(m.getAttribute("content"))));
      const loc = document.querySelector('meta[property="og:locale"]');
      if (loc) loc.setAttribute("content", { en: "en_GB", de: "de_DE", es: "es_ES" }[kod]);
      agac(document.documentElement);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ilk);
    ilk();
  }

  /* Dil menüsü: alt bilgideki ve gizlilik sayfasındaki <select class="dilsec">. */
  const menu = () =>
    document.querySelectorAll("select.dilsec").forEach(s => {
      if (s.options.length) return;
      s.setAttribute("translate", "no");
      for (const [k, ad] of Object.entries(DILLER)) s.add(new Option(ad, k, false, k === kod));
      s.onchange = () => {
        try {
          localStorage.setItem(ANAHTAR, s.value);
        } catch (e) {}
        const u = new URL(location.href);
        u.searchParams.delete("lang");
        location.href = u.href;
      };
    });
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", menu) : menu();

  return { kod, yer: YER[kod], cevir, ad: DILLER[kod] };
})();
