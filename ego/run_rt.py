import subprocess, re, os, time
os.chdir(os.path.dirname(os.path.abspath(__file__)))
t = '_rt_test.mjs'
p = subprocess.Popen(['node', '--import', './ego-shim.mjs', t], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='ignore', bufsize=1)
out = []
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
open('_final__rt_test.log', 'w', encoding='utf-8').write(raw)
m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
print('_rt_test.mjs pass=%s total=%s done=%s (%.0fs)' % (m.group(1), m.group(2), done, time.time() - t0))
if m.group(1) != m.group(2):
    import json
    j = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
    for f in j['fails']:
        print('FAIL:', f)
