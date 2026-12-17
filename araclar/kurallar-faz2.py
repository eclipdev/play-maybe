"""Faz 2 kuralları: yorum yanıtı, engellenen kişinin adı, bildirim tercihleri, ekip daveti.
Tekrar çalıştırmak güvenlidir. Sonra: npx prettier@3 --write database.rules.json"""
import json

P = "database.rules.json"
r = json.load(open(P, encoding="utf8"))
R = r["rules"]


def last_x(node):
    if "$x" in node:
        node["$x"] = node.pop("$x")


# 1. Yorum yanıtı: re, aynı kurgudaki bir üst yoruma işaret eder; yanıta yanıt yok.
c = R["plays"]["$p"]["talk"]["$c"]
c["re"] = {
    ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 20 && newData.val() !== $c"
    " && root.child('plays/' + $p + '/talk/' + newData.val() + '/text').exists()"
    " && !root.child('plays/' + $p + '/talk/' + newData.val() + '/re').exists()"
}
last_x(c)

# 2. Engel: değer true ya da engellenen kişinin adı (listede göstermek için).
R["blocks"]["$u"]["$v"][".validate"] = (
    "(newData.val() === true || (newData.isString() && newData.val().length >= 1 && newData.val().length <= 40)) && $v !== $u"
)

# 3. Bildirim tercihleri: nprefs/$u/$k = false ise o tür bildirim yazılamaz.
R["nprefs"] = {
    "$u": {
        ".read": "auth != null && auth.uid === $u",
        ".write": "auth != null && auth.uid === $u && auth.token.firebase.sign_in_provider !== 'anonymous'",
        "$k": {
            ".validate": "newData.val() === false && ("
            + " || ".join(f"$k === '{k}'" for k in ["takip", "yorum", "yanit", "istek", "davet", "begeni"])
            + ")"
        },
    }
}

# 4. Gelen kutusu: kapalı tür yazılamaz; davet yalnızca o ekibin üyesinden gelir.
n = R["inbox"]["$u"]["$n"]
eski = "!newData.child('seen').exists()))"
ek = (
    "!newData.child('seen').exists()"
    " && !root.child('nprefs/' + $u + '/' + newData.child('k').val()).exists()"
    " && (newData.child('k').val() !== 'davet' || root.child('teams/' + newData.child('ref').val() + '/members/' + auth.uid).exists())))"
)
if "nprefs/" not in n[".validate"]:
    assert n[".validate"].count(eski) == 1, "inbox .validate beklenen biçimde değil"
    n[".validate"] = n[".validate"].replace(eski, ek)

json.dump(r, open(P, "w", encoding="utf8"), ensure_ascii=False, indent=2)
print("faz 2 kurallari eklendi")
