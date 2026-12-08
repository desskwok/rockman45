import base64, json, mimetypes, urllib.request, uuid, sys
from pathlib import Path

IMG = Path(sys.argv[1]); PROMPT = sys.argv[2]
auth = json.loads(Path(r"C:\Users\kwoky\.local\share\opencode\auth.json").read_text(encoding="utf-8"))
key = auth["opencode-go"]["key"]
mime = mimetypes.guess_type(IMG.name)[0] or "image/jpeg"
url = "data:%s;base64,%s" % (mime, base64.b64encode(IMG.read_bytes()).decode())
payload = json.dumps({"model": "mimo-v2.6-flash",
                      "messages": [{"role": "user", "content": [
                          {"type": "text", "text": PROMPT},
                          {"type": "image_url", "image_url": {"url": url}}]}],
                      "max_tokens": 1200}).encode()
headers = {"Content-Type": "application/json", "Authorization": "Bearer " + key,
           "x-opencode-session": str(uuid.uuid4()), "User-Agent": "HermesAgent/0.22.0"}
req = urllib.request.Request("https://opencode.ai/zen/go/v1/chat/completions", data=payload, headers=headers)
print(json.load(urllib.request.urlopen(req, timeout=180))["choices"][0]["message"]["content"])
