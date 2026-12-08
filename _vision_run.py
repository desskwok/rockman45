import base64, json, mimetypes, urllib.request, urllib.error, uuid, sys
from pathlib import Path
IMG = Path(r"C:\Users\kwoky\Temp\rockman45\battle_after.png")
auth = json.loads((Path.home() / ".local/share/opencode/auth.json").read_text(encoding="utf-8"))
key = auth["opencode-go"]["key"]
mime = mimetypes.guess_type(IMG.name)[0] or "image/png"
url = "data:%s;base64,%s" % (mime, base64.b64encode(IMG.read_bytes()).decode())
QUESTION = (
    "呢張係遊戲戰鬥畫面截圖。請用繁體中文逐項仔細描述你實際見到嘅內容，唔好客氣唔好推測，見到咩講咩：\n"
    "1) 地面/棋盤：係咪透視(perspective)格仔棋盤？格線顏色、消失點方向、有幾多行？\n"
    "2) 角色/敵人 sprite：用咩造型？大概位置？係方塊、圓形定像素人？顏色？\n"
    "3) 彈丸同拖尾：有冇子彈/彈丸喺畫面？佢有冇拖尾(trail)？拖尾形狀、顏色、長度？\n"
    "4) 傷害飄字：有冇數字或文字浮現（例如 -10、DMG）？大小、顏色、位置？\n"
    "5) 集氣環/特效：有冇光環、集氣圈、粒子？描述形狀顏色透明度。\n"
    "6) 渲染錯誤/怪異之處：有冇明顯 bug — 例如元素錯位、超出邊界、重疊、黑邊、sprite 被裁切、UI 遮擋、顏色異常、格仔背景穿崩？\n"
    "最後總結一句：整體畫面睇落係咪完成度可以接受。"
)
content = [{"type": "text", "text": QUESTION}, {"type": "image_url", "image_url": {"url": url}}]
payload = json.dumps({"model": "mimo-v2.6-flash", "messages": [{"role": "user", "content": content}], "max_tokens": 1500}).encode()
headers = {"Content-Type": "application/json", "Authorization": "Bearer " + key,
           "x-opencode-session": str(uuid.uuid4()), "User-Agent": "HermesAgent/0.22.0"}
req = urllib.request.Request("https://opencode.ai/zen/go/v1/chat/completions", data=payload, headers=headers)
try:
    resp = json.load(urllib.request.urlopen(req, timeout=180))
except urllib.error.HTTPError as e:
    print("HTTPError", e.code, e.read().decode("utf-8", "replace")[:2000]); sys.exit(1)
print("=== FULL RESPONSE ===")
print(json.dumps(resp, ensure_ascii=False, indent=1)[:8000])
