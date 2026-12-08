# -*- coding: utf-8 -*-
# 2026-12-06 A 態雙 canvas（硬圖喺後、動態喺前）編輯；rb/wb 保 CRLF
import io, sys, re

def rw(path, pairs):
    data = open(path, 'rb').read()
    for old, new, tag in pairs:
        if data.count(old) != 1:
            print("FAIL", path, tag, "count=", data.count(old)); sys.exit(1)
        data = data.replace(old, new)
    open(path, 'wb').write(data)
    print("OK", path)

G = r'C:/Users/kwoky/Temp/rockman45/prototype/src/game.js'
C = r'C:/Users/kwoky/Temp/rockman45/prototype/src/style.css'

# ---- game.js ----
data = open(G, 'rb').read().decode('utf-8')
nl = "\r\n"

old_bg = '''  // 依當前模式揀 canvas（A＝全頁 #hv-bgc；B＝立繪位 #hv-bgb），同時切換顯示／立繪底圖
  function bgTarget() {
    var fx = $("hv-bgfx"), cvA = $("hv-bgc"), cvB = $("hv-bgb");
    var scene = document.querySelector("#homeview .hv-scene");
    if (fx) fx.style.display = "none";
    if (cvA) cvA.style.display = "none";
    if (cvB) cvB.style.display = "none";
    if (scene && scene.classList) scene.classList.remove("bg-b");
    if (scene && scene.classList) scene.classList.remove("bg-a");
    bgTargetCv = null;
    if (bgCfg.mode === "S") return null;
    if (bgCfg.mode === "B") {
      if (scene && scene.classList) scene.classList.add("bg-b");
      if (cvB) cvB.style.display = "";
      bgTargetCv = cvB;
    } else {
      if (fx) fx.style.display = "";
      if (cvA) cvA.style.display = "";
      if (scene && scene.classList) scene.classList.add("bg-a");
      bgTargetCv = cvA;
    }
    return bgTargetCv;
  }'''.replace("\n", nl)

new_bg = '''  // 依當前模式揀 canvas 清單（A＝全頁 #hv-bgc＋場景 #hv-bgb 雙塊同時跑；B＝場景單塊）
  // 每項 {cv, base}：base=false 只畫動態層（clear 後直接畫粒子/雨字），令下層 navi_bg 硬圖透出
  function bgTarget() {
    var fx = $("hv-bgfx"), cvA = $("hv-bgc"), cvB = $("hv-bgb");
    var scene = document.querySelector("#homeview .hv-scene");
    if (fx) fx.style.display = "none";
    if (cvA) cvA.style.display = "none";
    if (cvB) cvB.style.display = "none";
    if (scene && scene.classList) scene.classList.remove("bg-b");
    bgTargets = [];
    if (bgCfg.mode === "S") return bgTargets;
    if (bgCfg.mode === "B") {
      if (scene && scene.classList) scene.classList.add("bg-b");
      if (cvB) { cvB.style.display = ""; bgTargets.push({ cv: cvB, base: true }); }
    } else {
      // A 態：全頁 canvas（圖外可見區）＋ 場景 canvas（navi_bg 硬圖之上、hv-char 人物之下）
      if (fx) fx.style.display = "";
      if (cvA) { cvA.style.display = ""; bgTargets.push({ cv: cvA, base: true }); }
      if (cvB) { cvB.style.display = "block"; bgTargets.push({ cv: cvB, base: false }); }
    }
    return bgTargets;
  }'''.replace("\n", nl)

old_loop = '''    var cv = bgTargetCv || bgTarget();
    if (!cv || !cv.getContext) return;
    var sz = bgSizeOf(cv);
    if (!bgStatic || bgStatic.width !== sz.w || bgStatic.height !== sz.h) {
      bgBuildStatic(sz.w, sz.h); bgSeed(sz.w, sz.h);
    }
    bgStep(dt, sz.w, sz.h, cv.getContext("2d"));'''.replace("\n", nl)

new_loop = '''    var tgs = bgTargets.length ? bgTargets : bgTarget();
    var i, ts = [], w = 1, h = 1, sz;
    for (i = 0; i < tgs.length; i++) {
      if (!tgs[i].cv || !tgs[i].cv.getContext) continue;
      sz = bgSizeOf(tgs[i].cv);
      if (sz.w > w) w = sz.w;
      if (sz.h > h) h = sz.h;
      ts.push(tgs[i]);
    }
    if (!ts.length) return;
    if (!bgStatic || bgStatic.width !== w || bgStatic.height !== h) {
      bgBuildStatic(w, h); bgSeed(w, h);
    }
    for (i = 0; i < ts.length; i++) bgStep(dt, w, h, ts[i].cv.getContext("2d"), !ts[i].base);'''.replace("\n", nl)

old_once = '''  function bgPaintOnce() {
    var cv = bgTargetCv || bgTarget();
    if (!cv || !cv.getContext) return;
    var sz = bgSizeOf(cv);
    if (!bgStatic || bgStatic.width !== sz.w || bgStatic.height !== sz.h) bgBuildStatic(sz.w, sz.h);
    var g = cv.getContext("2d");
    g.clearRect(0, 0, sz.w, sz.h);
    g.drawImage(bgStatic, 0, 0);
  }'''.replace("\n", nl)

new_once = '''  function bgPaintOnce() {
    var tgs = bgTargets.length ? bgTargets : bgTarget();
    var i, cv, sz, g;
    for (i = 0; i < tgs.length; i++) {
      cv = tgs[i].cv;
      if (!cv || !cv.getContext) continue;
      sz = bgSizeOf(cv);
      if (!bgStatic || bgStatic.width !== sz.w || bgStatic.height !== sz.h) bgBuildStatic(sz.w, sz.h);
      g = cv.getContext("2d");
      g.clearRect(0, 0, sz.w, sz.h);
      if (tgs[i].base) g.drawImage(bgStatic, 0, 0);
    }
  }'''.replace("\n", nl)

pairs = [
    (b'var bgParts = [], bgCols = [], bgStatic = null, bgGlyphAtlas = null, bgTargetCv = null;',
     b'var bgParts = [], bgCols = [], bgStatic = null, bgGlyphAtlas = null, bgTargets = [];', 'decl'),
    (old_bg.encode('utf-8'), new_bg.encode('utf-8'), 'bgTarget'),
    (b'  function bgStep(dt, w, h, g) {',
     b'  function bgStep(dt, w, h, g, skipBase) {', 'step-sig'),
    (b'    g.clearRect(0, 0, w, h);' + nl.encode() + b'    g.drawImage(bgStatic, 0, 0, w, h);',
     b'    g.clearRect(0, 0, w, h);' + nl.encode() + b'    if (!skipBase) g.drawImage(bgStatic, 0, 0, w, h);', 'step-base'),
    (old_loop.encode('utf-8'), new_loop.encode('utf-8'), 'loop'),
    (old_once.encode('utf-8'), new_once.encode('utf-8'), 'once'),
    (b'    var cv = bgTarget();' + nl.encode() + b'    if (bgCfg.mode === "S") return;',
     b'    var tgs = bgTarget();' + nl.encode() + b'    if (bgCfg.mode === "S") return;', 'apply-var'),
    (b'    if (cv && (bgCfg.p || bgCfg.r)) bgStart();',
     b'    if (tgs.length && (bgCfg.p || bgCfg.r)) bgStart();', 'apply-if'),
]
rw(G, pairs)

# ---- style.css：移除 A 態隱藏硬圖規則 ----
old_css = (b'  /* A \xe6\x85\x8b\xef\xbc\x9a\xe6\x94\x9e\xe8\xb5\xb0\xe7\xa1\xac\xe5\x9c\x96\xe7\xad\x89\xe5\x8b\x95\xe6\x85\x8b\xe8\x83\x8c\xe6\x99\xaf\xe9\x80\x8f\xe5\x87\xba\xef\xbc\x8c\xe4\xb8\xbb\xe4\xba\xba 2026-12-06 \xe8\xa6\x81\xe6\xb1\x82 */'
            + nl.encode() + b'  #homeview .hv-scene.bg-a { background-image: none; }' + nl.encode())
rw(C, [(old_css, b'', 'css-bga')])
