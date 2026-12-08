import os, re, subprocess, json, sys, io, time

EGO = r"C:\Users\kwoky\Temp\rockman45\ego"
SRC = r"C:\Users\kwoky\Temp\rockman45\prototype\src\game.js"
os.chdir(EGO)

def sh(cmd, t=900):
    r = subprocess.run(cmd, shell=True, cwd=EGO, capture_output=True, text=True,
                       encoding="utf-8", errors="ignore", timeout=t)
    return r.returncode, (r.stdout or "") + (r.stderr or "")

def node_round(script, t=400):
    """跑一個 round，用 run4.py 個 pattern：讀到結尾 '}' 就 break（避 shim finish 卡死）"""
    out = []
    p = subprocess.Popen(["node", "--import", "./ego-shim.mjs", script], cwd=EGO,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                         encoding="utf-8", errors="ignore")
    t0 = time.time()
    for line in p.stdout:
        out.append(line)
        if line.strip() == "}":
            break
        if time.time() - t0 > t:
            break
    try:
        p.kill()
    except Exception:
        pass
    return "".join(out)

print("=== [1] node --check ===", flush=True)
rc, out = sh('node --check "%s"' % SRC)
print("  rc=%d %s" % (rc, "OK" if rc == 0 else out[:400]), flush=True)

print()
print("=== [2] run4.py（6 個 round，目標 72/72） ===", flush=True)
rc, out = sh("python run4.py", t=900)
tail = [l for l in out.strip().splitlines() if l.strip()][-40:]
for l in tail:
    print("  " + l[:220], flush=True)
m = re.search(r"(\d+)\s*/\s*(\d+)", out)
print("  RUN4_RC=%d" % rc, flush=True)

print()
print("=== [3] round-07 再跑 9 次（連 run4 入面 1 次 = 10 連綠） ===", flush=True)
greens = 0
fails = []
for i in range(9):
    o = node_round("round-07.mjs", t=200)
    mm = re.search(r'"pass"\s*:\s*(\d+)\s*,\s*"total"\s*:\s*(\d+)', o)
    ff = re.search(r'"fails"\s*:\s*\[([^\]]*)\]', o)
    if mm:
        g = (int(mm.group(1)) == int(mm.group(2)))
        greens += 1 if g else 0
        fails.append("run%02d %s/%s fails=[%s]%s" % (i + 1, mm.group(1), mm.group(2),
                                                    (ff.group(1) if ff else ""), "" if g else "  <-- RED"))
    else:
        fails.append("run%02d NO_JSON" % (i + 1))
for f in fails:
    print("  " + f, flush=True)
print("  GREEN_STREAK=%d/9" % greens, flush=True)

print()
print("=== [4] chk_visual_v1 ===", flush=True)
o = node_round("chk_visual_v1.mjs", t=300)
mp = re.search(r'"pass"\s*:\s*(\d+)\s*,\s*"total"\s*:\s*(\d+)', o)
mf = re.findall(r'"([^"]+)"\s*:\s*\{[^}]*"ok"\s*:\s*false', o)
if mp:
    print("  chk_visual = %s/%s" % (mp.group(1), mp.group(2)), flush=True)
    print("  red: %s" % mf, flush=True)
else:
    print("  NO_JSON tail:", o[-600:], flush=True)

print()
print("ACCEPT_ALL_DONE", flush=True)
