# -*- coding: utf-8 -*-
"""盲拆 seg PNG → mimo-v2.6-flash vision 搵 gfx 區"""
import base64, json, mimetypes, urllib.request, uuid, time, sys
from pathlib import Path

WORK = Path(r"C:\Users\kwoky\Temp\rockman45")
OUT = WORK / "vision_seg.txt"
Q = ("呢張係 GBA 遊戲 ROM 盲拆出嘅 4bpp tile 圖（512px寬，逐行排）。"
     "搵入面有冇可辨認嘅圖案：角色、地圖、背景、UI、圖標、日文字。"
     "邊度有？講大概 Y 位置（由頂數落）。如果全部係花碼雜訊就話『雜訊』。"
     "用繁體中文，一句至三句。")

# auth.json 探測（skill snippet 路徑 + Windows fallback）
cands = [Path.home() / ".local/share/opencode/auth.json",
         Path.home() / "AppData/Local/opencode/auth.json",
         Path.home() / ".config/opencode/auth.json"]
auth_path = next((p for p in cands if p.exists()), None)
if auth_path is None:
    sys.exit("auth.json not found")
key = json.loads(auth_path.read_text(encoding="utf-8"))["opencode-go"]["key"]

results = []
for i in range(8):
    img = WORK / f"seg{i}.png"
    if not img.exists():
        results.append(f"seg{i}: MISSING"); continue
    mime = mimetypes.guess_type(img.name)[0] or "image/png"
    url = "data:%s;base64,%s" % (mime, base64.b64encode(img.read_bytes()).decode())
    content = [{"type": "text", "text": Q},
               {"type": "image_url", "image_url": {"url": url}}]
    payload = json.dumps({"model": "mimo-v2.6-flash",
                          "messages": [{"role": "user", "content": content}],
                          "max_tokens": 600}).encode()
    headers = {"Content-Type": "application/json",
               "Authorization": "Bearer " + key,
               "x-opencode-session": str(uuid.uuid4()),
               "User-Agent": "HermesAgent/0.22.0"}
    t0 = time.time()
    try:
        req = urllib.request.Request("https://opencode.ai/zen/go/v1/chat/completions",
                                     data=payload, headers=headers)
        resp = json.load(urllib.request.urlopen(req, timeout=120))
        txt = resp["choices"][0]["message"]["content"].strip()
    except Exception as e:
        txt = f"ERROR: {e}"
    dt = time.time() - t0
    line = f"seg{i} ({dt:.0f}s): {txt}"
    results.append(line)
    print(line, flush=True)
    OUT.write_text("\n".join(results), encoding="utf-8")
print("DONE", flush=True)
