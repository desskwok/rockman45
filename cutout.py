import sys
from PIL import Image, ImageFilter
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
w, h = im.size
scale = 1200 / max(w, h)
if scale < 1:
    im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
W, H = im.size

rgb = np.asarray(im).astype(np.int16)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
mx = rgb.max(axis=2).astype(np.float32)
mn = rgb.min(axis=2).astype(np.float32)
delta = mx - mn
v = mx / 255.0 * 100
s = np.where(mx > 0, delta / np.maximum(mx, 1) * 100, 0)
# hue 0..360
hue = np.zeros_like(mx)
nz = delta > 1e-6
rr = np.where(nz, (mx - r) / np.maximum(delta, 1e-6), 0)
gg = np.where(nz, (mx - g) / np.maximum(delta, 1e-6), 0)
bb = np.where(nz, (mx - b) / np.maximum(delta, 1e-6), 0)
hue = np.where(r == mx, bb - gg, np.where(g == mx, 2.0 + rr - bb, 4.0 + gg - rr))
hue = (hue * 60.0) % 360

# magenta band 270..350 deg, require strong saturation & brightness
mag = ((hue >= 270) & (hue <= 350) & (s >= 45) & (v >= 45))
# hue distance to band centre 310
dist = np.minimum(np.abs(hue - 310), 360 - np.abs(hue - 310))
mag_soft = ((dist < 45) & (s >= 35) & (v >= 40))

alpha = np.where(mag, 0, 255).astype(np.uint8)
a = Image.fromarray(alpha, "L")
# 1px feather: erode solid by 1px then small blur -> soft 1-2px edge
a = a.filter(ImageFilter.MinFilter(3))          # pull mask inward 1px (kill fringe)
a = a.filter(ImageFilter.GaussianBlur(0.8))     # feather 1px
# keep interior fully opaque
core = Image.fromarray(np.where(mag_soft, 0, 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(3))
a = Image.composite(Image.new("L", a.size, 255), a, core)

# de-fringe: unmix magenta background contribution from edge pixels
arr = np.asarray(im).astype(np.float32)
al = np.asarray(a).astype(np.float32) / 255.0
BG = np.array([253.0, 2.0, 132.0], dtype=np.float32)
aa = np.maximum(al, 0.25)[..., None]
fg = (arr - (1.0 - aa) * BG) / aa
fg = np.clip(fg, 0, 255)
soft = (al < 0.99)[..., None]
arr = np.where(soft, fg, arr)

out = Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")
out.putalpha(a)

for side in (1200, 1100, 1000, 900, 800):
    s2 = side / max(out.size)
    img = out if s2 >= 1 else out.resize((round(out.size[0] * s2), round(out.size[1] * s2)), Image.LANCZOS)
    img.save(dst, "PNG", optimize=True)
    import os
    kb = os.path.getsize(dst) / 1024
    if kb > 400:
        img.quantize(colors=256, method=Image.FASTOCTREE).save(dst, "PNG", optimize=True)
        kb = os.path.getsize(dst) / 1024
    if kb <= 400:
        break
print("saved", dst, img.size, round(kb, 1), "KB")
