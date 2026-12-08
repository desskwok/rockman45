import subprocess, re, os, sys, time, threading

os.chdir(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ)
LIMIT = float(sys.argv[1]) if len(sys.argv) > 1 else 300
out = []
p = subprocess.Popen(['node', '--import', './ego-shim.mjs', '_rt_test.mjs'],
                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                     text=True, encoding='utf-8', errors='ignore', bufsize=1, env=env)

def killer():
    time.sleep(LIMIT)
    try:
        p.kill()
    except Exception:
        pass

threading.Thread(target=killer, daemon=True).start()
t0 = time.time()
try:
    for line in p.stdout:
        out.append(line)
finally:
    try:
        p.kill()
    except Exception:
        pass
raw = ''.join(out)
open('_rt_test_fresh.log', 'w', encoding='utf-8').write(raw)
import json
try:
    data = json.loads(raw[raw.index('['):])
    tot = len(data)
    pas = sum(1 for d in data if d.get('p'))
    fails = [d['n'] for d in data if not d.get('p')]
    print('rt_test: %d/%d FAIL=%s (%.1fs)' % (pas, tot, fails, time.time()-t0))
    for d in data:
        if not d.get('p'):
            print('  RED:', json.dumps(d, ensure_ascii=False)[:600])
except Exception as e:
    print('PARSE FAIL %s bytes=%d tail=%r' % (e, len(raw), raw[-500:]))
