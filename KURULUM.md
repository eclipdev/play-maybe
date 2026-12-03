# Play Maybe: yayın ve bakım

Düz HTML sitesi, derleme yok. Canlı adres: https://eclipdev.github.io/play-maybe/

## Kurulu olanlar (2 Aralık 2026)

- **GitHub Pages:** `eclipdev/play-maybe` deposunun `main` dalı. Yüklenen her değişiklik bir iki dakikada yayına girer.
- **Firebase:** `play-maybe` projesi, ücretsiz Spark planı. Realtime Database Belçika'da (`europe-west1`), anonim ve Google girişi açık. Analytics ve Gemini kapalı.
- **Kurallar:** `database.rules.json` değişirse Firebase konsolunda **Realtime Database → Rules** bölümüne yeniden yapıştırılıp **Publish** denir. Kendiliğinden yüklenmez.

- **Yayınlama:** Değişiklikten sonra `python surum.py` çalıştırılır, sonra yüklenir. Bu adım atlanırsa ziyaretçiler birkaç dakika eski dosyaları görebilir.
- **Google girişi:** Yeni bir alan adı eklenince Firebase konsolunda **Authentication → Settings → Authorized domains** listesine de yazılmalı, yoksa giriş penceresi açılmaz.

## Alan adı: playmaybe.com

2 Aralık 2026'da TMview'de (EUIPO ve katılımcı ofisler) "playmaybe" için kayıt yoktu, "play maybe" aramasında yalnızca süresi dolmuş bir kozmetik markası çıktı. Bu bir hukuki görüş değildir, TÜRKPATENT'in kendi sayfasından da bak. Alırken ilk yıl fiyatına değil **yenileme ücretine** bak.

Alındıktan sonra alan adı panelinde şu kayıtlar eklenir:

| Tür | Ad | Değer |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | eclipdev.github.io |

Ardından GitHub'da **Settings → Pages → Custom domain** kutusuna `playmaybe.com` yazılır ve **Enforce HTTPS** açılır.

## Sesli konuşma

Ses tarayıcılar arasında doğrudan gider, sunucu ücreti yoktur. Bazı ağlarda (özellikle iki taraf da mobil internetteyse) doğrudan bağlantı kurulamaz. `#sayilar` sayfasındaki ses bağlantısı kurulamayanlar çoğalırsa aktarma sunucusu (TURN) gerekir. Alınınca `ayar.js` içine `ice` listesi eklenir:

```js
ice: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "turn:...", username: "...", credential: "..." }]
```

Bu dosya herkese açıktır. Kalıcı bir TURN şifresi yazma, süreli şifre veren bir hizmet seç.

## Kod nerede?

| Dosya | İşi |
|---|---|
| `temel.js`, `uygulama.js`, `kart.js`, `yuzey.js` | Kurgu verisi, sahne kartları, ağaç ve oynama |
| `ortak.js` | Firebase ile konuşan tek dosya |
| `birlikte.js`, `ekip.js`, `ses.js` | Ortak yazma, yazı kilidi, kurgunun yazarları, sesli konuşma |
| `sohbet.js`, `ekipler.js` | Yazılı sohbet, ekip kurma ve ekip sayfası |
| `kontrol.js`, `sayac.js` | Kontrol listesi, dışa aktarma, sayaç ve koşullar |
| `topluluk.js`, `paylas.js`, `sayfalar.js`, `yeni.js` | Topluluk, paylaşma, sayfalar, yeni işaretleri |
| `hesap.js`, `yonetim.js` | Giriş, hesap silme, inceleme ve sayılar |
| `stil.css`, `ekler.css`, `duzen.css` | Temel biçim, ek ekranlar, sayfa düzeni (sonuncusu öncekileri ezer) |

## Yapay zekâ

Web sürümünde sunucu ve ücret yoktur. Uygulama talimatı hazırlar, kullanıcı kendi aracına (ChatGPT, Claude, Gemini) yapıştırır ve yanıtı geri getirir. Claude içinde açılan örnek sürümde yapay zekâ doğrudan çalışır.

## Topluluk bakımı

- `eclipsoftware.dev@gmail.com` hesabıyla girince hesap menüsünde **Bildirilenler** çıkar. Haftada bir bak: **Sorun yok** bildirimi sıfırlar, **Topluluktan kaldır** kurguyu listeden siler ve yeniden yayınlanmasını engeller, **Yorumu sil** yorumu siler. Üç bildirim alan kurgu sen bakmadan da listeden düşer.
- Kullanım sayıları ve hata sayıları `#sayilar` sayfasında. Hata satırı `dosya-satır` biçimindedir, yazılan metin hiç gönderilmez.
- Katılma istekleri iletişim bilgisi içerir. Yalnızca kurgunun ekibi görür. Gizlilik metni `gizlilik.html` dosyasında, yayından önce bir yetişkine ya da hukuktan anlayan birine okut.

## Bilgisayarda deneme

Java 17 gerekir. Bu klasörde iki ayrı pencerede:

```powershell
npx.cmd firebase-tools@13.35.1 emulators:start --project demo-playmaybe --only auth,database
```

```powershell
python -m http.server 5231 --bind 127.0.0.1
```

`http://localhost:5231` ve `http://127.0.0.1:5231` iki ayrı kişi gibi davranır. Testler (ikincisi ve üçüncüsü benzetici açıkken):

```powershell
node testler/kontrol.mjs
```

```powershell
node testler/kurallar.mjs
```

```powershell
node testler/akis.mjs
```

Sonuncusu görünmez tarayıcıda dört kişiyle yazar, yazışır, ekip kurar, sesli konuşur, oynar, yorum yapar ve inceler. Her yayından önce çalıştır.

Tek dosyalık örnek sürüm `python tek-dosya.py ../playmaybe.html` ile üretilir.
