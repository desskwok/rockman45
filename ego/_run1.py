import subprocess, re, os, sys, time

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
n = sys.argv[1]
limit = float(sys.argv[2]) if len(sys.argv) > 2 else 300.0
out = []
p = subprocess.Popen(['node', '--import', './ego-shim.mjs', 'round-%s.mjs' % n],
                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                     text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)
t0 = time.time()
done = False
try:
    for line in p.stdout:
        out.append(line)
        if time.time() - t0 > limit:
            break
        if line.rstrip('\r\n') == '}':
            done = True
            break
finally:
    p.kill()
raw = ''.join(out)
open('_r%s.log' % n, 'w', encoding='utf-8').write(raw)
m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
fails = re.findall(r'"(\d+_[^"]+)":\s*\{\s*\n?\s*"ok":\s*false', raw)
if m:
    pas, tot = int(m.group(1)), int(m.group(2))
    print('round-%s: %d/%d FAIL=%s (%.0fs%s)' % (n, pas, tot, fails, time.time() - t0, '' if done else ', KILLED AFTER RESULT'))
    if pas != tot:
        for ln in raw.splitlines():
            if '"ok": false' in ln:
                print('   ', ln.strip()[:300])
        print('--- RAW TAIL ---')
        print(raw[-3000:])
else:
    print('round-%s: PARSE FAIL bytes=%d tail=%r' % (n, len(raw), raw[-400:]))
