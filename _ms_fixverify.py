import os, subprocess, time, hashlib, io, re

ROOT = r"C:\Users\kwoky\Temp\rockman45"
PRO = os.path.join(ROOT, "prototype")
SRC = os.path.join(PRO, "src")
EGO = os.path.join(ROOT, "ego")

def sh(cmd, cwd, t=900, pipe=False):
    p = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                       timeout=t, shell=False)
    return p.returncode, p.stdout.decode("utf-8", "replace")

def go(label, cmd, cwd, t=900, ok_re=None, fail_re=None):
    t0 = time.time()
    rc, out = sh(cmd, cwd, t)
    ok = (rc == 0)
    notes = []
    if fail_re:
        m = re.search(fail_re, out)
        if m: ok = False; notes.append("FAILHIT " + m.group(0)[:120])
    if ok_re and not re.search(ok_re, out): ok = False; notes.append("no ok marker")
    print(f"\n=== [{label}] rc={rc} {time.time()-t0:.1f}s {'OK' if ok else 'FAIL'}", flush=True)
    if notes: print("   " + " | ".join(notes), flush=True)
    tail = "\n".join(out.strip().splitlines()[-14:])
    print(tail, flush=True)
    return ok, out

report = []

# 1 node check
ok, _ = go("node --check", ["node", "--check", os.path.join("src", "game.js")], PRO)
report.append(("node_check", ok))

# 2 rebuild + build
ok, out = go("rebuild", ["python", os.path.join("prototype", "_rebuild.py")], ROOT)
report.append(("rebuild", ok))
ok, out = go("build", ["python", os.path.join("prototype", "build.py")], ROOT,
             ok_re=r"gate=OK")
report.append(("build_gate", ok))

# 3 三方 sha
def sha(p):
    return hashlib.sha256(io.open(p, "rb").read()).hexdigest()
g = sha(os.path.join(SRC, "game.js"))
h = io.open(os.path.join(PRO, "index.html"), "rb").read()
b = io.open(os.path.join(PRO, "build", "index.html"), "rb").read()
three = (h == b)
print(f"\n=== [sha] index.html==build/index.html : {three} | bytes={len(h)} | game.js sha={g[:16]}", flush=True)
print(f"    followFn={h.decode('utf8','replace').count('followFn')} moveStyle={h.decode('utf8','replace').count('moveStyle')}", flush=True)
report.append(("three_way", three))
print(f"    game.js sha={g} bytes={os.path.getsize(os.path.join(SRC,'game.js'))}", flush=True)

# 4 curl
import urllib.request
served = urllib.request.urlopen("http://localhost:8000/", timeout=10).read()
print(f"=== [curl] {len(served)} bytes | followFn={served.decode('utf8','replace').count('followFn')}", flush=True)
report.append(("curl", len(served) == len(h)))

# 5 run4
ok, out = go("run4", ["python", "run4.py"], EGO,
             ok_re=r"RC=0|72/72", fail_re=r"RC=[1-9]")
report.append(("run4", ok))

# 6 chk_visual
ok, out = go("chk_visual", ["node", "--import", "./ego-shim.mjs", "chk_visual_v1.mjs"], EGO,
             fail_re=r"red=\[.(?!pose_shoot_200ms)")
report.append(("chk_visual", ok))

# 7 probe3 三性格
ok, out = go("probe3", ["node", "--import", "./ego-shim.mjs", "_ms_probe3.mjs"], EGO, t=700,
             ok_re=r"PROBE3_DONE")
report.append(("probe3", ok))

# 8 集氣跟角色
ok, out = go("chargefollow", ["node", "--import", "./ego-shim.mjs", "_ms_chargefollow.mjs"], EGO, t=300,
             ok_re=r"CHARGEFOLLOW_DONE")
report.append(("chargefollow", ok))

# 9 重出 diff（挑刺 P2-6：diff artefact 過期）
bak = os.path.join(SRC, "game.js.bak-movestyle-20261209")
now = os.path.join(SRC, "game.js")
p = subprocess.run(["git", "diff", "--no-index", "--stat", bak, now],
                   cwd=SRC, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
print("\n=== [diff stat]\n" + p.stdout.decode("utf8", "replace"), flush=True)
p2 = subprocess.run(["git", "diff", "--no-index", bak, now],
                    cwd=SRC, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
io.open(os.path.join(SRC, "_ms_diff_full.txt"), "wb").write(p2.stdout)
print(f"    diff artefact 已重出: _ms_diff_full.txt {len(p2.stdout)} bytes", flush=True)

print("\n########## SUMMARY ##########", flush=True)
for k, v in report:
    print(f"  {'OK  ' if v else 'FAIL'} {k}", flush=True)
print("ALL_OK" if all(v for _, v in report) else "HAS_FAIL")
