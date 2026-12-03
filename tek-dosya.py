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
css = "\n".join(oku(f) for f in re.findall(r'<link rel="stylesheet" href="([\w-]+\.css)', s))
js = "\n".join(oku(f).replace('"use strict";', "", 1) for f in re.findall(r'<script src="([\w-]+\.js)', s) if f != "ayar.js")
assert "</script" not in js
cikti = f'{baslik}\n<meta name="claude:viewport-fit-sides" content="cover">\n{font}\n<style>\n{css}</style>\n{govde}<script>\n"use strict";\n{js}</script>\n'
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(cikti)
print(len(cikti), "karakter")
