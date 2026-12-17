# Faz 1 sosyal kurallarını database.rules.json'a ekler (tekrar çalıştırılabilir).
import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
d = json.loads(p.read_text(encoding="utf8"))
r = d["rules"]
G = "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous'"
SK = "($k === 'yazar' || $k === 'tasarim' || $k === 'cizer' || $k === 'karakter' || $k === 'ses' || $k === 'kod' || $k === 'test')"
root = "newData.parent().parent().parent()"  # x/$a/$b -> kök
skills = {"$k": {".validate": SK + " && newData.val() === true"}}
txt = lambda n, lo=0: {".validate": f"newData.isString() && newData.val().length >= {lo} && newData.val().length <= {n}"}
r["profiles"] = {"$u": {
    ".read": "auth != null && (data.child('vis').val() === 'acik' || auth.uid === $u)",
    ".write": f"{G} && auth.uid === $u",
    ".validate": "newData.hasChildren(['name', 'vis', 't']) && (newData.child('vis').val() === 'acik' || !newData.parent().parent().child('people/' + $u).exists())",
    "name": txt(40, 1), "bio": txt(300), "likes": txt(120),
    "skills": skills,
    "pic": {".validate": "newData.isString() && newData.val().length <= 66000 && newData.val().beginsWith('data:image/jpeg;base64,')"},
    "vis": {".validate": "newData.val() === 'acik' || newData.val() === 'gizli'"},
    "t": {".validate": "newData.isNumber() && newData.val() <= now"},
    "$x": {".validate": False}}}
r["people"] = {".read": "auth != null", ".indexOn": ["t"], "$u": {
    ".write": f"{G} && auth.uid === $u && (!newData.exists() || newData.parent().parent().child('profiles/' + $u + '/vis').val() === 'acik')",
    ".validate": "newData.hasChildren(['name', 't'])",
    "name": txt(40, 1), "skills": skills,
    "t": {".validate": "newData.isNumber() && newData.val() <= now"},
    "$x": {".validate": False}}}
r["follows"] = {".read": "auth != null", "$u": {"$v": {
    ".write": f"{G} && auth.uid === $u",
    ".validate": "newData.val() === true && $v !== $u && !root.child('blocks/' + $v + '/' + $u).exists() && root.child('profiles/' + $v).exists()"}}}
r["followers"] = {".read": "auth != null", "$v": {"$u": {
    ".write": f"({G} && auth.uid === $u) || (auth != null && auth.uid === $v && !newData.exists())",
    ".validate": f"newData.val() === true && {root}.child('follows/' + $u + '/' + $v).val() === true"}}}
K = " || ".join(f"newData.val() === '{k}'" for k in ["takip", "yorum", "yanit", "istek", "davet", "begeni"])
same = " && ".join(f"newData.child('{k}').val() === data.child('{k}').val()" for k in ["k", "from", "t", "ref", "x", "n"])
r["inbox"] = {"$u": {".read": "auth != null && auth.uid === $u", ".indexOn": ["t"], "$n": {
    ".write": f"auth != null && (auth.uid === $u || (!data.exists() && {G}))",
    ".validate": "newData.hasChildren(['k', 'from', 't']) && $n.length <= 24 && (data.exists() ? (" + same + ") : (newData.child('from').val() === auth.uid && newData.child('t').val() === now && $u !== auth.uid && !root.child('blocks/' + $u + '/' + auth.uid).exists() && " + root + ".child('lim/' + auth.uid).val() === now && !newData.child('seen').exists()))",
    "k": {".validate": K}, "from": txt(40), "n": txt(40), "ref": txt(60), "x": txt(80),
    "t": {".validate": "newData.isNumber()"}, "seen": {".validate": "newData.val() === true"},
    "$x": {".validate": False}}}}
r["lim"] = {"$u": {".read": "auth != null && auth.uid === $u", ".write": "auth != null && auth.uid === $u",
    ".validate": "newData.val() === now && (!data.exists() || data.val() < now - 2000)"}}
r["blocks"] = {"$u": {".read": "auth != null && auth.uid === $u", "$v": {
    ".write": "auth != null && auth.uid === $u", ".validate": "newData.val() === true && $v !== $u"}}}
u = r["users"]["$u"]
u["saved"] = {"$p": {".validate": "$p.length <= 24 && newData.isNumber()"}}
v = r["vitrin"]["$p"]
v["u"] = {".validate": "newData.val() === data.val() || (!data.exists() && newData.val() === auth.uid)"}
G2 = " || ".join(f"newData.val() === '{k}'" for k in ["macera", "gizem", "gerilim", "bilimkurgu", "fantastik", "gunluk", "komedi", "egitim", "diger"])
v["g"] = {".validate": G2}
v["s"] = {".validate": " || ".join(f"newData.val() === '{k}'" for k in ["fikir", "plan", "yapim", "test", "bitti"])}
v["tags"] = txt(80)
L = "(root.child('plays/' + $p + '/done/' + auth.uid + '/l').val() === true)"
NL = "(" + root + ".child('plays/' + $p + '/done/' + auth.uid + '/l').val() === true)"
v["lk"] = {".write": "auth != null && root.child('vitrin/' + $p + '/t').exists()",
    ".validate": f"newData.isNumber() && (newData.val() === data.val() || (newData.val() === (data.exists() ? data.val() : 0) + 1 && !{L} && {NL}) || (newData.val() === data.val() - 1 && {L} && !{NL}))"}
p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print("tamam")
