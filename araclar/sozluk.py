"""araclar/ceviri/<dil>.tsv + metin kataloğu -> diller/<dil>.js
Kullanım: python araclar/sozluk.py katalog.json en [de es]
TSV satırı: Türkçe metnin başı (ya da tamamı) TAB çeviri; tekil/çoğul "a || b"."""
import json, sys, pathlib
KOK = pathlib.Path(__file__).resolve().parent.parent
katalog = json.load(open(sys.argv[1], encoding="utf8"))
for dil in sys.argv[2:]:
    satirlar = []
    for l in (KOK / "araclar/ceviri/en.tsv").read_text(encoding="utf8").splitlines():
        if not l.strip() or l.startswith("#"):
            continue
        tr, _, ce = l.partition("\t")
        satirlar.append((tr, ce))
    # en.tsv Türkçe anahtarları taşır; öbür diller <dil>.txt içinde aynı sırayla "N<TAB>çeviri" yazılır.
    if dil != "en":
        txt = [l.split("\t", 1) for l in (KOK / "araclar/ceviri" / f"{dil}.txt").read_text(encoding="utf8").splitlines() if l.strip()]
        assert len(txt) == len(satirlar) and all(int(n) == i for i, (n, _) in enumerate(txt)), dil + ".txt sırası en.tsv ile uyuşmuyor"
        satirlar = [(tr, ce) for (tr, _), (_, ce) in zip(satirlar, txt)]
    soz, eksik, kullanildi = {}, [], set()
    for k in katalog:
        tam = [x for x in satirlar if x[0] == k]
        # Baş eşleşmesi yalnızca uzun metinler için: kısa satır ("{} sahne") başka anahtarı yutmasın.
        bas = tam or sorted([x for x in satirlar if k.startswith(x[0]) and (x[0][-1] in ".?!:" or (len(x[0]) >= 12 and len(k) > 40))], key=lambda x: -len(x[0]))
        if not bas:
            eksik.append(k)
            continue
        tr, ce = bas[0]
        kullanildi.add(tr)
        soz[k] = ce.split(" || ") if " || " in ce else ce
    # Katalogda olmayan ama TSV'de tam metin olarak verilenler (çalışırken bulunan artıklar)
    for tr, ce in satirlar:
        if tr not in soz:
            soz[tr] = ce.split(" || ") if " || " in ce else ce
    yol = KOK / "diller" / f"{dil}.js"
    yol.parent.mkdir(exist_ok=True)
    yol.write_text("/* araclar/sozluk.py üretir, elle değiştirme: araclar/ceviri/" + dil + ".tsv */\nwindow.SOZLUK = "
                   + json.dumps(soz, ensure_ascii=False, indent=0) + ";\n", encoding="utf8", newline="\n")
    print(dil, len(soz), "çeviri,", len(eksik), "eksik")
    for e in eksik:
        print("  EKSIK:", katalog[e][0], "|", e[:110])
