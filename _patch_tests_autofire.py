#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# 只係測試隔離：B 自動攻擊上線後，round-07 #2 / round-09 #5 兩項「手動節奏」斷言要暫時閂自動
def patch(path, edits):
    d = open(path, 'rb').read()
    nl = '\r\n' if d.count(b'\r\n') else '\n'
    for old, new, n in edits:
        o = old.replace('\n', nl).encode('utf-8')
        w = new.replace('\n', nl).encode('utf-8')
        c = d.count(o)
        if c != n:
            raise SystemExit('FAIL %s: %r found %d want %d' % (path, old.split('\n')[0][:50], c, n))
        d = d.replace(o, w)
    if nl == '\r\n':
        assert d.count(b'\n') == d.count(b'\r\n'), 'bare LF in ' + path
    assert not d.startswith(b'\xef\xbb\xbf')
    open(path, 'wb').write(d)
    print('patched', path, 'bytes', len(d), 'nl', repr(nl))

patch('ego/round-07.mjs', [(
    'await reload();\nawait page.waitForTimeout(150);\nawait ev("() => __t.fireBuster()");',
    'await reload();\nawait page.waitForTimeout(150);\nawait ev("() => __t.setAuto(false)"); // B 自動攻擊：本項驗手動充能節奏，先閂自動\nawait ev("() => __t.fireBuster()");',
    1), (
    '  JSON.stringify({ tipA, tipB }));',
    '  JSON.stringify({ tipA, tipB }));\nawait ev("() => __t.setAuto(true)"); // B 自動攻擊：還原',
    1)])

patch('ego/round-09.mjs', [(
    'await key("r", "KeyR", 82);\nawait sleep(250);\nawait ev("() => __t.fireBuster()");\nawait sleep(120);',
    'await key("r", "KeyR", 82);\nawait sleep(250);\nawait ev("() => __t.setAuto(false)"); // B 自動攻擊：本項驗手動 10/40 兩級傷害，先閂自動\nawait ev("() => __t.fireBuster()");\nawait sleep(120);',
    1), (
    'const bombDmg = pre5 - post5;',
    'const bombDmg = pre5 - post5;\nawait ev("() => __t.setAuto(true)"); // B 自動攻擊：還原',
    1)])
