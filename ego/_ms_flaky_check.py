import os, re, subprocess, time, io, collections

EGO = r"C:\Users\kwoky\Temp\rockman45\ego"
os.chdir(EGO)

def run(cmd, t=900):
    p = subprocess.Popen(cmd, cwd=EGO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, encoding="utf-8", errors="ignore")
    buf = []
    t0 = time.time()
    for line in p.stdout:
        buf.append(line)
        if time.time() - t0 > t:
            break
    try:
        p.kill()
    except Exception:
        pass
    return "".join(buf)

def run4_once(tag):
    o = run(["python", "run4.py"], t=900)
    rounds = re.findall(r"(round-\d\d): (\d+)/(\d+) FAIL=\[([^\]]*)\]", o)
    parse = re.findall(r"(round-\d\d): PARSE FAIL", o)
    rc = re.search(r"RUN4_RC=(\d+)", o)
    total = sum(int(r[2]) for r in rounds)
    ok = sum(int(r[1]) for r in rounds)
    print("  [%s] rounds_ok=%d/%d  rc=%s" % (tag, ok, total, rc.group(1) if rc else "?"), flush=True)
    for r in rounds:
        if r[3]:
            print("      %s %s/%s FAIL=[%s]" % (r[0], r[1], r[2], r[3]), flush=True)
    for p in parse:
        print("      %s PARSE FAIL" % p, flush=True)
    return ok, total, [r[3] for r in rounds if r[3]], parse

def visual_once(tag):
    o = run(["node", "--import", "./ego-shim.mjs", "chk_visual_v1.mjs"], t=300)
    m = re.findall(r"\[chk_visual_v1\][^\n]*", o)
    red = re.findall(r"FAIL\s+(\S+)", o)
    print("  [%s] %s  red=%s" % (tag, m[-1] if m else "NO SUMMARY", red), flush=True)
    return red

print("=== run4 x3（睇 fail 係咪隨機輪流） ===", flush=True)
for i in range(3):
    run4_once("run%d" % (i + 1))

print("\n=== chk_visual x3（睇紅係咪輪流） ===", flush=True)
for i in range(3):
    visual_once("v%d" % (i + 1))

print("\nFLAKY_CHECK_DONE", flush=True)
