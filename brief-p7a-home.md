# Brief P7a v2 — Pet 主頁＋選單（遊戲入口）

建立：2026-12-04｜v2：已吸收金魚 13 缺口
主人指示：「首先唔會一入game就開左戰，應該係pet主頁同選單」

## 目標
1. 開 page 第一眼 = Pet 主頁（全屏 homeview）＋選單；**boot 唔再 call restart()**，任何戰鬥只由用家撳「出戰」或 `__t.startBattle()` 先起。
2. 主頁顯示（全部只讀 loadGame()，**唔新增任何存檔欄位**）：
   - 領航員卡：名（roster.rockman 自己嘅 name 欄，冇就用預設）、三圍 stats.hp/atk/spd、當前 HP 上限（maxHpOf 口徑）
   - 經濟：💰 s.economy.zenny、💎 s.economy.shards
   - fallback：欄位缺失/新檔/壞檔 → 顯示 0/預設，唔 crash（loadGame 已有 merge 補底，顯示層再防一手）
3. 選單五項，落點定死：
   - **出戰** → `__t.startBattle()`（= 現 restart 語義，起新一仗）
   - **世界地圖** → openMap()
   - **組牌** → openDeck()
   - **商店** → openShop()
   - **任務** → openShop()（P6 任務卡本來就喺商店頁 L1484，唔新建 view）
4. 主頁加入現有互斥機制：加 `homeOpen` flag，模式照 openShop/openDeck——開任一四 view／出戰即 hide 主頁；主頁顯示時四 view 全 hide。

## 測試共存（硬規則）
- 必做 `__t.startBattle()`，語義 = 現 restart()（起戰＋所需狀態）。
- round-06/07/08/09（`Temp\rockman45\ego\`）**只准喺 setup 開頭補一行 `await ev("() => __t.startBattle()")`**；任何斷言、期望值、斷言行絕對唔准掂。改完四份必須全綠。
- 優先級：主人「唔自動開戰」> 測試便利；測試靠加 setup 行解決，唔係靠保留自動開戰。

## 返回流程（定死）
- 四 view 標題列各加「🏠」鈕 → 返主頁（view 收、主頁出）。
- 結算 overlay 加「🏠 主頁」鈕 → 返主頁（進度照存檔）。
- **戰鬥中唔加**返主頁（打完先走，避免誤觸中斷）。
- 主頁本身係終點，冇返回鍵。

## 限制（硬規則）
- 唔改對戰核心（命中＝顯示、log 對賬）；唔改 P6 任務/商店/對換/存檔邏輯；唔改四 view 互斥本身（只接入新層）。
- CRLF 保持（0 bare LF；行數會增加，2387 唔係基準）、node --check 通過。
- vanilla JS，唔引外部庫；viewport 375px 寬主頁選單要可撳唔溢出（跟現有 game 版式）。

## 明確唔做
- Tournament 比賽（P7b）、多領航員切換 UI、LLM 事件（P5）。

## 成功點（點驗）
1. 開 page → 主頁＋選單，冇自動開戰（驗法：主頁狀態下 `__t.state()` 報 idle／冇敵人無彈幕；localStorage rm45save 未被戰鬥改寫）。
2. 五個選單撳掣全部去到正確落點；四 view＋結算嘅 🏠 返到主頁；主頁開住時冇第二個 view 同時顯示。
3. round-06 **13/13**、round-07 **6/6**、round-08 **13/13**、round-09 **13/13** 全綠（setup 補行後）。
4. node --check OK、0 bare LF、錨點 grep 命中。
5. 獨立挑刺通過先交貨。
