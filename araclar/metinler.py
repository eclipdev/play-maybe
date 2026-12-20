"""Sitedeki Türkçe arayüz metinlerini çıkarır: python araclar/metinler.py [cikti.json]

JS dizgilerini ve index.html metinlerini HTML etiketlerinden ve ${...} ifadelerinden böler.
Her parça ekranda ayrı bir metin düğümü olur; dil.js de çeviriyi bu parçalar üzerinden yapar.
${...} içeren parçalar kalıp olarak yazılır: "{} seni takip etmeye başladı".
Çıktı: {"metin": ["dosya", ...]} biçiminde, sözlük yazarken eksikleri bulmak için.
"""
import json, re, sys, pathlib

KOK = pathlib.Path(__file__).resolve().parent.parent
TR = re.compile(r"[çğıöşüÇĞİÖŞÜâ]|\b(ve|bir|bu|ile|için|yok|var|sahne|kurgu|ekip|oyun|yaz|aç|kapat|sil|gönder|kaydet|vazgeç|tamam|giriş|çıkış)\b", re.I)
ATTR = re.compile(r'\b(placeholder|aria-label|title|alt|data-tip|data-ph)\s*=\s*"([^"]*)"')


def js_dizgiler(kod):
    """Yorumları atlayarak "..", '..' ve `..` dizgilerini döndürür (iç içe ${} sayılır)."""
    i, n = 0, len(kod)
    while i < n:
        c = kod[i]
        if c == "/" and kod[i : i + 2] == "//":
            i = kod.find("\n", i)
            i = n if i < 0 else i
            continue
        if c == "/" and kod[i : i + 2] == "/*":
            j = kod.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == "/":
            # Düzenli ifade mi bölme mi: önceki anlamlı karaktere bak.
            k = i - 1
            while k >= 0 and kod[k] in " \t\n":
                k -= 1
            onceki = kod[k] if k >= 0 else "("
            kelime = re.search(r"(\w+)$", kod[: k + 1])
            if onceki in "(,=:[!&|?{};+-*%<>~^" or (kelime and kelime.group(1) in ("return", "typeof", "case")):
                j, sinif = i + 1, False
                while j < n and kod[j] != "\n":
                    if kod[j] == "\\":
                        j += 2; continue
                    if kod[j] == "[": sinif = True
                    elif kod[j] == "]": sinif = False
                    elif kod[j] == "/" and not sinif: break
                    j += 1
                i = j + 1
                continue
        if c in "\"'":
            j = i + 1
            while j < n and kod[j] != c:
                j += 2 if kod[j] == "\\" else 1
            yield kod[i + 1 : j]
            i = j + 1
            continue
        if c == "`":
            j, derin, buf = i + 1, 0, []
            while j < n:
                d = kod[j]
                if d == "\\":
                    buf.append(kod[j : j + 2]); j += 2; continue
                if derin == 0 and d == "`":
                    break
                if kod[j : j + 2] == "${":
                    derin += 1; buf.append("${"); j += 2; continue
                if derin and d == "}":
                    derin -= 1; buf.append("}"); j += 1; continue
                buf.append(d); j += 1
            yield "".join(buf)
            i = j + 1
            continue
        i += 1


def ifade_sil(s):
    """${...} ifadelerini (iç içe olanlar dahil) {} ile değiştirir."""
    out, i, derin = [], 0, 0
    while i < len(s):
        if s[i : i + 2] == "${":
            if derin == 0:
                out.append("\x00")
            derin += 1; i += 2; continue
        if derin:
            if s[i] == "{": derin += 1
            elif s[i] == "}": derin -= 1
            i += 1; continue
        out.append(s[i]); i += 1
    return "".join(out)


def parcalar(s, hepsi=False):
    for a in ATTR.finditer(s):
        yield a.group(2)
    s = ATTR.sub("", s)
    s = ifade_sil(s)
    for p in re.split(r"<[^>]*>", s):
        p = re.sub(r"\s+", " ", p.replace("\\n", " ")).strip()
        p = p.replace("\x00", "{}")
        kod = re.search(r"=>|\);|\bconst |\bfunction\b|\breturn\b|===|\$\w|^[#.]\w|=$|^\w+=", p)
        if hepsi and re.search(r"[A-Za-zÇĞİÖŞÜçğıöşü]{2}", p) and not kod:
            yield p
        elif p.strip("{} ") and TR.search(p) and not kod and len(p) < 2000 and (" " in p or re.search(r"[çğıöşüÇĞİÖŞÜ]", p)):
            yield p


def main():
    katalog = {}
    for f in sorted(KOK.glob("*.js")):
        if f.name in ("ayar.js", "dil.js"):
            continue
        for d in js_dizgiler(f.read_text(encoding="utf8")):
            for p in parcalar(d):
                katalog.setdefault(p, []).append(f.name)
    for sayfa in ("index.html", "gizlilik.html", "dogrula.html"):
        html = (KOK / sayfa).read_text(encoding="utf8")
        html = re.sub(r"<script.*?</script>|<style.*?</style>|<title>.*?</title>", "", html, flags=re.S)
        for p in parcalar(html, True):
            katalog.setdefault(p, []).append(sayfa)
    katalog = {ifade_sil(k).replace("\x00", "{}"): sorted(set(v)) for k, v in sorted(katalog.items())}
    katalog = {k: v for k, v in katalog.items() if k.strip("{}. ,") and not k.startswith("(")}
    cikti = sys.argv[1] if len(sys.argv) > 1 else None
    if cikti:
        pathlib.Path(cikti).write_text(json.dumps(katalog, ensure_ascii=False, indent=1), encoding="utf8")
    print(len(katalog), "metin")


main()
