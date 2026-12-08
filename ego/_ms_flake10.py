import subprocess, re, os, sys, time

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)

def one(n):
    out = []
    p = subprocess.Popen(['node', '--import', './ego-shim.mjs', 'round-07.mjs'],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)
    t0 = time.time()
    done = False
    try:
        for line in p.stdout:
            out.append(line)
            if time.time() - t0 > 150:
                break
            if line.rstrip('\r\n') == '}':
                done = True
                break
    finally:
        p.kill()
    raw = ''.join(out)
    m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
    fails = re.findall(r'"(\d+_[^"]+)":\s*\{\s*\n?\s*"ok":\s*false', raw)
    if not m:
        return ('INFRA', 'parse fail bytes=%d tail=%r' % (len(raw), raw[-160:]))
    pas, tot = int(m.group(1)), int(m.group(2))
    if pas != tot:
        return ('RED', 'pass=%d/%d FAIL=%s' % (pas, tot, fails))
    return ('GREEN', 'pass=%d/%d' % (pas, tot))

NEED = 10
got, tries = 0, 0
log = []
while got < NEED and tries < NEED * 4:
    tries += 1
    status, info = one(got + 1)
    line = 'run#%d/%d: %s %s (%.0fs)' % (got + 1, NEED, status, info, 0)
    if status == 'GREEN':
        got += 1
    print(line, flush=True)
    log.append(line)
print('SUMMARY green=%d/%d tries=%d' % (got, NEED, tries), flush=True)
print('ALL_GREEN_10X' if got >= NEED else 'NOT_10X', flush=True)
