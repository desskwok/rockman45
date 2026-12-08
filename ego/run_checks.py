import subprocess, re, os, sys, time
os.chdir(os.path.dirname(os.path.abspath(__file__)))
tests = ['chk-btn.mjs', 'chk-home.mjs', 'visual-check.mjs', 'zz_fixedbar.mjs', 'zz_railfit.mjs', '_bg_check.mjs', '_rt_test.mjs']
for t in tests:
    t0 = time.time()
    p = subprocess.run(['node', '--import', './ego-shim.mjs', t], capture_output=True, text=True, encoding='utf-8', errors='ignore', timeout=300)
    raw = (p.stdout or '') + (p.stderr or '')
    open('_final_' + t.replace('.mjs', '.log'), 'w', encoding='utf-8').write(raw)
    m = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw)
    if m:
        print('%-18s pass=%s total=%s exit=%d (%.0fs)' % (t, m.group(1), m.group(2), p.returncode, time.time() - t0))
    else:
        m2 = re.search(r'"pass":\s*(\d+),\s*"total":\s*(\d+)', raw.replace('\n', ''))
        print('%-18s PARSE?%s exit=%d tail=%r' % (t, m2.groups() if m2 else None, p.returncode, raw[-200:]))
    if p.returncode != 0:
        for ln in raw.splitlines():
            if '"ok": false' in ln or '"p": false' in ln or 'FAIL' in ln or '"ok":false' in ln:
                print('    ', ln.strip()[:300])
        try:
            import json
            j = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
            for k, v in j.items():
                if isinstance(v, dict) and v.get('ok') is False:
                    print('     [FAIL]', k, str(v.get('extra'))[:300])
                if isinstance(v, dict) and v.get('p') is False:
                    print('     [FAIL]', k, str(v)[:300])
            if isinstance(j.get('fails'), list):
                for f in j['fails']:
                    print('     [FAIL-item]', str(f)[:300])
            if isinstance(j.get('checks'), dict):
                for k, v in j['checks'].items():
                    if v is False:
                        print('     [false]', k)
        except Exception as e:
            print('     (json parse:', e, ')')
