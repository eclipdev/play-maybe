# Play Maybe'yi yayına alma

Düz HTML sitesi, derleme yok. Veriler Firebase Realtime Database'de, site GitHub Pages'te durur. İkisinin de ücretsiz katmanı başlangıç için yeterli.

## 1. Alan adı

2 Aralık 2026'da TMview'de (EUIPO ve katılımcı ofisler) "playmaybe" için kayıt yoktu, "play maybe" aramasında yalnızca süresi dolmuş bir kozmetik markası çıktı. Bu bir hukuki görüş değildir, TÜRKPATENT'in kendi sayfasından da bak. Alırken ilk yıl fiyatına değil **yenileme ücretine** bak.

## 2. Firebase (bir kez, yaklaşık 5 dakika)

1. https://console.firebase.google.com adresinde **yeni proje** aç. Love Room'un projesini kullanma, veriler ve kurallar karışır.
2. **Authentication → Sign-in method → Anonymous** seçeneğini aç. Kullanıcıya hesap sorulmaz.
3. **Realtime Database → Create database**, bölge `europe-west1`, kilitli mod.
4. **Rules** sekmesine `database.rules.json` içeriğini yapıştır, **Publish** de.
5. **Project settings → Your apps → Web** ile uygulama ekle. `databaseURL` ve `apiKey` değerlerini `ayar.js` içindeki `canli` satırına yaz. Bu iki değer gizli değildir.

## 3. Yayın

GitHub Pages'e şu dosyalar gider: `index.html`, `stil.css`, `ekler.css`, `ayar.js`, `ortak.js`, `kontrol.js`, `uygulama.js`, `ekler.js`, `gizlilik.html`, `pascal.svg`, `pascal.png`.

## Yapay zekâ

Web sürümünde sunucu ve ücret yoktur. Uygulama talimatı hazırlar, kullanıcı kendi aracına (ChatGPT, Claude, Gemini) yapıştırır ve yanıtı geri getirir. Claude içinde açılan örnek sürümde yapay zekâ doğrudan çalışır.

## Topluluğu açmadan önce

- Üç kişinin bildirdiği kurgu listeden düşer. Firebase konsolundaki `vitrin` bölümüne haftada bir bak, uygunsuz olanı sil.
- Katılma istekleri iletişim bilgisi içerir. Yalnızca kurgunun ekibi görür. Gizlilik metni `gizlilik.html` dosyasında, yayından önce bir yetişkine ya da hukuktan anlayan birine okut.

## Bilgisayarda deneme

Java 17 gerekir. Bu klasörde iki ayrı pencerede:

```powershell
npx.cmd firebase-tools@13.35.1 emulators:start --project demo-playmaybe --only auth,database
```

```powershell
python -m http.server 5231 --bind 127.0.0.1
```

`http://localhost:5231` ve `http://127.0.0.1:5231` iki ayrı kişi gibi davranır. Testler:

```powershell
node testler/kontrol.mjs
```

```powershell
node testler/kurallar.mjs
```

Tek dosyalık örnek sürüm `python tek-dosya.py ../playmaybe.html` ile üretilir.
