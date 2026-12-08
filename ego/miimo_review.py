# -*- coding: utf-8 -*-
"""MiMo 視覺複評：主頁 + 組牌頁截圖 → 逐項判三項是否齊（切角 / 掃描線 / 靜態 glow）"""
import base64, json, mimetypes, os, sys, urllib.request, uuid
from pathlib import Path

AUTH = Path.home() / ".local/share/opencode/auth.json"
key = json.loads(AUTH.read_text(encoding="utf-8"))["opencode-go"]["key"]

def ask(img_path, question):
    mime = mimetypes.guess_type(img_path)[0] or "image/png"
    url = "data:%s;base64,%s" % (mime, base64.b64encode(Path(img_path).read_bytes()).decode())
    payload = json.dumps({
        "model": "mimo-v2.6-flash",
        "messages": [{"role": "user", "content": [
            {"type": "text", "text": question},
            {"type": "image_url", "image_url": {"url": url}},
        ]}],
        "max_tokens": 900,
    }).encode()
    headers = {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key,
        "x-opencode-session": str(uuid.uuid4()),
        "User-Agent": "HermesAgent/0.22.0",
    }
    req = urllib.request.Request("https://opencode.ai/zen/go/v1/chat/completions",
                                 data=payload, headers=headers)
    resp = json.load(urllib.request.urlopen(req, timeout=120))
    return resp["choices"][0]["message"]["content"]

Q = ("呢張係一個賽博龜甲風格遊戲UI截圖。請逐項答（每項一行，格式「有：…」或「冇：…」，要講你見到乜）："
     "A. 卡片/按鈕係咪有 45° 硬切角（唔係圓角，係斜角切角）？邊啲組件有？"
     "B. 畫面上係咪有 CRT 掃描線（細橫線紋）同四邊暗角（vignette）？"
     "C. 青色數字/卡片邊框係咪有靜態發光（glow/光暈）？邊啲位置有？"
     "D. 有冇明顯視覺缺陷：文字爆框、元素重疊、切角切走文字、icon 破圖？")

for name in ("v6_home", "v6_deck"):
    p = r"C:/Users/kwoky/Temp/rockman45/design/%s.png" % name
    if not os.path.exists(p) or os.path.getsize(p) < 10000:
        print(name, "MISSING", os.path.exists(p), os.path.getsize(p) if os.path.exists(p) else 0)
        continue
    try:
        print("=====", name, os.path.getsize(p), "bytes =====")
        print(ask(p, Q))
    except Exception as e:
        print(name, "ERR", e)
