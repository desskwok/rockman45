# -*- coding: utf-8 -*-
# 通用 sync：重算 manifest 全部 offsets + 重生 prototype/index.html（供 build.py 三方 gate 用）
import hashlib, json, os

BASE = 'C:/Users/kwoky/Temp/rockman45/prototype'
SRC = os.path.join(BASE, 'src')
MP = os.path.join(SRC, 'manifest.json')

with open(MP, 'rb') as f:
    m = json.loads(f.read().decode('utf-8'))
parts = m['parts']

chunks = []
off = 0
line = 1
sizes = []
for p in parts:
    rel = p['path'].replace('/', os.sep)
    with open(os.path.join(BASE, rel), 'rb') as f:
        d = f.read()
    p['start_byte'] = off
    p['end_byte'] = off + len(d)
    p['bytes'] = len(d)
    p['start_line'] = line
    p['lines'] = d.count(b'\n')
    line += p['lines']
    off += len(d)
    chunks.append(d)
    sizes.append((p['path'], len(d)))

total = b''.join(chunks)
assert off == len(total)
assert total.count(b'\n') == total.count(b'\r\n'), 'bare LF!'
assert total.startswith(b'\xef\xbb\xbf')
assert total.endswith(b'</html>\r\n')

sha = hashlib.sha256(total).hexdigest()
m['orig_bytes'] = len(total)
m['orig_sha256'] = sha

with open(os.path.join(BASE, 'index.html'), 'wb') as f:
    f.write(total)
with open(MP, 'wb') as f:
    f.write(json.dumps(m, indent=1, ensure_ascii=False).encode('utf-8') + b'\n')

print('index.html bytes=%d lines=%d sha=%s' % (len(total), total.count(b'\n'), sha))
for path, n in sizes:
    print('  %-22s %d' % (path, n))
