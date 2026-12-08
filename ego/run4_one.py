import subprocess, re, os, sys, time

# 同 run4.py 完全一樣嘅 driver 邏輯，只係可以指定 round（預設 07）
os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
rounds = sys.argv[1:] or ['07']
for n in rounds:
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
    fails = re.findall(r'"(\d+_[^"]+)":\s*\{\s*\n?\s*"ok":\s*false', raw)
    if m:
        pas, tot = int(m.group(1)), int(m.group(2))
        print('round-%s: %d/%d FAIL=%s (%.0fs%s)' % (n, pas, tot, fails, time.time() - t0, '' if done else ', KILLED EARLY'))
        if pas != tot:
            for ln in raw.splitlines():
                if '"ok": false' in ln:
                    print('   ', ln.strip()[:200])
            print('--- RAW TAIL ---')
            print(raw[-3000:])
    else:
        print('round-%s: PARSE FAIL bytes=%d tail=%r' % (n, len(raw), raw[-300:]))
