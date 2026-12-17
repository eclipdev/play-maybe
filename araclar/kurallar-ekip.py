"""Ekip stili kuralları: teams/$t/style yalnızca kurucu tarafından yazılır.
Tekrar çalıştırmak güvenlidir. Sonra: npx prettier@3 --write database.rules.json"""
import json

P = "database.rules.json"
r = json.load(open(P, encoding="utf8"))
t = r["rules"]["teams"]["$t"]

# Kurucu olmayan üye stili silemesin (silme işleminde .validate çalışmaz).
eski = "newData.child('owner').val() === data.child('owner').val()))))"
yeni = "newData.child('owner').val() === data.child('owner').val() && newData.child('style').exists() === data.child('style').exists()))))"
if "newData.child('style').exists()" not in t[".write"]:
    assert t[".write"].count(eski) == 1, "teams .write beklenen biçimde değil"
    t[".write"] = t[".write"].replace(eski, yeni)

kurucu = "root.child('teams/' + $t + '/owner').val() === auth.uid"
t["style"] = {
    ".validate": kurucu + " && newData.hasChildren(['c'])",
    "c": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 9 && newData.val() % 1 === 0"},
    "k": {".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 3"},
    "m": {".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 80"},
    "th": {".validate": "newData.isString() && newData.val().matches(/^(gece|defter|orman|seker|ekran)$/)"},
    "$x": {".validate": False},
}
# $x en sonda kalsın
x = t.pop("$x")
t["$x"] = x
json.dump(r, open(P, "w", encoding="utf8"), ensure_ascii=False, indent=2)
print("ekip stili kurallari eklendi")
