"""Web sürümünü tek HTML dosyasında toplar (Claude'da paylaşılan örnek sürüm için). Firebase bağlantısı olmadan çalışır."""
import base64, re, sys
oku = lambda f: open(f, encoding="utf-8").read()
s = oku("index.html")
baslik = re.search(r"<title>.*?</title>", s).group(0)
font = re.search(r'<link rel="stylesheet" href="https://fonts[^"]*"', s).group(0) + ">"
govde = s[s.index("<body>") + 6:re.search(r'<script src="ayar\.js', s).start()]
simge = "data:image/svg+xml;base64," + base64.b64encode(open("pascal.svg", "rb").read()).decode()
govde = govde.replace('src="pascal.svg"', f'src="{simge}"')
govde = govde.replace(' <a href="gizlilik.html">Gizlilik ve topluluk kuralları</a>', '')
js = "\n".join(oku(f).replace('"use strict";', "", 1) for f in ["ortak.js", "kontrol.js", "uygulama.js", "hesap.js", "ekler.js", "ekip.js", "sayfalar.js", "acilis.js"])
assert "</script" not in js
cikti = f'{baslik}\n<meta name="claude:viewport-fit-sides" content="cover">\n{font}\n<style>\n{oku("stil.css")}\n{oku("ekler.css")}</style>\n{govde}<script>\n"use strict";\n{js}</script>\n'
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(cikti)
print(len(cikti), "karakter")
