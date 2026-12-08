import subprocess, re, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
target = int(sys.argv[1])   # 已完成數
need = int(sys.argv[2])     # 今次要幾多個
got, tries = [], 0
while len(got) < need and tries < need * 3:
    tries += 1
    try:
        p = subprocess.run(['node', '--import', './ego-shim.mjs', 'round-07.mjs'],
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           text=True, encoding='utf-8', errors='ignore', timeout=120)
        raw = p.stdout
    except subprocess.TimeoutExpired as e:
        raw = (e.stdout or b'').decode('utf-8', 'ignore') if isinstance(e.stdout, bytes) else (e.stdout or '')
        print('run retry (timeout)', flush=True)
        raw = ''
    m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
    if m:
        got.append((m.group(1) + '/' + m.group(2)))
        print('run#%d: %s' % (target + len(got), m.group(1) + '/' + m.group(2)), flush=True)
    else:
        print('run retry (infra): %s' % raw[:80].replace('\n', ' '), flush=True)
print('BATCH DONE:', got, flush=True)
