# -*- coding: utf-8 -*-
import io, sys

P = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
with open(P, "r", encoding="utf-8-sig") as f:
    s = f.read()

reps = []

# Fix 1: wrap el.animate(...) in try/catch
reps.append((
'''    if (el.animate) {
      el.animate([
        { transform: "translate(-50%,-50%) scale(.72)", opacity: 0 },
        { transform: "translate(-50%,calc(-50% - 10px)) scale(1.06)", opacity: 1, offset: 0.18 },
        { transform: "translate(-50%,calc(-50% - 34px)) scale(1)", opacity: 0 }
      ], { duration: 800, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
    }''',
'''    if (el.animate) {
      try {
        el.animate([
          { transform: "translate(-50%,-50%) scale(.72)", opacity: 0 },
          { transform: "translate(-50%,calc(-50% - 10px)) scale(1.06)", opacity: 1, offset: 0.18 },
          { transform: "translate(-50%,calc(-50% - 34px)) scale(1)", opacity: 0 }
        ], { duration: 800, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      } catch (e) {}
    }'''))

# Fix 2: guard non-battle shakeEl.style.transform write
reps.append((
'''    if (!battleActive) { shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; requestAnimationFrame(frame); return; } // P7a：主頁期間唔推進、唔 render（player／enemy 未建立）''',
'''    if (!battleActive) { if (shakeAmt > 0 || (shakeEl && shakeEl.style.transform !== "")) { shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; } requestAnimationFrame(frame); return; } // P7a：主頁期間唔推進、唔 render（player／enemy 未建立）'''))

# Fix 3: restart() clears residual shake
reps.append((
'''  function restart() {
    manualSkillTick = false; // fix1：清 test-only 手動 tick 旗標，否則 restart 後技能永久凍結''',
'''  function restart() {
    shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; // 批 A：清殘留震動
    manualSkillTick = false; // fix1：清 test-only 手動 tick 旗標，否則 restart 後技能永久凍結'''))

# Fix 4: sfx() early-return when AudioContext not running
reps.append((
'''  function sfx(name) {
    sfxN += 1;''',
'''  function sfx(name) {
    var a = ac(); if (!a || a.state !== "running") return; // suspended 時唔排隊
    sfxN += 1;'''))

# Fix 5: normal kill shake 5 -> 10
reps.append((
'''    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 5); }''',
'''    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 10); }'''))

for i,(o,n) in enumerate(reps,1):
    c = s.count(o)
    if c != 1:
        print("ABORT fix%d: count=%d" % (i,c)); sys.exit(1)
    s = s.replace(o, n)

with open(P, "w", encoding="utf-8-sig", newline="\r\n") as f:
    f.write(s)
print("OK applied 5 fixes")
