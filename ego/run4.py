import subprocess, re, os, sys, time

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
for n in ['06', '07', '08', '09', '10', '11']:
    out = []
    p = subprocess.Popen(['node', '--import', './ego-shim.mjs', 'round-%s.mjs' % n],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)
    t0 = time.time()
    done = False
    try:
        for line in p.stdout:
            out.append(line)
            if time.time() - t0 > 240:
                break
            if line.rstrip('\r\n') == '}':
                done = True
                break
    finally:
        p.kill()
    raw = ''.join(out)
    m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
    # 頂層慣例 {"pass":N,"total":M,"R":{...}}；亦容許舊 results 結構
    if not m:
        m = re.search(r'"R"\s*:\s*\{', raw) and None
    fails = re.findall(r'"(\d+_[^"]+)":\s*\{\s*\n?\s*"ok":\s*false', raw)
    if m:
        pas, tot = int(m.group(1)), int(m.group(2))
        print('round-%s: %d/%d FAIL=%s (%.0fs%s)' % (n, pas, tot, fails, time.time() - t0, '' if done else ', KILLED EARLY'))
        if pas != tot:
            for ln in raw.splitlines():
                if '"ok": false' in ln:
                    print('   ', ln.strip()[:200])
    else:
        print('round-%s: PARSE FAIL %s bytes=%d tail=%r' % (n, 'no pass/total', len(raw), raw[-200:]))
