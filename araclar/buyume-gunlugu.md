# Büyüme günlüğü (ziyaretçi artırma çalışması)

Geri dönüş etiketi: `geri-donus-2026-12-18` (7624e8a). Sorun olursa: `git push -f origin geri-donus-2026-12-18:main`.

## 2026-12-18 gece
- Pil %30, yaklaşık 23 dakika. Plan: iki rehber sayfası (tr: dallanan hikaye yazma, en: branching story writing), site haritası, IndexNow.
- Yapıldı: `dallanan-hikaye.html` (tr) ve `branching-story.html` (en) rehber sayfaları; HowTo yapısal verisi, hreflang, ana sayfa altbilgisinden bağlantı, site haritasına eklendi, IndexNow ile bildirildi. Testler: kontrol hepsi geçti, akış 137/138 (bilinen "uye stili gorur").
- Yapıldı: `verzweigte-geschichte.html` (de) ve `historia-ramificada.html` (es); dört rehber birbirine hreflang ve dil bağlantılarıyla bağlı, site haritasında 12 adres, IndexNow ile bildirildi.
- Yapıldı: Google Search Console URL denetiminden dizine ekleme istendi: ana sayfa, tr, en, de, es rehberleri (Google kuyruğa aldı). Bing site haritası 8 adresi "Başarı" ile okumuştu; yeni rehberler IndexNow ile bildirildi.
- Sıradaki: "Twine alternatifi", "görsel roman senaryosu", "interaktif hikaye" anahtar kelimeli sayfalar; altbilgi bağlantı metinlerini dil sözlüklerine eklemek; Search Console'da yeni sayfaları URL denetimiyle dizine ekletmek.

## 2026-12-19 SEO ve GEO (yapay zeka aramalari)
Geri dönüş etiketi: `geri-donus-2026-12-19` (f5039ad).
- Denetim: ana sayfa başlık, açıklama, hreflang, OG ve JSON-LD (WebSite, Organization, WebApplication) zaten vardı. Eksikler: llms.txt yoktu; yapay zekâların alıntılayacağı statik bir "nedir, kimin için" sayfası ve SSS yoktu; Organization'da sameAs/url yoktu.
- Yapıldı: `hakkinda.html` (tr) ve `about.html` (en): tek paragraflık tanım, kimin için, ne yapar, ne değildir, 6 soruluk SSS; AboutPage + WebApplication + Organization + FAQPage JSON-LD. Üretici: `araclar/nedir-uret.py`.
- Yapıldı: `llms.txt`; robots.txt'te GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended vb. açıkça izinli; ana sayfa JSON-LD'ye @id ve sameAs; altbilgi ve dört rehberden yeni sayfalara bağlantı; site haritası 14 adres.
- Testler: kontrol hepsi geçti, akış 137/138 (bilinen "uye stili gorur").
- Yapıldı: Geliştirici bilgisi: hakkinda/about sayfalarına "Play Maybe'yi kim yaptı?" bölümü (#eclip) ve SSS, Organization adı "Eclip Software & Entertainment Company" + creator, ana sayfa ve rehber altbilgileri (en/de/es çevirili), llms.txt'e geliştirici bölümü. Testler: kontrol geçti, akış 137/138.
- Sıradaki: de/es "nedir" sayfaları; "Twine alternatifi" karşılaştırma sayfası; dış bağlantılar (dizinler, topluluklar) kullanıcı onayıyla.

- Yapıldı (2026-12-20): Eclip kurucuları ve rolleri, 2026 kuruluşu (Türkiye, dört lise öğrencisi) hakkında/about #eclip, SSS, llms.txt ve ana sayfa yapısal verisine eklendi. Kaynak: getloveroom.com/eclip/.

## 2026-12-21 Lisans ve yazarlık kaydı
- Paylaşırken lisans seçimi (Tüm hakları saklı + CC BY, BY-SA, BY-NC, BY-NC-ND, CC0), karşılaştırma penceresi, Keşfet etiketi, oyun sonu satırı.
- Yazarlık kaydı: SHA-256 izi kayit/<iz> (bir kez yazılır), OpenTimestamps zaman damgası, indirilen belge, dogrula.html.
- Testler: kontrol, kurallar, akış hepsi geçti. Canlıya alma ve kural yayını kullanıcı onayı bekliyor; önce kurallar yayınlanmalı.

## 2026-12-21 Soru-çözüm sayfaları
- İnsanların aradığı 12 sorun için tr+en sayfalar: sorular/ ve questions/ (dizin sayfası dahil 26 sayfa). Üretici: araclar/cozum-uret.py, içerik: araclar/cozum-icerik.py.
- Her sayfada kısa cevap, adım adım, sınırlar, SSS; WebPage + BreadcrumbList + HowTo + FAQPage yapısal verisi.
- Ana sayfa alt satırı, hakkında ve rehber sayfaları, llms.txt ve site haritası (41 adres) bağlandı.
- Yayından sonra: IndexNow ile bildir, Search Console ve Bing Webmaster site haritasını yeniden gönder.
- 2026-12-22: Canlıda (main 024ddba), kurallar yayınlandı, IndexNow 200; site haritası Search Console ve Bing Webmaster Tools'a yeniden gönderildi.
- 2026-12-22: Paylaş/Rehber düzeni ve belge biçim seçimi canlıda (92d4cc9), IndexNow bildirildi.
