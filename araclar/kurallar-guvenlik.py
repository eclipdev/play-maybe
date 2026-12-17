"""Kimlik denetimi: sahne, seçenek, fikir, kayıt, plan ve sohbet kimlikleri HTML özniteliğine yazılır.
Yalnızca harf, rakam, _ ve - kabul edilir (uygulamanın ürettikleri bunlardır). Tekrar çalıştırılabilir."""
import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
d = json.loads(p.read_text(encoding="utf8"))
r = d["rules"]
def kimlik(node, ad):
    v = node.get(".validate", "")
    kosul = f"{ad}.matches(/^[A-Za-z0-9_-]+$/)"
    if kosul not in v:
        node[".validate"] = kosul + (" && " + v if v else "")
oda = r["rooms"]["$r"]
kimlik(oda["scenes"]["$s"], "$s")
kimlik(oda["scenes"]["$s"]["options"]["$o"], "$o")
kimlik(oda["scenes"]["$s"]["ideas"]["$i"], "$i")
kimlik(oda["scenes"]["$s"]["log"]["$l"], "$l")
kimlik(oda["plan"]["$k"], "$k")
kimlik(oda["chat"]["$m"], "$m")
kimlik(r["plays"]["$p"]["ideas"]["$i"], "$i")
kimlik(r["plays"]["$p"]["talk"]["$c"], "$c")
kimlik(r["forum"]["$k"], "$k")
kimlik(r["forumy"]["$k"]["$r"], "$r")
kimlik(r["teams"]["$t"]["chat"]["$m"], "$m")
p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
print("kimlik denetimi tamam")
