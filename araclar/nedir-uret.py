# hakkinda.html (tr) ve about.html (en) sayfalarini uretir. Calistir: python araclar/nedir-uret.py
import json, html, re
src = open('branching-story.html', encoding='utf8').read()
head_common = src[src.index('<meta http-equiv'):src.index('<title>')]
style = src[src.index('<link rel="icon"'):src.index('</style>') + 8]
SAME = ["https://github.com/eclipdev/play-maybe", "https://www.instagram.com/eclipdev/", "https://www.instagram.com/eclipdevtr/", "https://getloveroom.com/eclip/"]
P = {
 'tr': dict(file='hakkinda.html', other='about.html', locale='tr_TR',
  title='Play Maybe nedir? Ücretsiz dallanan hikâye ve oyun senaryosu aracı',
  desc='Play Maybe, oyun ekiplerinin dallanan, seçimli hikâyeyi tarayıcıda birlikte yazıp oynadığı ücretsiz bir araçtır. Kimin için olduğu, neler yaptığı ve sık sorulan sorular.',
  h1='Play Maybe nedir?',
  lead='Play Maybe, oyun ekiplerinin dallanan, seçimli bir hikâyeyi tarayıcıda birlikte yazıp oynadığı ücretsiz bir web aracıdır. Bir cümlelik oyun fikriyle başlarsın, sahnelere oyuncunun seçeneklerini eklersin, ekip aynı kurguda aynı anda çalışır ve yazılan her şey anında oynanabilir. Eclip tarafından geliştirilir, Aralık 2026\'da yayına girdi.',
  sec=[('Kimin için?', ['Hikâyesi seçimlere göre dallanan oyun yapan bağımsız oyun ekipleri', 'Kısa sürede ortak bir senaryo çıkarması gereken game jam ekipleri', 'Görsel roman, metin macerası ya da diyalog ağırlıklı oyun yazanlar', 'Oyun tasarımı öğrenen öğrenciler ve kulüpler']),
       ('Ne yapar?', ['Bir iki cümlelik fikirden ilk sahneyi kurar; istersen ChatGPT, Claude ya da Gemini ile taslak çıkarmana köprü olur (Play Maybe kendi yapay zekâsını çalıştırmaz, ücret istemez).', 'Sahneler ve seçenekler ağaç olarak durur; sayaç ve koşullarla önceki seçimleri hatırlarsın.', 'Paylaşılan linkle ekip aynı kurguyu aynı anda yazar, yazışır ve isterse sesli konuşur.', 'Yazdığın kurguyu tarayıcıda oyuncu gibi oynarsın.', 'Kontrol paneli çıkmaz sahneleri ve ulaşılamayan dalları listeler.', 'Senaryo belgesi, iş planı ya da Twine dosyası olarak dışa aktarır.', 'Toplulukta başkalarının kurgularını oynar, yorum yazar, ekip arkadaşı bulursun.', 'Arayüz Türkçe, İngilizce, Almanca ve İspanyolcadır.']),
       ('Ne değildir?', ['Bir oyun motoru değildir: grafik, ses ya da derleme üretmez. Hikâyeyi ve yapısını yazarsın, sonra kendi motoruna taşırsın.', 'Kurulum istemez; tarayıcıda çalışır. Birlikte yazmak için internet gerekir, bağlantı koparsa yazdıkların cihazda bekler.'])],
  faq=[('Play Maybe ücretsiz mi?', 'Evet. Play Maybe\'nin ücretli bir sürümü yok.'),
       ('Kurguma lisans verebilir miyim?', 'Evet. Topluluğa açtığın kurguya "Tüm hakları saklı" ya da Creative Commons lisanslarından birini (CC BY, CC BY-SA, CC BY-NC, CC BY-NC-ND, CC0) seçersin. Her lisansın yanında başkalarının kurgunu paylaşıp paylaşamayacağı, değiştirip değiştiremeyeceği ve para kazanıp kazanamayacağı yazar. Fikirler lisansla korunmaz; korunan yazdığın metindir.'),
       ('Yazarlık kaydı nedir?', 'Kurgunun o anki metninin parmak izini (SHA-256) alıp tarihini Play Maybe\'ye ve bağımsız bir OpenTimestamps zaman damgasına kaydeder. İndirdiğin belge, metnin o tarihte senin adınla var olduğunu gösterir; playmaybe.com/dogrula.html sayfasında herkes doğrulayabilir. Belge bir delildir, mahkeme kararı ya da tescil yerine geçmez. Ücretsizdir.'),
       ('Kod bilmem gerekir mi?', 'Hayır. Sahne ve seçenek yazarak kurarsın; kod yazılmaz.'),
       ('Hesap açmam gerekir mi?', 'Yazmaya hesapsız başlayabilirsin. Kurgularını cihazlar arasında taşımak ve toplulukta görünmek için Google ile giriş yaparsın.'),
       ('Twine\'dan farkı ne?', 'Twine tek kişilik bir yazma aracıdır. Play Maybe ekip için yapıldı: aynı kurguyu birlikte yazar, yazışır ve iş planını paylaşırsınız. Bitince Twine dosyası da alabilirsin.'),
       ('Yazdığım kurgu kimin?', 'Senin. Kurgu, sen toplulukta göstermeyi açana kadar yalnızca linki olanlara açıktır. Ayrıntılar gizlilik sayfasında.'),
       ('Play Maybe\'yi kim yaptı?', 'Play Maybe\'yi Eclip Software & Entertainment Company (kısaca Eclip) yaptı. Eclip, 2026 yılında Türkiye\'de dört lise öğrencisi tarafından kurulan bir teknoloji girişimidir: Yusuf Önal (kurucu, baş yazılım geliştirici), Selahaddin Eyyüb Erdoğan ve Şimal Ennur Asar (kurucu ortaklar, kreatif tasarımcı), Efe Kemal Kılınç (kurucu ortak, oyun geliştirici). Eclip, Play Maybe\'yi geliştirir, yayınlar ve topluluğunu yönetir. İletişim: eclipsoftware.dev@gmail.com.')],
  guide=('dallanan-hikaye.html', 'Dallanan hikâye nasıl yazılır? Adım adım rehber'), priv=('gizlilik.html', 'Gizlilik ve topluluk kuralları'),
  cta='Play Maybe ile yazmaya başla', dev=('Play Maybe\'yi kim yaptı?', ['Play Maybe\'yi Eclip Software & Entertainment Company (kısaca Eclip) geliştirir ve yayınlar. Eclip, 2026 yılında Türkiye\'de dört lise öğrencisi tarafından, lise sıralarında kurulmuş bir teknoloji girişimidir. Doğru iş birlikleri kurulduğunda gençlerin okuldayken bile özgün ürünler geliştirebileceğini göstermek için kuruldu; web, mobil ve oyun alanlarında kendi dijital ürünlerini geliştirir.', 'Uygulamanın tasarımı, kodu ve bakımı Eclip\'e aittir. Toplulukta bildirilen kurguları ve yorumları da Eclip ekibi inceler.'], 'İletişim', 'Kurucular', [('Yusuf Önal','Kurucu, baş yazılım geliştirici'),('Selahaddin Eyyüb Erdoğan','Kurucu ortak, kreatif tasarımcı'),('Şimal Ennur Asar','Kurucu ortak, kreatif tasarımcı'),('Efe Kemal Kılınç','Kurucu ortak, oyun geliştirici')]), foot='Play Maybe, Eclip Software & Entertainment Company tarafından geliştirilir.', eclip_page='Eclip sayfası', src='Kaynak kod (GitHub)', lang_link='English', faqh='Sık sorulan sorular', more='Daha fazlası'),
 'en': dict(file='about.html', other='hakkinda.html', locale='en_US',
  title='What is Play Maybe? A free branching story and game script tool',
  desc='Play Maybe is a free web tool where game teams write and play a branching, choice-based story together in the browser. Who it is for, what it does, and common questions.',
  h1='What is Play Maybe?',
  lead='Play Maybe is a free web tool where game teams write and play a branching, choice-based story together in the browser. You start from a one-sentence game idea, add the player\'s choices to each scene, your team works on the same story at the same time, and everything you write is playable right away. It is made by Eclip and launched in December 2026.',
  sec=[('Who is it for?', ['Indie game teams making games whose story branches on player choices', 'Game jam teams that need a shared script quickly', 'Writers of visual novels, text adventures and dialogue-heavy games', 'Students and clubs learning game design']),
       ('What does it do?', ['Turns a one or two sentence idea into a first scene; if you want, it bridges to ChatGPT, Claude or Gemini to draft more (Play Maybe runs no AI of its own and charges nothing).', 'Keeps scenes and choices as a tree; counters and conditions remember earlier choices.', 'With a shared link your team writes the same story at the same time, chats, and can talk by voice.', 'You play what you wrote in the browser, as a player would.', 'The Check panel lists dead-end scenes and branches nobody can reach.', 'Exports a script document, a task plan or a Twine file.', 'In the community you play other people\'s stories, leave comments and find teammates.', 'The interface is in English, Turkish, German and Spanish.']),
       ('What it is not', ['It is not a game engine: it does not make graphics, sound or builds. You write the story and its structure, then take it to your own engine.', 'Nothing to install; it runs in the browser. Writing together needs an internet connection; if it drops, your work waits on the device.'])],
  faq=[('Is Play Maybe free?', 'Yes. There is no paid version of Play Maybe.'),
       ('Can I license my story?', 'Yes. When you share a story with the community you choose "All rights reserved" or one of the Creative Commons licences (CC BY, CC BY-SA, CC BY-NC, CC BY-NC-ND, CC0). Each one says in plain words whether others may share your story, change it and make money from it. Ideas are not protected by a licence; your written text is.'),
       ('What is an authorship record?', 'It takes a fingerprint (SHA-256) of the current text of your story and records its date in Play Maybe and in an independent OpenTimestamps timestamp. The certificate you download shows that the text existed under your name on that date, and anyone can check it at playmaybe.com/dogrula.html. It is evidence, not a court ruling or a registration. It is free.'),
       ('Do I need to code?', 'No. You build the story by writing scenes and choices; there is no code.'),
       ('Do I need an account?', 'You can start writing without one. Sign in with Google to keep your stories across devices and to appear in the community.'),
       ('How is it different from Twine?', 'Twine is a writing tool for one person. Play Maybe is made for teams: you write the same story together, chat and share a task plan. You can still export a Twine file at the end.'),
       ('Who owns the story I write?', 'You do. A story is open only to people with its link until you choose to show it in the community. Details are on the privacy page.'),
       ('Who made Play Maybe?', 'Play Maybe was made by Eclip Software & Entertainment Company (Eclip for short), a technology startup founded in 2026 by four high school students in Türkiye: Yusuf Önal (Founder & Lead Software Developer), Selahaddin Eyyüb Erdoğan and Şimal Ennur Asar (Co-Founders & Creative Designers) and Efe Kemal Kılınç (Co-Founder & Game Developer). Eclip develops and publishes Play Maybe and runs its community. Contact: eclipsoftware.dev@gmail.com.')],
  guide=('branching-story.html', 'How to write a branching story: a step by step guide'), priv=('gizlilik.html', 'Privacy and community rules (Turkish)'),
  cta='Start writing in Play Maybe', dev=('Who made Play Maybe?', ['Play Maybe is developed and published by Eclip Software & Entertainment Company (Eclip for short).', 'Eclip is a technology startup founded in 2026 by four high school students in Türkiye. It was founded to show that, with the right collaboration, young people can build original products while still at school, and it builds its own web, mobile and game products.', 'Eclip owns the design, code and upkeep of the app. The Eclip team also reviews stories and comments reported in the community.'], 'Contact', 'Founders', [('Yusuf Önal','Founder & Lead Software Developer'),('Selahaddin Eyyüb Erdoğan','Co-Founder & Creative Designer'),('Şimal Ennur Asar','Co-Founder & Creative Designer'),('Efe Kemal Kılınç','Co-Founder & Game Developer')]), foot='Play Maybe is developed by Eclip Software & Entertainment Company.', eclip_page='Eclip page', src='Source code (GitHub)', lang_link='Türkçe', faqh='Frequently asked questions', more='More'),
}
for lg, d in P.items():
    url = 'https://playmaybe.com/' + d['file']
    e = html.escape
    ld = {"@context": "https://schema.org", "@graph": [
      {"@type": "AboutPage", "@id": url, "url": url, "name": d['title'], "description": d['desc'], "inLanguage": lg, "about": {"@id": "https://playmaybe.com/#app"}, "isPartOf": {"@id": "https://playmaybe.com/#site"}},
      {"@type": "WebApplication", "@id": "https://playmaybe.com/#app", "name": "Play Maybe", "url": "https://playmaybe.com/", "applicationCategory": "DesignApplication", "operatingSystem": "Web", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TRY"}, "description": d['lead'], "publisher": {"@id": "https://playmaybe.com/#eclip"}, "creator": {"@id": "https://playmaybe.com/#eclip"}},
      {"@type": "Organization", "@id": "https://playmaybe.com/#eclip", "name": "Eclip Software & Entertainment Company", "alternateName": "Eclip", "email": "eclipsoftware.dev@gmail.com", "foundingDate": "2026", "foundingLocation": {"@type": "Country", "name": "Türkiye"}, "founder": [{"@type": "Person", "name": n, "jobTitle": r} for n, r in P["en"]["dev"][4]], "url": "https://getloveroom.com/eclip/", "logo": "https://playmaybe.com/icon-512.png", "sameAs": SAME},
      {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in d['faq']]}]}
    body = f'<p class="ust"><a class="brand" href="/"><b>Play Maybe</b></a><a href="/{d["other"]}" lang="{"en" if lg=="tr" else "tr"}">{d["lang_link"]}</a></p>\n<h1>{e(d["h1"])}</h1>\n<p class="ozet">{e(d["lead"])}</p>\n'
    for h, items in d['sec']:
        body += f'<h2>{e(h)}</h2>\n<ul>' + ''.join(f'<li>{e(i)}</li>' for i in items) + '</ul>\n'
    h, ps, ct, fh, team = d['dev']
    body += f'<section id="eclip">\n<h2>{e(h)}</h2>\n' + ''.join(f'<p>{e(x)}</p>\n' for x in ps) + f'<h3>{e(fh)}</h3>\n<ul class="ekip">' + ''.join(f'<li><b>{e(n)}</b> {e(r)}</li>' for n, r in team) + f'</ul>\n<ul><li>{e(ct)}: <a href="mailto:eclipsoftware.dev@gmail.com">eclipsoftware.dev@gmail.com</a></li><li><a href="https://getloveroom.com/eclip/" rel="noopener">{e(d["eclip_page"])}</a></li><li>Instagram: <a href="https://www.instagram.com/eclipdev/" rel="noopener">@eclipdev</a>, <a href="https://www.instagram.com/eclipdevtr/" rel="noopener">@eclipdevtr</a></li><li><a href="https://github.com/eclipdev/play-maybe" rel="noopener">{e(d["src"])}</a></li></ul>\n</section>\n'
    body += f'<h2>{e(d["faqh"])}</h2>\n' + ''.join(f'<h3>{e(q)}</h3>\n<p>{e(a)}</p>\n' for q, a in d['faq'])
    body += f'<h2>{e(d["more"])}</h2>\n<ul><li><a href="/{"questions" if lg=="en" else "sorular"}/">{"Common problems people solve with Play Maybe" if lg=="en" else "Play Maybe ile çözülen sorunlar"}</a></li><li><a href="/{d["guide"][0]}">{e(d["guide"][1])}</a></li><li><a href="/{d["priv"][0]}">{e(d["priv"][1])}</a></li></ul>\n<p style="margin-top:32px"><a class="btn main" href="/{"?lang=en" if lg=="en" else ""}">{e(d["cta"])}</a></p>\n'
    ldj = json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c')
    st = style.replace('</style>', '.ekip{list-style:none;padding:0}\n.ekip li{margin:6px 0}\n.ekip b{display:block}\nh3{font-size:16px;font-weight:600;margin:20px 0 4px}\n.ozet{font-size:17px;line-height:1.55}\n.alt{max-width:620px;margin:0 auto;padding-block:0 40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));font-size:13px;opacity:.75}\n</style>')
    page = f'''<!doctype html>
<html lang="{lg}">
<head>
<meta charset="utf-8">
{head_common}<title>{e(d["title"])}</title>
<meta name="description" content="{e(d["desc"])}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="tr" href="https://playmaybe.com/hakkinda.html">
<link rel="alternate" hreflang="en" href="https://playmaybe.com/about.html">
<link rel="alternate" hreflang="x-default" href="https://playmaybe.com/about.html">
<meta property="og:title" content="{e(d["title"])}">
<meta property="og:description" content="{e(d["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:site_name" content="Play Maybe">
<meta property="og:locale" content="{d["locale"]}">
<meta property="og:image" content="https://playmaybe.com/paylas.png">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
{st}
<script type="application/ld+json">{ldj}</script>
</head>
<body>
<main>
{body}</main>
<footer class="alt"><p>{e(d['foot'])} <a href="#eclip">Eclip</a></p></footer>
</body>
</html>
'''
    open(d['file'], 'w', encoding='utf8', newline='\n').write(page)
    print('yazildi', d['file'], len(page))
