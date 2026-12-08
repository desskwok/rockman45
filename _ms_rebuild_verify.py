import os, io, shutil, subprocess, hashlib, json, sys

ROOT = r"C:\Users\kwoky\Temp\rockman45"
PRO = os.path.join(ROOT, "prototype")
SRC = os.path.join(PRO, "src")
GAME = os.path.join(SRC, "game.js")
IDX = os.path.join(PRO, "index.html")
MF = os.path.join(SRC, "manifest.json")
STAMP = "movestyle-20261209"

def sha16(b): return hashlib.sha256(b).hexdigest()[:16]
def run(args, cwd):
    r = subprocess.run(args, cwd=cwd, capture_output=True, text=True,
                       encoding="utf-8", errors="ignore", timeout=300)
    return r.returncode, (r.stdout or "") + (r.stderr or "")

print("=== 0. 前置快照 ===")
for p in (GAME, IDX, MF, os.path.join(PRO, "build", "index.html")):
    b = open(p, "rb").read()
    print("  %-28s size=%-7d moveStyle=%-3d sha16=%s" % (os.path.relpath(p, ROOT), len(b), b.count(b"moveStyle"), sha16(b)))

print()
print("=== 1. 備份生產檔（改前） ===")
for p in (IDX, MF):
    bak = p + ".bak-" + STAMP
    if not os.path.exists(bak):
        shutil.copy2(p, bak)
        print("  backed up:", os.path.basename(bak))
    else:
        print("  exists  :", os.path.basename(bak))

print()
print("=== 2. python _rebuild.py ===")
rc, out = run([sys.executable, "_rebuild.py"], PRO)
print("  rc=%d" % rc)
print("  " + out.strip().replace("\n", "\n  "))
if rc != 0:
    print("!! rebuild FAIL -> abort"); sys.exit(1)

print()
print("=== 3. python build.py --check ===")
rc, out = run([sys.executable, "build.py", "--check"], PRO)
print("  rc=%d" % rc)
tail = [l for l in out.strip().splitlines() if l.strip()][-12:]
for l in tail:
    print("  " + l[:200])
if rc != 0:
    print("!! build --check FAIL -> abort"); sys.exit(1)

print()
print("=== 4. 產物驗證 ===")
for p in (GAME, IDX, os.path.join(PRO, "build", "index.html")):
    b = open(p, "rb").read()
    print("  %-32s size=%-7d moveStyle=%-3d tourneyOnly=%-3d sha16=%s"
          % (os.path.relpath(p, ROOT), len(b), b.count(b"moveStyle"), b.count(b"tourneyOnly"), sha16(b)))

print()
print("=== 5. curl 8000（server 真正服務嗰份） ===")
rc, out = run(["curl", "-s", "--max-time", "8", "http://localhost:8000/"], ROOT)
b = out.encode("utf-8", "ignore")
print("  size=%d moveStyle=%d sha16=%s" % (len(b), b.count(b"moveStyle"), sha16(b)))
rc2, out2 = run(["curl", "-s", "--max-time", "8", "http://localhost:8000/src/game.js"], ROOT)
b2 = out2.encode("utf-8", "ignore")
print("  /src/game.js size=%d moveStyle=%d" % (len(b2), b2.count(b"moveStyle")))

print()
print("=== 6. manifest game.js part 對齊 ===")
m = json.load(io.open(MF, encoding="utf-8"))
for p in m["parts"]:
    if p["path"].endswith("game.js"):
        gb = open(os.path.join(PRO, p["path"]), "rb").read()
        print("  manifest bytes=%d lines=%d span=%d" % (p["bytes"], p["lines"], p["end_byte"] - p["start_byte"]))
        print("  actual   bytes=%d lines=%d" % (len(gb), gb.count(b"\n")))
        print("  ALIGNED =", p["bytes"] == len(gb) and p["lines"] == gb.count(b"\n"))
print("  orig_bytes=%d" % m["orig_bytes"])

print()
print("=== 7. node --check ===")
rc, out = run(["node", "--check", GAME], PRO)
print("  rc=%d %s" % (rc, "OK" if rc == 0 else out[:300]))
print()
print("REBUILD_VERIFY_DONE rc=%d" % rc)
