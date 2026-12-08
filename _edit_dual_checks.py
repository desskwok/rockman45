# -*- coding: utf-8 -*-
# 2026-12-06 斷言同步：chk-home #4、_bg_check #1（rb/wb 保 CRLF）
import sys

def rw(path, pairs):
    data = open(path, 'rb').read()
    for old, new, tag in pairs:
        if data.count(old) != 1:
            print("FAIL", path, tag, "count=", data.count(old)); sys.exit(1)
        data = data.replace(old, new)
    open(path, 'wb').write(data)
    print("OK", path)

H = r'C:/Users/kwoky/Temp/rockman45/ego/chk-home.mjs'
B = r'C:/Users/kwoky/Temp/rockman45/ego/_bg_check.mjs'
nl = "\n"

def cv(s):
    return s.replace("\n", nl).encode('utf-8')

old_h = '''// 4. hv-scene：A 態攞走硬底圖（bg-a → background-image none，等動態背景透出）＋ 上層 img navi_char.png 仍在
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var im = s.querySelector('img.hv-char'); var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, cls: s.className, h: s.offsetHeight, img: im ? im.getAttribute('src') : null }; }");
ok("4_scene", !!scene && scene.cls.indexOf("bg-a") >= 0 && scene.bg === "none" && scene.h > 150 && scene.h <= 340 && !!scene.img && scene.img.indexOf("navi_char.png") >= 0, JSON.stringify(scene));'''

new_h = '''// 4. hv-scene：A 態硬圖 navi_bg.png 仍在（後）＋ canvas#hv-bgb 顯示（前）＋ 上層 img navi_char.png 仍在
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var im = s.querySelector('img.hv-char'); var b = document.getElementById('hv-bgb'); var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, cls: s.className, h: s.offsetHeight, img: im ? im.getAttribute('src') : null, bInScene: !!b && s.contains(b), bDisp: b ? getComputedStyle(b).display : 'no-el' }; }");
ok("4_scene", !!scene && scene.bg.indexOf("navi_bg.png") >= 0 && scene.bInScene && scene.bDisp === "block" && scene.h > 150 && scene.h <= 340 && !!scene.img && scene.img.indexOf("navi_char.png") >= 0, JSON.stringify(scene));'''

old_b = '''const s0 = await ev("() => { var c=document.getElementById('hv-bgc'); var cs=getComputedStyle(c.parentNode); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), w:c.width, h:c.height, disp:getComputedStyle(c).display, fxz:cs.zIndex, pe:getComputedStyle(c.parentNode).pointerEvents, sceneBg: getComputedStyle(sc).backgroundImage.slice(0,60), sceneCls: sc.className }; }");
ok("1_default_A_canvas", s0.cfg.mode === "A" && s0.cfg.p && s0.cfg.r && s0.w > 100 && s0.h > 100 && s0.disp === "block" && s0.fxz === "0" && s0.pe === "none" && s0.sceneBg === "none" && s0.sceneCls.indexOf("bg-a") >= 0, s0);'''

new_b = '''const s0 = await ev("() => { var c=document.getElementById('hv-bgc'); var b=document.getElementById('hv-bgb'); var cs=getComputedStyle(c.parentNode); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), w:c.width, h:c.height, disp:getComputedStyle(c).display, fxz:cs.zIndex, pe:getComputedStyle(c.parentNode).pointerEvents, sceneBg: getComputedStyle(sc).backgroundImage.slice(0,160), sceneCls: sc.className, bDisp:getComputedStyle(b).display, bInScene: sc.contains(b), bw:b.width, bh:b.height }; }");
// A 態：硬圖 navi_bg.png 仍在（後）＋ 場景 canvas#hv-bgb 顯示（前）＋ 全頁 canvas 顯示
ok("1_default_A_canvas", s0.cfg.mode === "A" && s0.cfg.p && s0.cfg.r && s0.w > 100 && s0.h > 100 && s0.disp === "block" && s0.fxz === "0" && s0.pe === "none" && s0.sceneBg.indexOf("navi_bg.png") >= 0 && s0.bDisp === "block" && s0.bInScene && s0.bw > 50 && s0.bh > 50, s0);'''

rw(H, [(cv(old_h), cv(new_h), 'chk4')])
rw(B, [(cv(old_b), cv(new_b), 'bg1')])
