"""Yayından önce çalıştır: dosya adreslerine içerik damgası basar, böylece ziyaretçi eski ve yeni dosyayı karışık yüklemez."""
import hashlib
import re


def damga(m):
    icerik = open(m[2], "rb").read().replace(b"\r", b"")
    return f'{m[1]}="{m[2]}?v={hashlib.sha1(icerik).hexdigest()[:8]}"'


# Sözlük sürümleri dil.js içine yazılır; dil.js onları document.write ile yükler.
import glob, os, json
surumler = {}
for f in sorted(glob.glob("diller/*.js")):
    surumler[os.path.basename(f)[:-3]] = hashlib.sha1(open(f, "rb").read().replace(b"\r", b"")).hexdigest()[:8]
d = open("dil.js", encoding="utf-8").read()
d = re.sub(r"const SURUM = \{[^}]*\};", "const SURUM = " + json.dumps(surumler).replace('"', '"').replace(", ", ", ") + ";", d)
open("dil.js", "w", encoding="utf-8", newline="\n").write(d)

for sayfa in ["index.html", "gizlilik.html", "dogrula.html"]:
    s = open(sayfa, encoding="utf-8").read()
    s = re.sub(r'(href|src)="([\w-]+\.(?:css|js))(?:\?v=\w+)?"', damga, s)
    open(sayfa, "w", encoding="utf-8", newline="\n").write(s)
print("damgalandı")
