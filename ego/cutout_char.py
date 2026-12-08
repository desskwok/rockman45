
from PIL import Image, ImageFilter
from collections import deque
import numpy as np

SRC = r"C:\Users\kwoky\AppData\Local\hermes\cache\images\img_228c58528132.jpg"
OUT = r"C:\Users\kwoky\Temp\rockman45\prototype\assets\navi_char_new.png"

im = Image.open(SRC).convert("RGB")
a = np.asarray(im).astype(np.int16)
H, W, _ = a.shape

# 背景條件：暗 + 中性灰（無藍色偏）—— 裝甲深藍黑 B 明顯高過 R/G，唔會中
lum = a.max(axis=2)                     # 最亮通道
blueish = a[:, :, 2] - np.maximum(a[:, :, 0], a[:, :, 1])
bg = (lum < 30) & (blueish < 10)

# 由四邊 flood fill（只連通「背景樣」像素）
visited = np.zeros((H, W), dtype=bool)
dq = deque()
for x in range(W):
    for y in (0, H - 1):
        if bg[y, x] and not visited[y, x]:
            visited[y, x] = True; dq.append((y, x))
for y in range(H):
    for x in (0, W - 1):
        if bg[y, x] and not visited[y, x]:
            visited[y, x] = True; dq.append((y, x))
while dq:
    y, x = dq.popleft()
    for ny, nx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
        if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx] and bg[ny, nx]:
            visited[ny, nx] = True; dq.append((ny, nx))

alpha = np.where(visited, 0, 255).astype(np.uint8)
alpha_im = Image.fromarray(alpha, "L").filter(ImageFilter.GaussianBlur(0.8))  # 1px 羽化防鋸齒
out = im.convert("RGBA"); out.putalpha(alpha_im)

# 裁到內容 bbox
bbox = out.getbbox()
out = out.crop(bbox)
out.save(OUT)

tot = H * W
transp = int((np.asarray(out)[:, :, 3] == 0).sum())
print("src", (W, H), "-> out", out.size)
print("transparent_ratio %.1f%%" % (100.0 * (tot - transp) / max(1, out.size[0]*out.size[1]) * (tot/max(1,tot)) if False else 100.0*transp/max(1,out.size[0]*out.size[1])))
print("bbox", bbox)
