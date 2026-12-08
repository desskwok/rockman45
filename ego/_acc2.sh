#!/bin/bash
# _acc2.sh — 驗收斬擊特效＋查 fps 子AI改動
cd /c/Users/kwoky/Temp/rockman45/ego
{
echo "=== build --check ==="
cd /c/Users/kwoky/Temp/rockman45/prototype && timeout 300 python build.py --check 2>&1 | tail -4
cd /c/Users/kwoky/Temp/rockman45/ego
for f in chk_visual_v1 chk-btn chk-home visual-check zz_fixedbar zz_railfit; do
  timeout 300 node --import ./ego-shim.mjs "$f.mjs" > "_a_$f.log" 2>&1
  echo "--- $f exit=$?"
  grep -o '"pass": *[0-9]*\|"total": *[0-9]*' "_a_$f.log" | tr '\n' ' '; echo
  grep -o '"FAIL": \[[^]]*\]' "_a_$f.log" | head -2
done
echo "=== run4 ==="
timeout 500 python run4.py 2>&1 | tail -3
echo "=== rt ==="
timeout 400 node --import ./ego-shim.mjs _rt_test.mjs 2>&1 | grep -o '"pass": *[0-9]*\|"total": *[0-9]*\|"fails": *\[[^]]*\]' | tail -4
echo "=== http ==="
curl -s -o /c/Users/kwoky/Temp/acc2.html -w 'code=%{http_code} bytes=%{size_download}\n' http://localhost:8000/
sha256sum /c/Users/kwoky/Temp/acc2.html /c/Users/kwoky/Temp/rockman45/prototype/index.html
echo "=== fps子AI 痕跡 ==="
grep -n 'drop-shadow\|filter:' /c/Users/kwoky/Temp/rockman45/prototype/src/style.css | sed -n '1,25p'
grep -n 'spawnSlash\|PROJ_SPEED\|p\.spd *=\|spd: 0' /c/Users/kwoky/Temp/rockman45/prototype/src/game.js | head -15
} > _acc2.log 2>&1
echo DONE
