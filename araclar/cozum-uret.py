# Soru-çözüm sayfalarını üretir: sorular/ (tr) ve questions/ (en), her birinde bir dizin sayfası.
# İçerik araclar/cozum-icerik.py içinde. Çalıştır: python araclar/cozum-uret.py
# Site haritasına eklenecek adresleri de yazdırır.
import hashlib, html, importlib.util, json, os, re

spec = importlib.util.spec_from_file_location("icerik", os.path.join(os.path.dirname(__file__), "cozum-icerik.py"))
C = importlib.util.module_from_spec(spec)
spec.loader.exec_module(C)

SITE = "https://playmaybe.com"
DIR = {"tr": "sorular", "en": "questions"}
LOCALE = {"tr": "tr_TR", "en": "en_US"}
e = html.escape

src = open("branching-story.html", encoding="utf8").read()
head_common = src[src.index("<meta http-equiv"):src.index("<title>")]
style = src[src.index('<link rel="icon"'):src.index("</style>") + 8]


def damga(m):
    # Alt klasörden de çalışsın diye kök yolu, güncel içerik damgasıyla
    f = m[2]
    v = hashlib.sha1(open(f, "rb").read().replace(b"\r", b"")).hexdigest()[:8] if f.endswith(".css") else None
    return f'{m[1]}="/{f}' + (f'?v={v}"' if v else '"')


style = re.sub(r'(href)="([\w-]+\.(?:css|png))(?:\?v=\w+)?"', damga, style)
style = style.replace("</style>", """.ust{display:flex;justify-content:space-between;align-items:center;gap:12px}
.yol{font-size:13px;opacity:.75;margin-top:18px}
.yol a{color:inherit}
.kisa{font-size:17px;line-height:1.6;margin-top:12px}
.adim{padding-left:1.4em}
.adim li{margin:8px 0;line-height:1.55}
h3{font-size:16px;font-weight:600;margin:20px 0 4px}
.grup{list-style:none;padding:0}
.grup li{margin:10px 0}
.grup a{font-weight:500}
.grup small{display:block;opacity:.75;font-size:14px;margin-top:2px}
.alt{max-width:620px;margin:0 auto;padding-block:0 40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));font-size:13px;opacity:.75}
</style>""")


def url(lg, slug):
    return f"{SITE}/{DIR[lg]}/{slug}" + ("" if slug.endswith("/") else ".html")


def app_link(lg, frag):
    return "/" + ("?lang=en" if lg == "en" else "") + frag


ORG = {"@type": "Organization", "@id": f"{SITE}/#eclip", "name": "Eclip Software & Entertainment Company", "alternateName": "Eclip", "url": "https://getloveroom.com/eclip/"}
APP = {"@type": "WebApplication", "@id": f"{SITE}/#app", "name": "Play Maybe", "url": f"{SITE}/", "applicationCategory": "DesignApplication", "operatingSystem": "Web", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TRY"}, "publisher": {"@id": f"{SITE}/#eclip"}}


def page(lg, d, alt_lg, alt_url, ld, body):
    ldj = json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c")
    H = C.HUB[lg]
    me = d["canon"]
    alts = {lg: me, alt_lg: alt_url}
    return f'''<!doctype html>
<html lang="{lg}">
<head>
<meta charset="utf-8">
{head_common}<title>{e(d["title"])}</title>
<meta name="description" content="{e(d["desc"])}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{me}">
<link rel="alternate" hreflang="tr" href="{alts["tr"]}">
<link rel="alternate" hreflang="en" href="{alts["en"]}">
<link rel="alternate" hreflang="x-default" href="{alts["en"]}">
<meta property="og:title" content="{e(d["title"])}">
<meta property="og:description" content="{e(d["desc"])}">
<meta property="og:url" content="{me}">
<meta property="og:site_name" content="Play Maybe">
<meta property="og:locale" content="{LOCALE[lg]}">
<meta property="og:image" content="{SITE}/paylas.png">
<meta property="og:type" content="article">
<meta name="twitter:card" content="summary_large_image">
{style}
<script type="application/ld+json">{ldj}</script>
</head>
<body>
<main>
<p class="ust"><a class="brand" href="/{"?lang=en" if lg == "en" else ""}"><b>Play Maybe</b></a><a href="{alt_url.replace(SITE, "")}" lang="{alt_lg}">{e(H["oth_lbl"])}</a></p>
{body}</main>
<footer class="alt"><p>{e(H["foot"])} <a href="/{H["about"]}">Eclip</a></p></footer>
</body>
</html>
'''


def write(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf8", newline="\n").write(s)


by_slug = {lg: {p[lg]["slug"]: p for p in C.SAYFALAR} for lg in DIR}
adresler = []

for p in C.SAYFALAR:
    for lg in DIR:
        d = dict(p[lg])
        H = C.HUB[lg]
        alt_lg = "en" if lg == "tr" else "tr"
        d["canon"] = url(lg, d["slug"])
        alt_url = url(alt_lg, p[alt_lg]["slug"])
        hub_url = url(lg, "")
        hub_url = f"{SITE}/{DIR[lg]}/"
        q = d["h1"]
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "WebPage", "@id": d["canon"], "url": d["canon"], "name": d["title"], "description": d["desc"], "inLanguage": lg,
             "isPartOf": {"@id": f"{SITE}/#site"}, "about": {"@id": f"{SITE}/#app"}, "publisher": {"@id": f"{SITE}/#eclip"},
             "dateModified": "2026-12-21", "breadcrumb": {"@id": d["canon"] + "#yol"}},
            {"@type": "BreadcrumbList", "@id": d["canon"] + "#yol", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Play Maybe", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": H["hubname"], "item": hub_url},
                {"@type": "ListItem", "position": 3, "name": q, "item": d["canon"]}]},
            {"@type": "HowTo", "name": q, "description": d["kisa"], "inLanguage": lg, "tool": {"@id": f"{SITE}/#app"},
             "step": [{"@type": "HowToStep", "position": i + 1, "text": s} for i, s in enumerate(d["adim"])]},
            {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in [(q, d["kisa"])] + d["faq"]]},
            APP, ORG]}
        body = f'<p class="yol"><a href="/{"?lang=en" if lg == "en" else ""}">Play Maybe</a> / <a href="/{DIR[lg]}/">{e(H["hubname"])}</a></p>\n'
        body += f'<h1>{e(q)}</h1>\n<h2>{e(H["kisa_lbl"])}</h2>\n<p class="kisa">{e(d["kisa"])}</p>\n'
        body += f'<h2>{e(H["adim_lbl"])}</h2>\n<ol class="adim">' + "".join(f"<li>{e(s)}</li>" for s in d["adim"]) + "</ol>\n"
        body += f'<p style="margin-top:24px"><a class="btn main" href="{app_link(lg, p["app"])}">{e(H["cta"])}</a></p>\n'
        body += f'<h2>{e(H["not_lbl"])}</h2>\n<ul>' + "".join(f"<li>{e(s)}</li>" for s in d["notlar"]) + "</ul>\n"
        body += f'<h2>{e(H["faq_lbl"])}</h2>\n' + "".join(f"<h3>{e(a)}</h3>\n<p>{e(b)}</p>\n" for a, b in d["faq"])
        body += f'<h2>{e(H["ilgili_lbl"])}</h2>\n<ul class="grup">' + "".join(
            f'<li><a href="/{DIR[lg]}/{r}.html">{e(by_slug[lg][r][lg]["h1"])}</a></li>' for r in d["ilgili"]) + "</ul>\n"
        body += f'<h2>{e(H["more"])}</h2>\n<ul><li><a href="/{DIR[lg]}/">{e(H["h1"])}</a></li><li><a href="/{H["rehber"][0]}">{e(H["rehber"][1])}</a></li><li><a href="/{H["nedir"][0]}">{e(H["nedir"][1])}</a></li></ul>\n'
        write(f'{DIR[lg]}/{d["slug"]}.html', page(lg, d, alt_lg, alt_url, ld, body))
        adresler.append(d["canon"])

for lg in DIR:
    H = dict(C.HUB[lg])
    alt_lg = "en" if lg == "tr" else "tr"
    H["canon"] = f"{SITE}/{DIR[lg]}/"
    alt_url = f"{SITE}/{DIR[alt_lg]}/"
    items = [(by_slug[lg][s][lg]) for _, l in H["gruplar"] for s in l]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": H["canon"], "url": H["canon"], "name": H["title"], "description": H["desc"], "inLanguage": lg,
         "isPartOf": {"@id": f"{SITE}/#site"}, "about": {"@id": f"{SITE}/#app"}, "publisher": {"@id": f"{SITE}/#eclip"},
         "mainEntity": {"@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": url(lg, x["slug"]), "name": x["h1"]} for i, x in enumerate(items)]}},
        APP, ORG]}
    body = f'<h1>{e(H["h1"])}</h1>\n<p class="kisa">{e(H["lead"])}</p>\n'
    for g, l in H["gruplar"]:
        body += f"<h2>{e(g)}</h2>\n<ul class=\"grup\">" + "".join(
            f'<li><a href="/{DIR[lg]}/{s}.html">{e(by_slug[lg][s][lg]["h1"])}</a><small>{e(by_slug[lg][s][lg]["desc"])}</small></li>' for s in l) + "</ul>\n"
    body += f'<h2>{e(H["more"])}</h2>\n<ul><li><a href="/{H["rehber"][0]}">{e(H["rehber"][1])}</a></li><li><a href="/{H["nedir"][0]}">{e(H["nedir"][1])}</a></li></ul>\n'
    body += f'<p style="margin-top:32px"><a class="btn main" href="{app_link(lg, "")}">{e(H["cta"])}</a></p>\n'
    write(f"{DIR[lg]}/index.html", page(lg, H, alt_lg, alt_url, ld, body))
    adresler.insert(0, H["canon"])

print("\n".join(adresler))
print(len(adresler), "sayfa yazildi")
