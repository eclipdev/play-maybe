"""Forum kuralları: konular forum/$k, yanıtlar forumy/$k/$r (tekrar çalıştırılabilir).
Yalnız Google ile girenler yazar; düzenleme yok; yazan ya da yönetici siler; bildirim r/$uid."""
import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
d = json.loads(p.read_text(encoding="utf8"))
r = d["rules"]
G = "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous'"
ADM = ("auth != null && auth.token.email_verified === true && (auth.token.email === 'eclipsoftware.dev@gmail.com' || "
       "root.child('yoneticiler/' + auth.token.email.toLowerCase().replace('.', ',')).val() === true)")
txt = lambda n, lo=0: {".validate": f"newData.isString() && newData.val().length >= {lo} && newData.val().length <= {n}"}
KAT = " || ".join(f"newData.val() === '{k}'" for k in ["soru", "fikir", "ekip", "paylas", "diger"])
rep = lambda yer: {"$u": {".write": f"{G} && auth.uid === $u && root.child('{yer}').exists()", ".validate": "newData.val() === true"}}
sil = f"(auth != null && data.exists() && !newData.exists() && (data.child('u').val() === auth.uid || ({ADM})))"
r["forum"] = {".read": "auth != null", ".indexOn": ["t"], "$k": {
    ".write": f"({G} && !data.exists() && $k.length <= 24 && newData.child('u').val() === auth.uid && newData.parent().parent().child('lim/' + auth.uid).val() === now) || {sil}",
    ".validate": "newData.hasChildren(['u', 'n', 'b', 'x', 't', 'k'])",
    "u": {".validate": "newData.isString()"}, "n": txt(40, 1), "b": txt(100, 3), "x": txt(2000, 1),
    "t": {".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"},
    "k": {".validate": KAT},
    "r": rep("forum/' + $k + '"),
    "$x": {".validate": False}}}
r["forumy"] = {".read": "auth != null", "$k": {
    ".write": f"auth != null && !newData.exists() && (root.child('forum/' + $k + '/u').val() === auth.uid || ({ADM}))",
    ".indexOn": ["t"], "$r": {
    ".write": f"({G} && !data.exists() && $r.length <= 24 && root.child('forum/' + $k).exists() && newData.child('u').val() === auth.uid && newData.parent().parent().parent().child('lim/' + auth.uid).val() === now) || {sil}",
    ".validate": "newData.hasChildren(['u', 'n', 'x', 't'])",
    "u": {".validate": "newData.isString()"}, "n": txt(40, 1), "x": txt(1000, 1),
    "t": {".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"},
    "r": rep("forumy/' + $k + '/' + $r + '"),
    "$x": {".validate": False}}}}
p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
print("forum kurallari tamam")
