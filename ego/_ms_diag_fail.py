import os, re, subprocess, time, io

EGO = r"C:\Users\kwoky\Temp\rockman45\ego"
os.chdir(EGO)

def run(script, t=240):
    p = subprocess.Popen(["node", "--import", "./ego-shim.mjs", script], cwd=EGO,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                         encoding="utf-8", errors="ignore")
    buf = []
    t0 = time.time()
    for line in p.stdout:
        buf.append(line)
        if line.strip() == "}":
            break
        if time.time() - t0 > t:
            break
    try:
        p.kill()
    except Exception:
        pass
    return "".join(buf)

print("=== A. 測試檔有冇 check shake / 震動 ===", flush=True)
for fn in sorted(os.listdir(EGO)):
    if not fn.endswith(".mjs"):
        continue
    try:
        t = io.open(os.path.join(EGO, fn), encoding="utf-8", errors="ignore").read()
    except Exception:
        continue
    for kw in ("shake", "grid-wrap").__iter__():
        pass
    hits = [kw for kw in ("shakeAmt", "shake", "grid-wrap") if kw in t]
    if hits:
        print("  %-24s %s" % (fn, hits), flush=True)

print("\n=== B. round-08 詳細錯誤 ===", flush=True)
o = run("round-08.mjs", t=240)
print(o[-2200:], flush=True)

print("\n=== C. round-11 詳細錯誤 ===", flush=True)
o = run("round-11.mjs", t=240)
print(o[-1600:], flush=True)

print("\n=== D. round-07 (2_充能提示) 詳細 ===", flush=True)
o = run("round-07.mjs", t=240)
print(o[-2000:], flush=True)

print("\nPROBE_FAIL_DONE", flush=True)
