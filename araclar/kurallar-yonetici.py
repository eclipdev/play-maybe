"""Yönetici yetkisi: Eclip hesabı + Firebase'de /yoneticiler altına eklenen e-postalar.
Anahtar, e-postanın küçük harfli ve noktaları virgüle çevrilmiş halidir: ad.soyad@gmail.com -> ad,soyad@gmail,com
Liste yalnızca Firebase konsolundan değiştirilir; kurallar siteden yazmaya izin vermez."""
import json, pathlib
yol = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
s = yol.read_text(encoding="utf8")
ESKI = "auth.token.email === 'eclipsoftware.dev@gmail.com' && auth.token.email_verified === true"
ANAHTAR = "auth.token.email.toLowerCase().replace('.', ',')"
YENI = ("auth.token.email_verified === true && (auth.token.email === 'eclipsoftware.dev@gmail.com' || "
        "root.child('yoneticiler/' + " + ANAHTAR + ").val() === true)")
s = s.replace(ESKI, YENI)
k = json.loads(s)
k["rules"]["yoneticiler"] = {
    ".read": "auth != null && " + YENI,
    "$e": {".read": "auth != null && auth.token.email_verified === true && " + ANAHTAR + " === $e"},
}
yol.write_text(json.dumps(k, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
print("yonetici kurali:", s.count(YENI), "yer")
