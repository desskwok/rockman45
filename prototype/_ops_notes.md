# rockman45 作業須知（2026-12-06 累積，任務紙必附）

## Build 流程（分檔後）
改 `src/` 任何檔之後：
1. `cp -p prototype/index.html prototype/index.html.bak-<tag>-<date>`（先備份）
2. 重算 `src/manifest.json`：順序讀 parts 實際檔 bytes → 設 `start_byte`/`end_byte`/`bytes`；`orig_bytes` = 合計；行數有變先重設 `start_line`/`lines`（行數用 `\n` 計含 CR）。
3. 合併 parts 寫 `prototype/index.html`（**wb 二進制**）。
4. `cd prototype && python build.py` → 預期 `gate=OK 已原子寫入`；再 `python build.py --check` → 預期 `gate=OK three_way=True`。
- gate 前置：build 輸出 == 現有 root index.html 先准寫 build/index.html —— 所以 **root index.html 要自己先更新**，build.py 只係驗證器+原子寫 build/。
- 任一 FAIL：停手交原文，唔准繞 gate。

## 紅線
- **CRLF**：src/*.css、*.js 全 CRLF。python 讀寫必須 `rb/wb` 或 `newline=''`；text-mode 會全檔洗成 LF（2026-12-06 出過一次，靠 diff 重貼修返）。
- `@keyframes` 絕對 ≤6（visual-check 第 8 條死守）。
- 5 支 check 斷言（chk-home/chk-btn/visual/zz_fixedbar/zz_railfit）唔准改；zz_railfit `fit_320` 紅係預期。
- BOM=True、bareLF=0；唔殺 pid 4209032；備份檔 `index.html.bak-*`/`*.bak-*` 唔准掂。

## 測試環境
- `EGO_CDP_PORT=9222`（9333 係壞嘅舊值，用錯即 crash）。
- 兩單同時跑 CDP 會互搶 page → round-09/10 PARSE FAIL；**測試要串行**，單支重跑可判 flake。
- 已知 flake：round-09 `5_atk乘算`（bomb 飛行 490ms vs 等 600ms，機器忙即假陰性）；round-07 偶發 `page.evaluate` 暫態錯。重跑 1-2 次 13/13 = flake。

## 挑刺常見坑（已驗證）
- `clip-path` 會裁走元素 outer `box-shadow` — 外發光要用 `filter: drop-shadow()`（喺 clip 後套用）。
- inline style 由 game.js 建嘅元素（#touchbar）CSS 要 `!important` 反制；只動邊框/光邊，唔好蓋按鈕語意底色（出招藍 #1f4b8f、Custom 金 #6b4d1f）。
- Python `re.sub` replacement 解譯反斜線 → 用 lambda 回呼；f-string 內禁反斜線（3.11）。
