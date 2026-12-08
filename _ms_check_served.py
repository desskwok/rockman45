import io, os, re, subprocess, json, hashlib

ROOT = r"C:\Users\kwoky\Temp\rockman45"
SRC = os.path.join(ROOT, "prototype", "src", "game.js")
BAK = SRC + ".bak-movestyle-20261209"

print("=== A. 本地 server 8000 提供邊個檔 ===")
idx = subprocess.run(["curl", "-s", "--max-time", "5", "http://localhost:8000/"],
                     capture_output=True, text=True, encoding="utf-8", errors="ignore")
html = idx.stdout
print("index.html size =", len(html))
for m in re.findall(r'<script[^>]+src=["\']([^"\']+)["\']', html):
    print("  script src =", m)
# 抓佢引用嘅 game.js 內容
for m in re.findall(r'<script[^>]+src=["\']([^"\']+)["\']', html):
    if "game" not in m:
        continue
    url = m if m.startswith("http") else "http://localhost:8000/" + m.lstrip("/")
    r = subprocess.run(["curl", "-s", "--max-time", "8", url],
                       capture_output=True, text=True, encoding="utf-8", errors="ignore")
    body = r.stdout
    print("  fetched %s -> %d bytes, moveStyle count = %d, tourneyOnly count = %d"
          % (url, len(body), body.count("moveStyle"), body.count("tourneyOnly")))

print()
print("=== B. src/game.js vs 備份 ===")
for p in (SRC, BAK):
    if not os.path.exists(p):
        print("  MISSING:", p); continue
    b = open(p, "rb").read()
    print("  %s  size=%d  moveStyle=%d  tourneyOnly=%d  sha16=%s"
          % (os.path.basename(p), len(b), b.count(b"moveStyle"), b.count(b"tourneyOnly"),
             hashlib.sha256(b).hexdigest()[:16]))

print()
print("=== C. 有冇 build 出嚟嘅合併檔 ===")
for dirpath, dirnames, filenames in os.walk(ROOT):
    if ".git" in dirpath:
        continue
    for fn in filenames:
        if fn.lower().endswith((".js", ".html")) and "game" in fn.lower():
            p = os.path.join(dirpath, fn)
            try:
                b = open(p, "rb").read()
            except Exception:
                continue
            if len(b) < 5000:
                continue
            print("  %-60s size=%d moveStyle=%d"
                  % (os.path.relpath(p, ROOT), len(b), b.count(b"moveStyle")))

print()
print("=== D. build.py 輸出邊度 ===")
bp = os.path.join(ROOT, "prototype", "build.py")
if os.path.exists(bp):
    t = io.open(bp, encoding="utf-8", errors="ignore").read()
    for line in t.splitlines():
        if re.search(r'open\(|OUT|write|\.js', line) and not line.strip().startswith("#"):
            print("   ", line.strip()[:160])
else:
    print("   no build.py")

print()
print("=== E. 其實 server 根目錄係邊度 ===")
for cand in ("prototype", "prototype/src", "prototype/dist", "prototype/build", "."):
    f = os.path.join(ROOT, cand, "index.html")
    if os.path.exists(f):
        t = io.open(f, encoding="utf-8", errors="ignore").read()
        print("  FOUND index.html at %-22s script=%s"
              % (cand, re.findall(r'<script[^>]+src=["\']([^"\']+)["\']', t)))
