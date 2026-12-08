import subprocess, re, os, time

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
allpass = True
for run in range(1, 11):
    out = []
    p = subprocess.Popen(['node', '--import', './ego-shim.mjs', 'round-07.mjs'],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)
    t0 = time.time()
    done = False
    try:
        for line in p.stdout:
            out.append(line)
            if time.time() - t0 > 180:
                break
            if line.rstrip('\r\n') == '}':
                done = True
                break
    finally:
        p.kill()
    raw = ''.join(out)
    m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
    fails = re.findall(r'"(\d+_[^"]+)":\s*\{\s*\n?\s*"ok":\s*false', raw)
    if m:
        pas, tot = int(m.group(1)), int(m.group(2))
        ok = (pas == tot)
        allpass = allpass and ok
        print('run%02d: %d/%d FAIL=%s (%.0fs%s)' % (run, pas, tot, fails, time.time() - t0, '' if done else ', KILLED'))
        if not ok:
            for ln in raw.splitlines():
                if '"ok": false' in ln:
                    print('   ', ln.strip()[:200])
    else:
        allpass = False
        print('run%02d: PARSE FAIL bytes=%d tail=%r' % (run, len(raw), raw[-300:]))
print('ALL_GREEN' if allpass else 'HAS_RED')
