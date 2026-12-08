# Brief：主頁「出戰」鈕 — 比賽進行中改「返回比賽」

## 目標
比賽進行中（`tournament.active` 非 null），主頁「⚔ 出戰」按鈕改顯示「⚔ 返回比賽」，點擊改為 `openTournament()`（開比賽頁）；無比賽／已完成，按鈕維持原狀（「⚔ 出戰」→ `startBattle()`）。

## 位置
`prototype/index.html`：`#hv-battle`（HTML L364、listener L1884）。主頁顯示時機＝`showHome()`／`restart()` 收起時／boot。

## 約束
- 只改按鈕文字＋點擊分派；**唔改** `startBattle()`／`restart()`／`tourneyMatch` 語意。
- 唔改任何測試斷言（round-01~10 期望值零改；若 round 撳 hv-battle 前有比賽 active，需照現狀不變）。
- 全 CRLF、bare LF 0、`node --check` 過。

## 實作意向
封一個 `syncHomeBattleBtn()`：讀 `tournament.active`，改 `textContent`＋記狀態；於 `showHome()` 與 `openTournament()`／`abandonTournament()`／`tournWin`（active 清位）後呼叫。listener 改為「若現時文字係返回比賽→openTournament()，否則 startBattle()」（或存 flag）。

## 成功點（驗收）
1. 有 active 比賽：開主頁 → 鈕顯示「⚔ 返回比賽」→ 撳 → 開比賽頁（路線/棄賽可見）。
2. 無比賽：鈕維持「⚔ 出戰」→ 撳 → 照常開戰。
3. 棄賽／完成後翻主頁：鈕即變返「⚔ 出戰」。
4. 五份 round 全綠（13/6/13/13/21）＋ `node --check` + 0 bare LF。

## 唔做
- 唔加新 view、唔改比賽頁內容、唔動 reward 邏輯。
