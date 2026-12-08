import io, sys

P = r"C:\Users\kwoky\Temp\rockman45\prototype\src\game.js"
b = open(P, "rb").read()
s = b.decode("utf-8")

old_step = '''  function bgStep(dt, w, h, g, skipBase) {
    var i, k;
    if (!bgStatic) bgBuildStatic(w, h);
    g.clearRect(0, 0, w, h);
    if (!skipBase) g.drawImage(bgStatic, 0, 0, w, h);
    if (bgCfg.p) {
      g.fillStyle = "#aef7ff";
      for (i = 0; i < bgParts.length; i++) {
        var p = bgParts[i];
        p.y += p.vy * dt; p.x += p.vx * dt;
        if (p.y < -6) { p.y = h + 6; p.x = bgRnd() * w; }
        if (p.x < -6) p.x = w + 6; else if (p.x > w + 6) p.x = -6;
        g.globalAlpha = p.a;
        g.fillRect(p.x, p.y, p.r, p.r);
      }
      g.globalAlpha = 1;
    }
    if (bgCfg.r && bgGlyphAtlas) {
      var aw = bgGlyphAtlas.width / BG_GLYPHS.length;
      for (i = 0; i < bgCols.length; i++) {
        var c2 = bgCols[i];
        c2.y += c2.sp * dt;
        if (c2.y - c2.len * aw > h) c2.y = -bgRnd() * 90;
        if (bgRnd() < .1) { k = Math.floor(bgRnd() * c2.len); c2.chars[k] = Math.floor(bgRnd() * BG_GLYPHS.length); }
        for (k = 0; k < c2.len; k++) {
          var gy = c2.y - k * aw;
          if (gy < -aw || gy > h) continue;
          g.globalAlpha = k === 0 ? .82 : .34 * (1 - k / c2.len);
          g.drawImage(bgGlyphAtlas, c2.chars[k] * aw, 0, aw, aw,
            Math.round(c2.x), Math.round(gy), aw, aw);
        }
        g.globalAlpha = 1;
      }
    }
  }'''.replace("\n", "\r\n")

new_step = '''  // 狀態推進：每個 frame 只行一次（雙 canvas 共用同一份世界座標）。
  // 舊版積分寫喺 bgStep 內，A 態兩塊 canvas 各叫一次 bgStep → 同一 frame 疊加兩次位移 = 倍速。
  function bgAdvance(dt, w, h) {
    var i, k;
    if (bgCfg.p) {
      for (i = 0; i < bgParts.length; i++) {
        var p = bgParts[i];
        p.y += p.vy * dt; p.x += p.vx * dt;
        if (p.y < -6) { p.y = h + 6; p.x = bgRnd() * w; }
        if (p.x < -6) p.x = w + 6; else if (p.x > w + 6) p.x = -6;
      }
    }
    if (bgCfg.r && bgGlyphAtlas) {
      var aw = bgGlyphAtlas.width / BG_GLYPHS.length;
      for (i = 0; i < bgCols.length; i++) {
        var c2 = bgCols[i];
        c2.y += c2.sp * dt;
        if (c2.y - c2.len * aw > h) c2.y = -bgRnd() * 90;
        if (bgRnd() < .1) { k = Math.floor(bgRnd() * c2.len); c2.chars[k] = Math.floor(bgRnd() * BG_GLYPHS.length); }
      }
    }
  }
  // 純繪製：唔改任何狀態（同一個 frame 幾塊 canvas 都畫同一份世界）
  function bgStep(w, h, g, skipBase) {
    var i, k;
    if (!bgStatic) bgBuildStatic(w, h);
    g.clearRect(0, 0, w, h);
    if (!skipBase) g.drawImage(bgStatic, 0, 0, w, h);
    if (bgCfg.p) {
      g.fillStyle = "#aef7ff";
      for (i = 0; i < bgParts.length; i++) {
        var p = bgParts[i];
        g.globalAlpha = p.a;
        g.fillRect(p.x, p.y, p.r, p.r);
      }
      g.globalAlpha = 1;
    }
    if (bgCfg.r && bgGlyphAtlas) {
      var aw = bgGlyphAtlas.width / BG_GLYPHS.length;
      for (i = 0; i < bgCols.length; i++) {
        var c2 = bgCols[i];
        for (k = 0; k < c2.len; k++) {
          var gy = c2.y - k * aw;
          if (gy < -aw || gy > h) continue;
          g.globalAlpha = k === 0 ? .82 : .34 * (1 - k / c2.len);
          g.drawImage(bgGlyphAtlas, c2.chars[k] * aw, 0, aw, aw,
            Math.round(c2.x), Math.round(gy), aw, aw);
        }
        g.globalAlpha = 1;
      }
    }
  }'''.replace("\n", "\r\n")

old_loop = '''    for (i = 0; i < ts.length; i++) bgStep(dt, w, h, ts[i].cv.getContext("2d"), !ts[i].base);'''.replace("\n", "\r\n")
new_loop = '''    bgAdvance(dt, w, h);
    for (i = 0; i < ts.length; i++) bgStep(w, h, ts[i].cv.getContext("2d"), !ts[i].base);'''.replace("\n", "\r\n")

for name, old in (("step", old_step), ("loop", old_loop)):
    n = s.count(old)
    print(name, "occurrences:", n)
    if n != 1:
        sys.exit("abort: %s not unique" % name)

s = s.replace(old_step, new_step).replace(old_loop, new_loop)
open(P, "wb").write(s.encode("utf-8"))
b2 = open(P, "rb").read()
print("CRLF", b2.count(b"\r\n"), "LF", b2.count(b"\n"), "bytes", len(b))
