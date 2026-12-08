import os, io, subprocess, re, hashlib, sys

ROOT = r"C:\Users\kwoky\Temp\rockman45"
PRO = os.path.join(ROOT, "prototype")
SRC = os.path.join(PRO, "src")
GAME = os.path.join(SRC, "game.js")
EGO = os.path.join(ROOT, "ego")

def sh(cmd, cwd=PRO, t=600):
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True,
                       encoding="utf-8", errors="ignore", timeout=t)
    return r.returncode, (r.stdout or "") + (r.stderr or "")

def show(tag, rc, out, n=14):
    print("\n--- %s (rc=%d) ---" % (tag, rc), flush=True)
    lines = [l for l in out.strip().splitlines() if l.strip()]
    for l in lines[-n:]:
        print("  " + l[:230], flush=True)

print("=== [1] node --check ===", flush=True)
rc, out = sh('node --check "%s"' % GAME, cwd=SRC)
show("node --check", rc, out, 6)

print("\n=== [2] 改動驗證（followFn 接線 + kickShake 剩餘 call site） ===", flush=True)
raw = io.open(GAME, "rb").read().decode("utf-8", "ignore")
checks = [
    ("fxStep followFn 每幀追蹤", 'if (q.followFn) { var _f = q.followFn(); if (_f) { q.tx = _f.x; q.ty = _f.y; } }'),
    ("fxChargeEmit 有 followFn", 'followFn: function () { if (!player) return null; var _q = cellXY(player.c, player.r); return { x: _q.x, y: _q.y + playerFxDY() }; }'),
    ("打中敵人唔再震（1166）", 'else { sfx("hit"); }'),
    ("屏障被擊唔再震（1180）", 'sfx("shield");'),
    ("玩家被擊唔再震（1187）", 'sfx("phit");'),
]
for name, s in checks:
    print("  %-30s count=%d %s" % (name, raw.count(s), "OK" if raw.count(s) == 1 else "<-- CHECK"), flush=True)

print("\n  kickShake 剩餘 call site：")
for m in re.finditer(r".*kickShake\([^)]*\).*", raw):
    ln = raw[:m.start()].count("\n") + 1
    print("    L%-5d %s" % (ln, m.group(0).strip()[:150]), flush=True)

print("\n  chargeStart 設值位（行為 probe 要用）：")
for m in re.finditer(r".*chargeStart\s*=\s*[^;]+;", raw):
    ln = raw[:m.start()].count("\n") + 1
    print("    L%-5d %s" % (ln, m.group(0).strip()[:160]), flush=True)

print("\n=== [3] rebuild + build ===", flush=True)
rc, out = sh("python _rebuild.py", cwd=PRO)
show("_rebuild", rc, out, 8)
rc, out = sh("python build.py", cwd=PRO)
show("build", rc, out, 10)

print("\n=== [4] 三份產物 + server ===", flush=True)
def stat(p, label):
    if not os.path.exists(p):
        print("  %-26s MISSING" % label, flush=True); return
    b = open(p, "rb").read()
    print("  %-26s %8d bytes  moveStyle=%d followFn=%d  sha16=%s" % (
        label, len(b), b.count(b"moveStyle"), b.count(b"followFn"),
        hashlib.sha256(b).hexdigest()[:16]), flush=True)
stat(GAME, "src/game.js")
stat(os.path.join(PRO, "index.html"), "prototype/index.html")
stat(os.path.join(PRO, "build", "index.html"), "build/index.html")

import urllib.request
try:
    with urllib.request.urlopen("http://localhost:8000/", timeout=8) as r:
        b = r.read()
    print("  %-26s %8d bytes  moveStyle=%d followFn=%d  sha16=%s" % (
        "curl localhost:8000", len(b), b.count(b"moveStyle"), b.count(b"followFn"),
        hashlib.sha256(b).hexdigest()[:16]), flush=True)
except Exception as e:
    print("  curl FAIL", e, flush=True)

print("\n=== [5] run4（72 目標） ===", flush=True)
rc, out = sh("python run4.py", cwd=EGO, t=900)
lines = [l for l in out.strip().splitlines() if l.strip()]
for l in lines[-24:]:
    print("  " + l[:220], flush=True)
print("  RUN4_RC=%d" % rc, flush=True)

print("\n=== [6] chk_visual_v1 ===", flush=True)
p = subprocess.Popen(["node", "--import", "./ego-shim.mjs", "chk_visual_v1.mjs"], cwd=EGO,
                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                     encoding="utf-8", errors="ignore")
buf = []
import time
t0 = time.time()
for line in p.stdout:
    buf.append(line)
    if line.strip() == "}":
        break
    if time.time() - t0 > 240:
        break
try:
    p.kill()
except Exception:
    pass
o = "".join(buf)
mm = re.findall(r"\[chk_visual_v1\][^\n]*", o)
print("  " + (mm[-1] if mm else "NO SUMMARY"), flush=True)
red = re.findall(r'FAIL\s+(\S+)', o)
print("  red: %s" % red, flush=True)

print("\nFXFIX_DONE", flush=True)
