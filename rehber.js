"use strict";
/* Rehber: her özelliğin kısa nasıl yapılır sayfası (#rehber, tek konu için #r=<konu>)
   ve güncelleme notları. Yeni sürüm yayınlanınca NOTES başına bir kayıt eklenir;
   siteye dönen kişi sayfayı ilk açtığında (F5 dahil) bu notları bir kez görür. */
const Rehber = (() => {
  const GUIDES = [
    {
      id: "baslangic",
      t: "İlk kurgunu başlat",
      w: "Ana Sayfa",
      s: [
        "Ana Sayfa'daki kutuya oyunun ilk bir iki cümlesini yaz ve “Yazmaya başla”ya bas.",
        "Fikrin yoksa kutunun altındaki başlangıçlardan birine dokun.",
        "Beş cümle ya da daha uzun bir taslağın varsa “Taslağı çıkar” onu sahnelere böler.",
        "Kurguların bu cihazda kaydolur. Google ile girersen her cihazında açılır.",
      ],
    },
    {
      id: "sahne",
      t: "Sahne ve seçenek ekle",
      w: "Kurgu düzenleyici",
      s: [
        "Her kart bir sahnedir. Üstüne oyuncunun okuyacağı metni yaz.",
        "“Seçenek ekle” ile oyuncunun yapabileceklerini yaz, “Aç” ile o seçeneğin götürdüğü sahneyi kur.",
        "Bir sahneyi bitiş yapmak için seçenek eklemeden bırak.",
        "Alttaki “Ağaç” düğmesi bütün dalları bir arada gösterir.",
      ],
    },
    {
      id: "sayac",
      t: "Sayaç ve koşul kullan",
      w: "Sahne kartı, “Daha fazla”",
      s: [
        "Sayaç kurgunun saydığı tek şeydir: para, güven, gün ya da yardımcı sayısı.",
        "Bir sahne kartında “Daha fazla”ya, sonra “Sayaç ekle”ye bas. Sayacın adını ve oyun başlarken kaç olduğunu yaz.",
        "Her seçeneğin altındaki “… değişmiyor” yazısına dokun: o seçenek seçilince sayaç artsın ya da azalsın.",
        "Aynı yerde “en az kaç gerekir” sorusuna bir sayı yazarsan seçenek ancak sayaç o değere ulaşınca açılır.",
      ],
    },
    {
      id: "kontrol",
      t: "Kontrol ve Plan",
      w: "Kurgu düzenleyici, alt çubuk",
      s: [
        "“Kontrol” kurgudaki sorunları sıralar: boş sahneler, hiçbir yere gitmeyen seçenekler, oyuncunun sıkışıp kaldığı yollar.",
        "“Plan” yapılacak işleri listeler. Bitenleri işaretlersin, ekipte kimin ne kattığı da burada görünür.",
      ],
    },
    {
      id: "oyna",
      t: "Kurgunu oyna",
      w: "Kurgu düzenleyici, “Oyna”",
      s: [
        "“Oyna” kurguyu oyuncunun göreceği gibi açar. Seçeneklere dokunarak ilerle.",
        "Sona gelince “Geçtiğim yolu gör” hangi dallardan geçtiğini gösterir.",
        "“Yazmaya dön” seni kaldığın sahneye geri götürür.",
      ],
    },
    {
      id: "birlikte",
      t: "Birlikte yaz",
      w: "Kurgu düzenleyici, “Paylaş”",
      s: [
        "“Paylaş”tan “Birlikte yazın” linkini kopyala ve arkadaşına gönder. Linki açan herkes aynı kurguya yazar.",
        "Yalnızca oynamalarını istiyorsan “Yalnızca oynasınlar” linkini gönder. Oyuncular sahnelere “Ben olsam…” diye fikir bırakır.",
        "Bir sahne için başka bir devam önermek istersen kartta “Kendi dalını aç”a bas. Yazarlar “Bu olsun” diye oy verir, beğenilen dal “Kurguya al” ile kurguya girer.",
        "Yan paneldeki “Sohbet”te yazışabilir, sesli konuşmayı açabilirsiniz. Sesli konuşmaya en çok altı kişi katılır, ses kaydedilmez.",
      ],
    },
    {
      id: "ekip",
      t: "Ekip kur",
      w: "Ekipler",
      s: [
        "Ekipler sayfasında “Ekip kur”a bas ve ekibine bir ad ver.",
        "Ekip sayfasındaki “Davet linki”ni arkadaşlarına gönder. Linki açan ekibe katılabilir.",
        "“Yeni kurgu” ekip için bir kurgu başlatır. “Var olan kurguyu ekle” elindeki bir kurguyu ekibe taşır.",
        "Toplulukta tanıdığın birini bildirimle de çağırabilirsin: üretici sayfasında “Ekibime çağır”a bas ve ekibi seç.",
        "Ekibin sohbeti yalnızca üyelere görünür. İstediğin herkes katıldıktan sonra Üyeler bölümünden “Yeni kişi girmesin”i aç.",
      ],
    },
    {
      id: "ekip-stili",
      t: "Ekibinin stilini değiştir",
      w: "Ekip sayfası, “Ekip stili”",
      s: [
        "Ekibin kurucusu ekip sayfasının üstündeki “Ekip stili” düğmesine basar.",
        "Ekibin rengini seç. Menüdeki, listedeki ve ekip sayfasındaki işaret bu renge döner.",
        "İşarete adın ilk harfi yerine en çok üç harf ya da rakam yaz, örneğin ekibinizin kısaltması.",
        "Bir slogan yaz: ekip sayfasında adın altında, davet edilenlerin gördüğü sayfada da görünür.",
        "Ekip kurgularının teması: ekipte başlatılan yeni kurgular bu temayla açılır. Her kurgunun teması sonradan ayrıca değiştirilebilir.",
        "Stili yalnızca kurucu değiştirir, bütün üyeler aynı görünümü görür.",
      ],
    },
    {
      id: "kesfet",
      t: "Kurgunu Keşfet'te göster",
      w: "Kurgu düzenleyici, “Paylaş”",
      s: [
        "“Paylaş” panelinde kurgunun türünü ve durumunu seç, birkaç etiket yaz.",
        "“Toplulukta göster” ile kurgun Keşfet'e çıkar. Başkaları oynar, yorum yazar.",
        "Ekip arkadaşı arıyorsan “Kısa not”a kimi aradığını yaz, örneğin çizer ya da ses tasarımcısı. Katılmak isteyenler sana istek gönderir.",
        "Oynayanlar sonda “Devamını isterim” diyebilir. Keşfet bu sayıya göre de sıralanır.",
        "Kurgunun sayfasındaki yorumlara “Yanıtla” ile cevap verebilirsin. Yanıt, yorumun altında görünür ve yorumu yazan kişiye bildirim gider.",
      ],
    },
    {
      id: "lisans",
      t: "Lisans ve yazarlık kaydı",
      w: "Kurgu düzenleyici, “Paylaş”",
      s: [
        "Kurgunu toplulukta gösterirken “Lisans” bölümünden başkalarının onunla ne yapabileceğini seç. Seçmezsen “Tüm hakları saklı” geçerlidir.",
        "Her seçeneğin altında paylaşma, değiştirip kullanma ve para kazanma izinleri Evet ya da Hayır olarak yazar. “Lisansları karşılaştır” hepsini yan yana gösterir.",
        "Google ile giriş yaptıysan “Yazarlık kaydı” bölümünde “Kaydı oluştur”a bas. Kurgunun parmak izi tarihiyle kaydedilir.",
        "Belgeyi PDF, doğrulanabilir HTML, metin ya da zaman damgası olarak indir. Belgeyi herkes playmaybe.com/dogrula.html sayfasında kontrol edebilir.",
      ],
    },
    {
      id: "profil",
      t: "Profil, takip ve bildirimler",
      w: "Hesap menüsü, “Profilim”",
      s: [
        "Profil açmak için Google ile giriş yap. Profilin başlangıçta gizlidir.",
        "Toplulukta görünmek istersen profili açık yap. Bunun için 13 yaşından büyük olduğunu onaylaman gerekir.",
        "Beğendiğin üreticinin sayfasında “Takip et”e bas. Yeni kurguları Ana Sayfa'nda görünür.",
        "Biri seni takip ettiğinde, kurguna yorum yazdığında, yorumuna yanıt verdiğinde ya da seni ekibine çağırdığında zile bildirim gelir.",
        "Hangi bildirimlerin geleceğini “Profilim” sayfasının altındaki “Bildirimler” bölümünden seçersin. Kapattığın türde bildirim sana hiç gönderilmez.",
        "İstemediğin birini üretici sayfasından engelleyebilirsin. Engellenen kişi sana bildirim gönderemez, seni takip edemez, yorumlarını da görmezsin.",
        "Engellediklerin “Profilim” sayfasındaki “Engellediklerin” listesinde durur. Engeli oradan kaldırabilirsin.",
      ],
    },
    {
      id: "disa",
      t: "Kurguyu dışarı al",
      w: "Kurgu düzenleyici, “Plan”, en altta “Dışa aktar”",
      s: [
        "Senaryo belgesi: sahneler ve iş planı, Word ya da Google Docs'a yapıştırılır.",
        "Twine dosyası: ücretsiz Twine programında açılır ve tek dosyalık bir web oyununa dönüşür.",
        "Oyun motoru verisi: Unity, Godot ve Unreal'da okunabilen JSON.",
        "Kurgunun yedeğini almak için de bu dosyaları sakla. Kurgularım sayfasındaki “Yedek dosyasından aç” onu geri getirir.",
      ],
    },
  ];
  /* En yeni en üstte. v yalnızca karşılaştırma içindir, ekranda tarih görünür. */
  const NOTES = [
    {
      v: "2026-12-22a",
      t: "Lisans ve yazarlık kaydı",
      d: "22 Aralık 2026",
      l: [
        "Kurgunu toplulukta paylaşırken lisansını seçebilirsin: Tüm hakları saklı ya da Creative Commons lisanslarından biri. Her seçenek tek cümleyle anlatılır.",
        "Seçtiğin lisans Keşfet'te ve oyunun sonunda oynayanlara görünür.",
        "Yazarlık kaydı: kurgunun o tarihte senin adınla var olduğunu gösteren ücretsiz bir belge. PDF, HTML, metin ya da zaman damgası olarak indirilir.",
        "Belgeleri herkes playmaybe.com/dogrula.html sayfasında kontrol edebilir.",
      ],
    },
    {
      v: "2026-12-18a",
      t: "İngilizce, Almanca ve İspanyolca",
      d: "18 Aralık 2026",
      l: [
        "Site artık İngilizce, Almanca ve İspanyolca da açılır. Dil tarayıcına göre seçilir.",
        "Dili sayfanın altındaki menüden değiştirebilirsin; seçimin hatırlanır.",
        "Yazdığın kurgular çevrilmez, olduğu gibi kalır.",
      ],
    },
    {
      v: "2026-12-17e",
      t: "Yeni görünüm",
      d: "17 Aralık 2026",
      l: [
        "Site yeni logomuzun çizgisiyle yenilendi: kalın dış çizgiler, turkuaz ve mor.",
        "Turkuaz oyuncunun yolunu ve ana düğmeleri, mor oyunculardan gelen fikirleri ve bulunduğun sayfayı gösterir.",
        "Yazı tipi değişti; açık ve koyu temada her şey aynı yerde.",
      ],
    },
    {
      v: "2026-12-17d",
      t: "Kurgularım yalnızca senin",
      d: "17 Aralık 2026",
      l: [
        "Herkese hazır gelen Susuz Köy örneği kaldırıldı. Kurgularım artık yalnızca senin yazdıklarını gösterir.",
        "Örneği değiştirdiysen o artık senin kurgundur ve yerinde durur.",
        "Google ile girerken açılan pencerede artık playmaybe.com adı yazar.",
      ],
    },
    {
      v: "2026-12-17c",
      t: "Yanıtlar, davetler ve bildirim ayarları",
      d: "17 Aralık 2026",
      l: [
        "Yorumlara yanıt: kurgu sayfasındaki her yoruma “Yanıtla” ile cevap verilebilir. Yorumu yazan kişiye bildirim gider.",
        "Ekibime çağır: bir üreticinin sayfasından onu ekiplerinden birine bildirimle davet edebilirsin.",
        "Bildirim ayarları: “Profilim” sayfasından hangi bildirimlerin geleceğini seçebilirsin.",
        "Engellediklerin listesi: engellediğin kişileri görebilir, engeli tek dokunuşla kaldırabilirsin. Engellediğin kişilerin yorumları da artık gizlenir.",
      ],
    },
    {
      v: "2026-12-17b",
      t: "Rehber ve ekip stili",
      d: "17 Aralık 2026",
      l: [
        "Rehber eklendi: her özelliğin nasıl kullanıldığı tek sayfada. Menüden ya da sayfa altındaki “Rehber” bağlantısından açılır.",
        "Ekip stili: ekip kurucusu ekibin rengini, işaretini, sloganını ve ekip kurgularının temasını seçebilir.",
        "Güncelleme notları: site yenilendiğinde yeni gelen özellikler burada bir kez gösterilir.",
      ],
    },
    {
      v: "2026-12-17",
      t: "Profil ve bildirimler",
      d: "17 Aralık 2026",
      l: [
        "Profil: Google ile girenler profil açabilir. Profil başlangıçta gizlidir.",
        "Takip ve bildirimler: takip, yorum, katılma isteği ve “Devamını isterim” bildirimleri zile düşer.",
        "Ana Sayfa: takip ettiklerinin yeni kurguları ve kaydettiğin kurgular burada.",
        "Keşfet: tür, durum ve etikete göre süzme, Yaratıcılar listesi.",
      ],
    },
    {
      v: "2026-12-04",
      t: "Sohbet ve ekipler",
      d: "4 Aralık 2026",
      l: [
        "Yazılı sohbet: her kurgunun ve her ekibin kendi sohbeti var.",
        "Ekipler: davet linkiyle kurulan kalıcı gruplar, ortak kurgular.",
        "Yeni sayfa düzeni: solda menü, kurgu düzenleyicide tek üst çubuk.",
      ],
    },
  ];
  const KEY = "pm-surum",
    box = $("#rehberBox"),
    get = () => {
      try {
        return localStorage.getItem(KEY);
      } catch (e) {
        return null;
      }
    },
    set = v => {
      try {
        localStorage.setItem(KEY, v);
      } catch (e) {}
    };
  const note = n =>
    `<article class="rnote"><h3>${esc(n.t)} <small>${esc(n.d)}</small></h3><ul>${n.l.map(x => `<li>${esc(x)}</li>`).join("")}</ul></article>`;

  function draw(open) {
    box.innerHTML = `<h1>Rehber</h1>
      <p class="sub">Play Maybe'deki her özelliğin kısa anlatımı. Bir başlığa dokunup aç.</p>
      <div class="rlist">${GUIDES.map(
        g =>
          `<details class="rg" id="r-${g.id}"${g.id === open ? " open" : ""}><summary><b>${esc(g.t)}</b><small>${esc(g.w)}</small></summary><ol>${g.s.map(x => `<li>${esc(x)}</li>`).join("")}</ol></details>`,
      ).join("")}</div>
      <h2 class="sec" id="r-notlar">Güncelleme notları</h2>
      <div class="rnotes">${NOTES.map(note).join("")}</div>`;
    if (open) {
      const el = $("#r-" + open);
      if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
    }
  }

  /* Siteye dönen kişi yeni sürümün notlarını bir kez görür; ilk kez gelen görmez. */
  function news() {
    const seen = get(),
      top = NOTES[0].v;
    if (seen === top) return;
    let back = !!seen;
    try {
      back =
        back ||
        db.mine.some(s => s.m) ||
        !!localStorage.getItem("playmaybe-rehber") ||
        !!localStorage.getItem("pm-ekip") ||
        !!Ortak.user();
    } catch (e) {}
    set(top);
    if (!back) return;
    const fresh = NOTES.filter(n => !seen || n.v > seen).slice(0, 2);
    const show = () => {
      if (dlg.open || !$("#editor").hidden) return;
      dlg.innerHTML = `<h2 id="dlgT">Yenilikler</h2><p class="sub">Son ziyaretinden bu yana eklenenler.</p><div class="rnotes">${fresh.map(note).join("")}</div><div class="dacts"><button class="btn" type="button" data-d="r">Rehberi aç</button><button class="btn main" type="button" data-d="x" autofocus>Tamam</button></div>`;
      dlg.querySelector('[data-d="x"]').onclick = () => dlg.close();
      dlg.querySelector('[data-d="r"]').onclick = () => {
        dlg.close();
        go("#rehber");
      };
      dlg.showModal();
    };
    setTimeout(show, 700);
  }

  return { draw, news, GUIDES, NOTES, KEY };
})();
