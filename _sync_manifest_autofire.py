#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import hashlib, json, os
BASE = 'prototype'
SRC = os.path.join(BASE, 'src')
MP = os.path.join(SRC, 'manifest.json')
m = json.loads(open(MP, 'rb').read().decode('utf-8'))
parts = m['parts']

game = open(os.path.join(SRC, 'game.js'), 'rb').read()
g_lines = game.count(b'\n')
head = open(os.path.join(SRC, parts[0]['path'].split('/', 1)[1]), 'rb').read()
css = open(os.path.join(SRC, 'style.css'), 'rb').read()
mid = open(os.path.join(SRC, 'index.mid.html'), 'rb').read()
tail = open(os.path.join(SRC, 'index.tail.html'), 'rb').read()

chunks = [head, css, mid, game, tail]
total = b''.join(chunks)
assert len(total) == sum(len(c) for c in chunks)

# parts[3] = game.js, parts[4] = tail
p3 = parts[3]
p3['start_byte'] = parts[2]['end_byte']
p3['bytes'] = len(game)
p3['end_byte'] = p3['start_byte'] + len(game)
p3['lines'] = g_lines

p4 = parts[4]
p4['start_byte'] = p3['end_byte']
p4['bytes'] = len(tail)
p4['end_byte'] = p4['start_byte'] + len(tail)
p4['start_line'] = parts[3]['start_line'] + g_lines

# continuity check
off = 0
for p in parts:
    assert p['start_byte'] == off, (p['path'], p['start_byte'], off)
    assert p['end_byte'] - p['start_byte'] == p['bytes'], p['path']
    off = p['end_byte']
assert off == len(total), (off, len(total))

lh = head.count(b'\n'); lc = css.count(b'\n'); lm = mid.count(b'\n'); lt = tail.count(b'\n')
assert lh == parts[0]['lines'] and lc == parts[1]['lines'] and lm == parts[2]['lines'] and lt == parts[4]['lines']
assert total.count(b'\n') == sum(p['lines'] for p in parts), (total.count(b'\n'), sum(p['lines'] for p in parts))
assert total.count(b'\n') == total.count(b'\r\n'), 'bare LF!'
assert total.startswith(b'\xef\xbb\xbf')
assert total.endswith(b'</html>\r\n')
assert not game.startswith(b'\xef\xbb\xbf')

sha = hashlib.sha256(total).hexdigest()
m['orig_bytes'] = len(total)
m['orig_sha256'] = sha

open(os.path.join(BASE, 'index.html'), 'wb').write(total)
open(MP, 'wb').write(json.dumps(m, indent=1, ensure_ascii=False).encode('utf-8') + b'\n')
print('index.html bytes=%d lines=%d sha=%s' % (len(total), total.count(b'\n'), sha))
print('game bytes=%d lines=%d' % (len(game), g_lines))
print('p3', p3)
print('p4', p4)
