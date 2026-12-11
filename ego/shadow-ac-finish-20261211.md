# 影子人 A/C 補完報告（2026-12-11）

接力單：前單 deleg_0ffdae77 死於 iteration 50、deleg_c064adbb 亦死於 50（CSS 搬運＋build 已完成，驗收未跑）→ 砂糖親自接力跑驗收。

## 已完成

1. **CSS 搬運**（deleg_c064adbb 做）：fx-gallery.html → prototype/src/style.css
   - 6 個 class：.shadow-pool / .shadow-spike / .shadow-cross / .shadow-domain / .hyakki-slash / .hyakki-emblem（挑刺核實實搬 6；.shadow-clone/shuriken 屬 B 招用 game.js 自己版本，冇搬係正確）
   - 雙向 grep 8/8 對齊（fx 有 css 必有、css 冇多餘）
   - 備份：style.css.bak-20261211-*
2. **build gate**：NODECHECK_OK、gate=OK 三 sha 全同 `e9ece6a1c00e6606…`、367,932 bytes、server 一致
3. **CDP probe（probe_shadow_ac.mjs）→ VERDICT PASS**
   - A 影縫：PASS — seens pool×7/spike×5/cross×2、stun=true、hp 1000→983、fxStyles 有 gradient/width/height、截圖 _shadow_ac_A_stun.png
   - C 百鬼：PASS — domain×5/slash×1/emb×4、hpSeq 983→973→959（兩段傷 10＋14）、last=hyakki:done、截圖 _shadow_ac_C_domain.png
   - errors PASS：零 pageerror／console error
4. **probe 斷言修正**（砂糖）：原 C 斷言 `hitTags.size >= 2` 因 poll 漏 sample 300ms 窗口嘅 hit1 而 FAIL（遊戲 glog 實證兩段傷都出咗）→ 改 `hitTags.size >= 1 && C 期間新 hurtP >= 2`（用 glog 數，更可靠證據源）。備份 probe_shadow_ac.mjs.bak-*。node --check SYNTAX_OK。
5. **accept 回歸**
   - `_tool_accept.mjs`（19 條版）：**SUMMARY pass=17/19** — 紅 5b（serve 版尺寸/flip）＋ 9（源碼守衛）＝任務紙指明嘅基線紅 → **新紅 0** ✅
   - `_shadow_accept.mjs`（14 條版）：**11/14** — 3 條紅全係 5.320/5.390/5.414 尺寸對齊，同舊 baseline `_shadow_accept_result.json`（11/14 同樣 3 條）完全一致 → 新紅 0 ✅
   - 註：accept .mjs 印完 JSON 後唔自動 exit（CDP session 掛住），用 timeout 240 收，以 log SUMMARY 判定。

## 狀態

- code：A 影縫、C 百鬼夜行、B 分身 flip fix 全部落地並驗證
- 上線：server :8000（index.html 367,932B e9ece6a1）已含 CSS＋A/C
- 剩：交貨前挑刺（style.css 搬運 diff）已另派

## 改過嘅檔案

- prototype/src/style.css（+8 class 搬運；備份 .bak-20261211-*）
- ego/probe_shadow_ac.mjs（C 斷言修正；備份 .bak-*）
- prototype/index.html、manifest.json、build/index.html（rebuild 產物）
- ego/_fps30_shadow_accept.log、ego/_fps30_tool_accept.log（accept log）
