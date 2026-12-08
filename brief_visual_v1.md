# rockman45 戰鬥視覺升級 v1 — brief v2（2026-12-06，金魚40條修訂版）

## 0. 事實（已查證，實作者唔使再估）
- 唯一 root＝`C:\Users\kwoky\Temp\rockman45\prototype\`（index.html 只喺呢度，:8000 serve呢度）；所有 `assets/…` 一律＝`prototype\assets\…`，冇第二個 root。
- `CHIP_DEFS` 8 key 實名：`cannon, wide, bomb, recover, widesword, spread, homing, barrier`。
- 卡圖 SVG 已齊 9 張：`C:\Users\kwoky\OneDrive\桌面\rockman45-cardgen\svg\CHIP_*.svg`（6.5KB，viewBox 300×420）＋CARD_BACK.svg（唔做卡背）。
- `visual-check.mjs` 內建 @keyframes 計數——**加任何新 @keyframes 即紅**，禁令有實效，唔使另建機制。
- poses 已落位：`prototype\assets\poses\player_{idle,shoot,hit}.png`（747/823/793KB，sha 已記錄）。

## 1. 卡圖檔名對照（唯一準則，實作者照抄）
| game key | SVG 源檔 | 入 assets 目標檔 |
|---|---|---|
| cannon | CHIP_CANNON.svg | assets/chips/chip_cannon.svg |
| wide | CHIP_WIDE_SHOT.svg | assets/chips/chip_wide.svg |
| bomb | CHIP_BOMB.svg | assets/chips/chip_bomb.svg |
| recover | CHIP_RECOVERY.svg | assets/chips/chip_recover.svg |
| widesword | CHIP_WIDE_SWORD.svg | assets/chips/chip_widesword.svg |
| spread | CHIP_SPREAD.svg | assets/chips/chip_spread.svg |
| homing | CHIP_HOMING.svg | assets/chips/chip_homing.svg |
| barrier | CHIP_BARRIER.svg | assets/chips/chip_barrier.svg |

## 2. 目標 A — 主角三態（戰鬥頁）
- 實作**必須係一個 `<img id="playerPose">`**（唔准 background 方案——斷言要穩定 selector）；`pointer-events:none`；放戰鬥舞台入面，唔准改動 touchbar/戰鬥區高度結構（如要定位，用 absolute 於既有容器）。
- 切換語義（寫死，唔准自創）：default `player_idle.png`；開槍切 `player_shoot` **200ms** 後回 idle；受擊切 `player_hit` **350ms** 後回 idle；**受擊優先於射擊**；重觸發＝重置 timer（連射唔會卡死喺 shoot）；全部 JS timer（set/reset 由同一個 handle），**零新 @keyframes**。
- 圖載入失敗：`onerror` 隱藏元素（唔准出現 broken image icon）。
- 預載：三張圖隨戰鬥頁 DOM 一齊存在（唔做 webp、唔做 lazy——今輪砍掉，另單再傾）。

## 3. 目標 B — 晶片卡圖三處
1. `renderDeck` 組牌頁每行：卡圖放行內（高度 ≤70px，保持 5:7 比例唔壓扁），行高增幅 ≤80px；**320px 闊下唔准出現水平捲動**。
2. 戰鬥手牌 `.chip`：卡圖做卡面（`background-size: contain` 或 img，維持比例），**原有文字（名/數值）必須仍可讀**（加半透明底或對比處理）。
3. chip info 彈出位：加同款卡圖大圖（顯示該 chip 對應 SVG）。
- 未有 SVG 嘅 key（理論上 8/8 齊）：該處維持現狀文字卡，唔准露白/露醜。
- 完成線＝**8/8 key 三處全接**，匯報逐處實際數（如 deck 8/8、hand 8/8、info 8/8）。

## 4. 硬限制
- `index.html` 唯一改法＝改 src 後 `python prototype/_rebuild.py`；改前必先 copy src 檔做 `.bak-visualv1`。
- src 檔（`src/game.js`、`src/style.css` 等）讀寫：讀 bytes→decode utf-8→改→寫 bytes（保 BOM/CRLF），或 text mode `newline=''`；禁止會轉換行尾嘅寫法。
- 5 支 check（chk-btn/chk-home/visual/zz_fixedbar/zz_railfit）**斷言唔准郁**；`index.html.bak-layout` 唔准掂；唔准掂 :8000 server / pid 4209032。
- **新斷言一律入新檔 `ego/chk_visual_v1.mjs`**（唔入 5 支、唔入 _rt_test），由驗收命令明確跑；斷言至少覆蓋：①`#playerPose` 存在且 src=idle ②模擬開槍後 class/src 變 shoot 且 200ms±50 內回 idle ③模擬受擊變 hit 且 350ms±50 內回 ④renderDeck 行內有 img 且 src 指向 chip_*.svg（8 key 抽驗≥3）⑤手牌 .chip 有卡面 background/img ⑥info 彈窗有 img ⑦三張 poses 資源 HTTP 200＋bytes 等於磁碟檔（防 404/cache）。

## 5. 驗收（全綠先交，逐項交實際數）
- `python ego/run4.py` 六 round＝72/72；`zz_railfit` 例外**封頂＝現行唯一紅 fit_320**，多一紅即 fail。
- 5 支 check：chk-btn 4/4、chk-home 15/15、visual 11/11、fixedbar 8/8、railfit 3/4（fit_320）。
- `_rt_test.mjs` 39/39（維持原數，唔加唔減）。
- `chk_visual_v1.mjs` 全 pass（交實際 N/N）。
- three_way：build=index=server 同 sha、BOM、bareLF=0，交最終 sha。
- 若某項做不到：交紅＋原文，唔准改斷言就綠。

## 6. 唔做
敵人 12 角色立繪、卡背、音效、CARD LAB 端改動、webp 轉檔、keyframes 新增（真需要→停手交方案等砂糖批）。
