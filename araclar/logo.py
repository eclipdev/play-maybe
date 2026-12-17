"""Logo dosyalarını üretir: python -I araclar/logo.py araclar/logo-kaynak.png .  (beyaz zemin saydam olur; küçük boyutlarda yazı çıkar, dış çizgi renge döner)"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert("RGB")).astype(float)
mx, mn = a.max(2), a.min(2)
gray = (mx - mn) < 40
alpha = np.where(gray, 1 - mn / 255.0, 1.0)
alpha = np.clip((alpha - 0.04) / 0.96, 0, 1)          # beyaz zemindeki hafif kirliliği temizle
rgb = np.where(gray[..., None], 0, a)                   # gri kenarlar siyah + yarı saydam
full = np.dstack([rgb, alpha * 255]).astype(np.uint8)
# küçük boyutlar için "play maybe" yazısı: ana çizgiye bağlı olmayan küçük koyu parçalar
dark = alpha > 0.35
lab, n = ndimage.label(dark)
sizes = ndimage.sum(dark, lab, range(1, n + 1))
big = sizes.argmax() + 1
small = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s < 4000])
small = ndimage.binary_dilation(small, iterations=3) & (lab != big) & gray
notext = full.copy(); notext[small, 3] = 0
print("parca", n, "yazi pikseli", int(small.sum()))
def crop(arr, pad=0.06):
    ys, xs = np.where(arr[..., 3] > 10)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    s = max(y1 - y0, x1 - x0); p = int(s * pad); s += 2 * p
    cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    im.paste(Image.fromarray(arr), (s // 2 - cx, s // 2 - cy))
    return im
L = crop(full); S = crop(notext)
L.resize((512, 512), Image.LANCZOS).save(f"{out}/logo.png", optimize=True)
S.resize((512, 512), Image.LANCZOS).save(f"{out}/icon-512.png", optimize=True)
S.resize((192, 192), Image.LANCZOS).save(f"{out}/icon-192.png", optimize=True)
S.resize((64, 64), Image.LANCZOS).save(f"{out}/marka.png", optimize=True)
S.resize((32, 32), Image.LANCZOS).save(f"{out}/favicon.png", optimize=True)
# Apple ve paylaşım görseli: beyaz zemin
t = Image.new("RGBA", (180, 180), "white"); t.alpha_composite(crop(notext, 0.14).resize((180, 180), Image.LANCZOS)); t.convert("RGB").save(f"{out}/apple-touch-icon.png", optimize=True)
og = Image.new("RGBA", (1200, 630), "white"); og.alpha_composite(L.resize((520, 520), Image.LANCZOS), (340, 55)); og.convert("RGB").save(f"{out}/paylas.png", optimize=True)
# Küçük boyutlar: siyah dış çizgi en yakın dolgu rengini alır, oklar her iki temada da kalın ve net görünür
col = (~gray) & (alpha > 0.5) & (mx > 150)
_, (iy, ix) = ndimage.distance_transform_edt(~col, return_indices=True)
bold = notext.copy()
fill = (bold[..., 3] > 0) & ~col
bold[fill, :3] = notext[iy[fill], ix[fill], :3]
B = crop(bold)
B.resize((64, 64), Image.LANCZOS).save(f"{out}/marka.png", optimize=True)
B.resize((32, 32), Image.LANCZOS).save(f"{out}/favicon.png", optimize=True)
