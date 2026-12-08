import subprocess, re, os, sys, time

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
out = []
p = subprocess.Popen(['node', '--import', './ego-shim.mjs', '_rt_test.mjs'],
                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                     text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)
t0 = time.time()
done = False
try:
    for line in p.stdout:
        out.append(line)
        if time.time() - t0 > 300:
            break
        if line.strip() == ']':
            done = True
            break
finally:
    p.kill()
raw = ''.join(out)
open('_rt_test_fresh.log', 'w', encoding='utf-8').write(raw)
# format: array of {n,p,x}
import json
try:
    start = raw.index('[')
    data = json.loads(raw[start:])
    tot = len(data)
    pas = sum(1 for d in data if d.get('p'))
    fails = [d['n'] for d in data if not d.get('p')]
    print('rt_test: %d/%d FAIL=%s (%.0fs%s)' % (pas, tot, fails, time.time()-t0, '' if done else ', KILLED AFTER RESULT'))
    for d in data:
        if not d.get('p'):
            print('  RED:', json.dumps(d, ensure_ascii=False)[:500])
except Exception as e:
    print('PARSE FAIL %s bytes=%d tail=%r' % (e, len(raw), raw[-400:]))
