"""Character cutout v2 — tunable, produces 600x1200 RGBA canvas matching old asset.

Usage:
  python cutout_char_v2.py --lum 44 --blueish 15 --erode 1 --blur 0.8 \
      --out ../prototype/assets/navi_char_new.png --preview %TEMP%/preview_char.jpg
"""
import argparse, json, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

SRC = r"C:\Users\kwoky\AppData\Local\hermes\cache\images\img_228c58528132.jpg"
BG = r"C:\Users\kwoky\Temp\rockman45\prototype\assets\navi_bg.png"

ap = argparse.ArgumentParser()
ap.add_argument("--lum", type=int, default=44)
ap.add_argument("--blueish", type=int, default=15)
ap.add_argument("--erode", type=int, default=1)
ap.add_argument("--decon", type=int, default=1)
ap.add_argument("--blur", type=float, default=0.8)
ap.add_argument("--out", default=r"C:\Users\kwoky\Temp\rockman45\prototype\assets\navi_char_new.png")
ap.add_argument("--preview", default=r"C:\Users\kwoky\AppData\Local\Temp\preview_char.jpg")
ap.add_argument("--canvas", default="600x1200")
ap.add_argument("--fillh", type=float, default=1.0, help="fraction of canvas height the char may occupy")
ap.add_argument("--topdown", type=int, default=40, help="background -> raw mask transition softness n/a; kept for clarity")
a = ap.parse_args()

im = Image.open(SRC).convert("RGB")
arr = np.asarray(im).astype(np.int16)
H, W, _ = arr.shape
lum = arr.max(axis=2)
blueish = arr[:, :, 2] - np.maximum(arr[:, :, 0], arr[:, :, 1])

bgmask = (lum < a.lum) & (blueish < a.blueish)

# flood fill from the four borders: keep only bg components touching a border
lab, n = ndimage.label(bgmask, structure=np.array([[0,1,0],[1,1,1],[0,1,0]]))
border_ids = set(np.unique(np.concatenate([lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
flood = np.isin(lab, list(border_ids)) if border_ids else np.zeros_like(bgmask)
outside = flood

cgray = np.asarray(im.convert("L")).astype(np.uint8)
alpha = np.where(outside, 0, 255).astype(np.uint8)
alpha_im = Image.fromarray(alpha, "L")
if a.erode > 0:
    alpha_im = alpha_im.filter(ImageFilter.MinFilter(a.erode * 2 + 1))  # erode k px

rgba = im.convert("RGBA")
if a.decon:
    # colour decontamination: replace edge-band RGB with colour of nearest solid interior pixel
    solid = np.asarray(alpha_im) > 250
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
        rgb = np.asarray(im).copy()
        band = ~solid
        rgb[band] = np.asarray(im)[iy[band], ix[band]]

if a.blur > 0:
    alpha_im = alpha_im.filter(ImageFilter.GaussianBlur(a.blur))

rgba = Image.fromarray(rgb, "RGB").convert("RGBA") if a.decon else im.convert("RGBA")
rgba.putalpha(alpha_im)

# bbox of visible content
amask = np.asarray(alpha_im)
ys, xs = np.where(amask > 8)
bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
crop = rgba.crop(bbox)
cw, ch = crop.size

# place on canvas, scaled to fit
cwid, chei = (int(v) for v in a.canvas.lower().split("x"))
maxh = int(chei * a.fillh)
scale = min(cwid / cw, maxh / ch)
nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
small = crop.resize((nw, nh), Image.LANCZOS)
canvas = Image.new("RGBA", (cwid, chei), (0, 0, 0, 0))
canvas.alpha_composite(small, ((cwid - nw) // 2, chei - nh))
canvas.save(a.out)

# preview: bg resized + char (height 1080, bottom aligned)
pbg = Image.open(BG).convert("RGB").resize((600, 1200), Image.LANCZOS)
pv = pbg.convert("RGBA")
ph = 1080
pwid = round(nw * ph / nh)
chr_ = small.resize((pwid, ph), Image.LANCZOS)
pv.alpha_composite(chr_, ((600 - pwid) // 2, 1200 - ph))
pv.convert("RGB").save(a.preview, quality=92)

al = np.asarray(canvas)[:, :, 3]
tot = al.size
res = {
    "params": {"lum": a.lum, "blueish": a.blueish, "erode": a.erode, "blur": a.blur},
    "src": [W, H],
    "out": list(canvas.size),
    "char_bbox_on_canvas": [int((cwid - nw) // 2), chei - nh, int((cwid - nw) // 2) + nw, chei],
    "char_scaled": [nw, nh],
    "crop_size": [cw, ch],
    "transparent_pct": round(100.0 * float((al == 0).sum()) / tot, 2),
    "feather_px_pct": round(100.0 * float(((al > 0) & (al < 255)).sum()) / tot, 3),
    "alpha_bbox": [int(x) for x in canvas.getbbox()] if canvas.getbbox() else None,
}
print(json.dumps(res, ensure_ascii=False))
