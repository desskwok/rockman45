# -*- coding: utf-8 -*-
"""批 A：震屏／音效／傷害數字 WAAPI（utf-8-sig + CRLF 保留）"""
import io, sys

P = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
with io.open(P, "r", encoding="utf-8-sig", newline="") as f:
    src = f.read()

EOL = "\r\n"
def J(lines):
    return EOL.join(lines) + EOL

# ---------- 1. fx(): WAAPI 上飄 ----------
old_fx = EOL.join([
'  function fx(text, c, r, color) {',
'    var el = document.createElement("div");',
'    el.className = "fx";',
'    el.textContent = text;',
'    if (color) el.style.color = color;',
'    var s = cellSize();',
'    el.style.left = (c * s.w + s.w / 2) + "px";',
'    el.style.top = (r * s.h + s.h / 2) + "px";',
'    $("grid-wrap").appendChild(el);',
'    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);',
'  }',
]) + EOL

new_fx = EOL.join([
'  function fx(text, c, r, color) {',
'    var el = document.createElement("div");',
'    el.className = "fx";',
'    el.textContent = text;',
'    var col = color || "#fff";',
'    el.style.color = col;',
'    el.style.fontSize = "19px";',
'    el.style.textShadow = "0 0 8px " + col + ", 0 0 3px #000";',
'    var s = cellSize();',
'    el.style.left = (c * s.w + s.w / 2) + "px";',
'    el.style.top = (r * s.h + s.h / 2) + "px";',
'    $("grid-wrap").appendChild(el);',
'    // 批 A：傷害數字上飄（只 transform／opacity，WAAPI 唔加 @keyframes）',
'    if (el.animate) {',
'      el.animate([',
'        { transform: "translate(-50%,-50%) scale(.72)", opacity: 0 },',
'        { transform: "translate(-50%,calc(-50% - 10px)) scale(1.06)", opacity: 1, offset: 0.18 },',
'        { transform: "translate(-50%,calc(-50% - 34px)) scale(1)", opacity: 0 }',
'      ], { duration: 800, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });',
'    }',
'    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 820);',
'  }',
]) + EOL

assert src.count(old_fx) == 1, "fx block match=%d" % src.count(old_fx)
src = src.replace(old_fx, new_fx)

# ---------- 2. 震屏 + 音效 blocks（插喺 fx() 之後） ----------
anchor = new_fx
audio = J([
'',
'  /* ===== 批 A：震屏（只震 #grid-wrap 棋盤，HUD 係兄弟節點唔受影響）===== */',
'  var shakeAmt = 0, shakeEl = null;',
'  function kickShake(v) { if (v > shakeAmt) shakeAmt = v; }',
'  function isBossFight() { return !!(enemy && enemy.def && enemy.def.id === "forte"); }',
'  function stepShake(dt) {',
'    if (!shakeEl) shakeEl = $("grid-wrap");',
'    if (!shakeEl) return;',
'    if (shakeAmt > 0.05) {',
'      shakeAmt = Math.max(0, shakeAmt - dt * 22);',
'      var k = shakeAmt;',
'      shakeEl.style.transform = "translate(" + ((Math.random() * 2 - 1) * k).toFixed(2) + "px," +',
'        ((Math.random() * 2 - 1) * k).toFixed(2) + "px)";',
'    } else if (shakeAmt !== 0) {',
'      shakeAmt = 0;',
'      shakeEl.style.transform = "";',
'    }',
'  }',
'',
'  /* ===== 批 A：WebAudio 即時合成（beep／noise 兩 primitive，hit／phit／boom 三配方）===== */',
'  var AC = null, sfxN = 0, _noiseBuf = null;',
'  window.__sfxCount = function () { return sfxN; };',
'  function ac() {',
'    if (AC) return AC;',
'    try { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } catch (e) { AC = null; }',
'    return AC;',
'  }',
'  function audioResume() {',
'    var a = ac();',
'    if (a && a.state === "suspended" && a.resume) { try { a.resume(); } catch (e) {} }',
'  }',
'  // autoplay 政策：必須綁首次用戶手勢先 resume，否則一直靜音',
'  window.addEventListener("pointerdown", audioResume);',
'  window.addEventListener("keydown", audioResume);',
'  window.addEventListener("touchstart", audioResume, { passive: true });',
'  document.addEventListener("click", audioResume, true);',
'  function sBeep(o) {',
'    var a = ac(); if (!a) return;',
'    var d = o.dur || 0.1, t = a.currentTime;',
'    var osc = a.createOscillator(), g = a.createGain();',
'    osc.type = o.type || "square";',
'    osc.frequency.setValueAtTime(o.f0, t);',
'    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + d);',
'    g.gain.setValueAtTime(0.0001, t);',
'    g.gain.exponentialRampToValueAtTime(o.vol || 0.05, t + 0.006);',
'    g.gain.exponentialRampToValueAtTime(0.0001, t + d);',
'    osc.connect(g); g.connect(a.destination);',
'    osc.start(t); osc.stop(t + d + 0.02);',
'  }',
'  function sNoise(o) {',
'    var a = ac(); if (!a) return;',
'    var d = o.dur || 0.12, t = a.currentTime;',
'    if (!_noiseBuf) {',
'      var n = Math.floor(a.sampleRate * 0.4), b = a.createBuffer(1, n, a.sampleRate), dd = b.getChannelData(0);',
'      for (var i = 0; i < n; i++) dd[i] = Math.random() * 2 - 1;',
'      _noiseBuf = b;',
'    }',
'    var src = a.createBufferSource(); src.buffer = _noiseBuf;',
'    var f = a.createBiquadFilter(); f.type = o.filter || "lowpass"; f.Q.value = o.q || 1;',
'    f.frequency.setValueAtTime(o.f0 || 1600, t);',
'    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t + d);',
'    var g = a.createGain();',
'    g.gain.setValueAtTime(o.vol || 0.06, t);',
'    g.gain.exponentialRampToValueAtTime(0.0001, t + d);',
'    src.connect(f); f.connect(g); g.connect(a.destination);',
'    src.start(t); src.stop(t + d + 0.02);',
'  }',
'  function sfx(name) {',
'    sfxN += 1;',
'    if (name === "hit") {',
'      sBeep({ type: "square", f0: 880, f1: 420, dur: 0.07, vol: 0.045 });',
'      sNoise({ filter: "highpass", f0: 3200, dur: 0.05, vol: 0.05 });',
'    } else if (name === "phit") {',
'      sBeep({ type: "sawtooth", f0: 240, f1: 70, dur: 0.18, vol: 0.06 });',
'      sNoise({ filter: "lowpass", f0: 900, f1: 180, dur: 0.12, vol: 0.07 });',
'    } else if (name === "boom") {',
'      sBeep({ type: "sine", f0: 170, f1: 38, dur: 0.34, vol: 0.085 });',
'      sNoise({ filter: "lowpass", f0: 2000, f1: 120, dur: 0.32, vol: 0.1 });',
'    }',
'  }',
])
src = src.replace(anchor, anchor + audio, 1)

# ---------- 3. hurtEnemy hook ----------
old_he = EOL.join([
'    enemy.hp = Math.max(0, enemy.hp - dmg);',
'    fx("-" + dmg, enemy.c, enemy.r, "#ffda7a");',
'    glogEv("hurtE"',
])
new_he = EOL.join([
'    enemy.hp = Math.max(0, enemy.hp - dmg);',
'    fx("-" + dmg, enemy.c, enemy.r, "#ffda7a");',
'    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 5); }',
'    else { sfx("hit"); kickShake(8); }',
'    glogEv("hurtE"',
])
assert src.count(old_he) == 1
src = src.replace(old_he, new_he)

# ---------- 4. hurtPlayer hook（盾檔 + 中招）----------
old_hp1 = J([
'      player.shield = false;',
'      fx("BARRIER!", player.c, player.r, "#6ec1ff");',
])
new_hp1 = J([
'      player.shield = false;',
'      fx("BARRIER!", player.c, player.r, "#6ec1ff");',
'      sfx("hit"); kickShake(8);',
])
assert src.count(old_hp1) == 1
src = src.replace(old_hp1, new_hp1)

old_hp2 = J([
'    player.hp = Math.max(0, player.hp - dmg);',
'    fx("-" + dmg, player.c, player.r, "#ffda7a");',
])
new_hp2 = J([
'    player.hp = Math.max(0, player.hp - dmg);',
'    fx("-" + dmg, player.c, player.r, "#ffda7a");',
'    sfx("phit"); kickShake(8);',
])
assert src.count(old_hp2) == 1
src = src.replace(old_hp2, new_hp2)

# ---------- 5. frame(): 每幀衰減 + 寫 transform ----------
old_fr = J([
'    if (!battleActive) { requestAnimationFrame(frame); return; } // P7a：主頁期間唔推進、唔 render（player／enemy 未建立）',
'    if (!gameOver) {',
])
new_fr = J([
'    if (!battleActive) { shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; requestAnimationFrame(frame); return; } // P7a：主頁期間唔推進、唔 render（player／enemy 未建立）',
'    stepShake(dt); // 批 A：震屏衰減（dt*22 px/s），只寫 #grid-wrap',
'    if (!gameOver) {',
])
assert src.count(old_fr) == 1
src = src.replace(old_fr, new_fr)

with io.open(P, "w", encoding="utf-8-sig", newline="") as f:
    f.write(src)

print("OK written")
