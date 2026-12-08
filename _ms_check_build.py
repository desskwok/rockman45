import io, os, re, json, subprocess, hashlib

ROOT = r"C:\Users\kwoky\Temp\rockman45"
SRC = os.path.join(ROOT, "prototype", "src")
GAME = os.path.join(SRC, "game.js")

print("=== A. 兩個 index.html 各自嘅 game.js 有冇 moveStyle ===")
for rel in ("prototype/index.html", "prototype/build/index.html"):
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p):
        print("  MISSING", rel); continue
    b = open(p, "rb").read()
    print("  %-34s size=%d moveStyle=%d tourneyOnly=%d sha16=%s"
          % (rel, len(b), b.count(b"moveStyle"), b.count(b"tourneyOnly"),
             hashlib.sha256(b).hexdigest()[:16]))

print()
print("=== B. curl 8000 實際返回 ===")
r = subprocess.run(["curl", "-s", "--max-time", "8", "http://localhost:8000/"],
                   capture_output=True, text=True, encoding="utf-8", errors="ignore")
body = r.stdout
print("  size=%d moveStyle=%d tourneyOnly=%d" % (len(body), body.count("moveStyle"), body.count("tourneyOnly")))
print("  sha16=%s" % hashlib.sha256(body.encode("utf-8", "ignore")).hexdigest()[:16])
print("  match build? ", hashlib.sha256(body.encode("utf-8","ignore")).hexdigest()[:16] ==
      hashlib.sha256(open(os.path.join(ROOT,"prototype","build","index.html"),"rb").read()).hexdigest()[:16])

print()
print("=== C. manifest.json ===")
mf = os.path.join(SRC, "manifest.json")
if os.path.exists(mf):
    t = io.open(mf, encoding="utf-8", errors="ignore").read()
    print("  size =", len(t))
    print(t[:2500])
else:
    print("  MISSING")

print()
print("=== D. src/game.js 大小 vs manifest 記錄嘅切點 ===")
gb = open(GAME, "rb").read()
print("  game.js bytes =", len(gb), " lines =", gb.count(b"\n"))
try:
    m = json.load(io.open(mf, encoding="utf-8"))
    def walk(o, path=""):
        if isinstance(o, dict):
            for k, v in o.items(): walk(v, path + "/" + str(k))
        elif isinstance(o, list):
            for i, v in enumerate(o): walk(v, path + "/%d" % i)
        else:
            if isinstance(o, int) and o > 1000:
                print("   int %-40s = %d" % (path, o))
    walk(m)
except Exception as e:
    print("  parse err", e)
