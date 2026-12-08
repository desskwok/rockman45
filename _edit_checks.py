def edit(path, pairs):
    with open(path, "rb") as f:
        data = f.read()
    crlf = b"\r\n" in data
    pairs = [(o.replace("\n", "\r\n"), n.replace("\n", "\r\n")) if crlf else (o, n) for o, n in pairs]
    for old, new in pairs:
        o = old.encode("utf-8"); n = new.encode("utf-8")
        c = data.count(o)
        assert c == 1, (path, old[:70], c)
        data = data.replace(o, n)
    with open(path, "wb") as f:
        f.write(data)
    print("OK", path, "crlf=", crlf, len(data))

# ---- chk-home.mjs ----
ch_old_ev = 'await ev("() => { localStorage.removeItem(\'rm45save\'); }");'
ch_new_ev = 'await ev("() => { localStorage.removeItem(\'rm45save\'); localStorage.removeItem(\'rm45bg\'); }");'

ch_old4 = '''// 4. hv-scene：底層 navi_bg.png ＋ 上層 img navi_char.png
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var im = s.querySelector('img.hv-char'); var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, h: s.offsetHeight, img: im ? im.getAttribute('src') : null }; }");
ok("4_scene", !!scene && scene.bg.indexOf("navi_bg.png") >= 0 && scene.h > 150 && scene.h <= 340 && !!scene.img && scene.img.indexOf("navi_char.png") >= 0, JSON.stringify(scene));'''
ch_new4 = '''// 4. hv-scene：A 態攞走硬底圖（bg-a → background-image none，等動態背景透出）＋ 上層 img navi_char.png 仍在
const scene = await ev("() => { var s = document.querySelector('#homeview .hv-scene'); if (!s) return null; var im = s.querySelector('img.hv-char'); var c = getComputedStyle(s); return { has: true, bg: c.backgroundImage, cls: s.className, h: s.offsetHeight, img: im ? im.getAttribute('src') : null }; }");
ok("4_scene", !!scene && scene.cls.indexOf("bg-a") >= 0 && scene.bg === "none" && scene.h > 150 && scene.h <= 340 && !!scene.img && scene.img.indexOf("navi_char.png") >= 0, JSON.stringify(scene));'''

edit("chk-home.mjs", [(ch_old_ev, ch_new_ev), (ch_old4, ch_new4)])

# ---- _bg_check.mjs ----
bg_old1 = """const s0 = await ev("() => { var c=document.getElementById('hv-bgc'); var cs=getComputedStyle(c.parentNode); return { cfg: window.__rmBg.cfg(), w:c.width, h:c.height, disp:getComputedStyle(c).display, fxz:cs.zIndex, pe:getComputedStyle(c.parentNode).pointerEvents, sceneBg: getComputedStyle(document.querySelector('#homeview .hv-scene')).backgroundImage.slice(0,60) }; }");
ok("1_default_A_canvas", s0.cfg.mode === "A" && s0.cfg.p && s0.cfg.r && s0.w > 100 && s0.h > 100 && s0.disp === "block" && s0.fxz === "0" && s0.pe === "none" && s0.sceneBg.includes("navi_bg.png"), s0);"""
bg_new1 = """const s0 = await ev("() => { var c=document.getElementById('hv-bgc'); var cs=getComputedStyle(c.parentNode); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), w:c.width, h:c.height, disp:getComputedStyle(c).display, fxz:cs.zIndex, pe:getComputedStyle(c.parentNode).pointerEvents, sceneBg: getComputedStyle(sc).backgroundImage.slice(0,60), sceneCls: sc.className }; }");
ok("1_default_A_canvas", s0.cfg.mode === "A" && s0.cfg.p && s0.cfg.r && s0.w > 100 && s0.h > 100 && s0.disp === "block" && s0.fxz === "0" && s0.pe === "none" && s0.sceneBg === "none" && s0.sceneCls.indexOf("bg-a") >= 0, s0);"""

bg_old8 = """const sS = await ev("() => { document.querySelector('#hv-bgctl [data-bgm=\\"S\\"]').click(); var a=document.getElementById('hv-bgc'), b=document.getElementById('hv-bgb'); return { cfg: window.__rmBg.cfg(), raf: window.__rmBg.rafActive(), aDisp:getComputedStyle(a).display, bDisp:getComputedStyle(b).display, hasB: document.querySelector('#homeview .hv-scene').classList.contains('bg-b'), homeBg: getComputedStyle(document.getElementById('homeview')).backgroundImage.slice(0,30) }; }");
ok("8_mode_static", sS.cfg.mode === "S" && sS.raf === false && sS.aDisp === "none" && sS.bDisp === "none" && !sS.hasB, sS);"""
bg_new8 = """const sS = await ev("() => { document.querySelector('#hv-bgctl [data-bgm=\\"S\\"]').click(); var a=document.getElementById('hv-bgc'), b=document.getElementById('hv-bgb'); var sc=document.querySelector('#homeview .hv-scene'); return { cfg: window.__rmBg.cfg(), raf: window.__rmBg.rafActive(), aDisp:getComputedStyle(a).display, bDisp:getComputedStyle(b).display, hasB: sc.classList.contains('bg-b'), hasA: sc.classList.contains('bg-a'), sceneBg: getComputedStyle(sc).backgroundImage.slice(0,80), homeBg: getComputedStyle(document.getElementById('homeview')).backgroundImage.slice(0,30) }; }");
ok("8_mode_static", sS.cfg.mode === "S" && sS.raf === false && sS.aDisp === "none" && sS.bDisp === "none" && !sS.hasB && !sS.hasA && sS.sceneBg.indexOf("navi_bg.png") >= 0, sS);"""

edit("_bg_check.mjs", [(bg_old1, bg_new1), (bg_old8, bg_new8)])
