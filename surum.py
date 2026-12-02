"""Yayından önce çalıştır: dosya adreslerine içerik damgası basar, böylece ziyaretçi eski ve yeni dosyayı karışık yüklemez."""
import hashlib
import re


def damga(m):
    icerik = open(m[2], "rb").read().replace(b"\r", b"")
    return f'{m[1]}="{m[2]}?v={hashlib.sha1(icerik).hexdigest()[:8]}"'


for sayfa in ["index.html", "gizlilik.html"]:
    s = open(sayfa, encoding="utf-8").read()
    s = re.sub(r'(href|src)="([\w-]+\.(?:css|js))(?:\?v=\w+)?"', damga, s)
    open(sayfa, "w", encoding="utf-8", newline="\n").write(s)
print("damgalandı")
