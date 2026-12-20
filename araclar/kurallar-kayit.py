"""Lisans ve yazarlık kaydı kuralları (tekrar çalıştırılabilir).
vitrin/$p/lic: Creative Commons anahtarı. kayit/$h: SHA-256 izi anahtar; yalnız Google ile girenler, bir kez yazar,
değiştirilemez, tarihi sunucu koyar. İzi bilen okur (liste yok). Yalnız yönetici siler."""
import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
d = json.loads(p.read_text(encoding="utf8"))
r = d["rules"]
G = "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous'"
ADM = ("auth != null && auth.token.email_verified === true && (auth.token.email === 'eclipsoftware.dev@gmail.com' || "
       "root.child('yoneticiler/' + auth.token.email.toLowerCase().replace('.', ',')).val() === true)")
txt = lambda n, lo=0: {".validate": f"newData.isString() && newData.val().length >= {lo} && newData.val().length <= {n}"}
LIC = lambda keys: " || ".join(f"newData.val() === '{k}'" for k in keys)
r["vitrin"]["$p"]["lic"] = {".validate": LIC(["by", "bysa", "bync", "byncnd", "cc0"])}
r["kayit"] = {"$h": {
    ".read": "$h.matches(/^[0-9a-f]{64}$/)",
    ".write": f"({G} && !data.exists() && newData.exists() && $h.matches(/^[0-9a-f]{{64}}$/) && newData.child('u').val() === auth.uid && newData.parent().parent().child('lim/' + auth.uid).val() === now) || ({ADM} && data.exists() && !newData.exists())",
    ".validate": "newData.hasChildren(['u', 't', 'title', 'by', 'lic'])",
    "u": {".validate": "newData.isString()"},
    "t": {".validate": "newData.isNumber() && newData.val() === now"},
    "title": txt(60, 1), "by": txt(24, 1),
    "lic": {".validate": LIC(["hakli", "by", "bysa", "bync", "byncnd", "cc0"])},
    "$x": {".validate": False}}}
p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print("kayit kurallari yazildi")
