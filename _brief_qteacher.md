# 任務紙：問 Qwen 老師（rockman45 三項玩法改動嘅平衡風險）

## 背景
rockman45 係洛克人 EXE 類 6×6 grid 戰鬥網頁遊戲，檔案：`C:/Users/kwoky/Temp/rockman45/prototype/src/game.js`（~3700 行）。
主人想做三項玩法改動，想先問「老師」（Qwen4-Max，研究夥伴，用嚟諗設計／平衡，唔係問事實）有咩平衡風險。

## 第一步：讀 game.js 攞真實數值做問題背景（唔好亂估）
grep 呢啲關鍵字：`oppDefs`、`moveMs`、`fireMs`、`pushRate`、`hp:`、`dmg`、`p.spd`、`spd:`、`setInterval(playerAI, 500)`、`function playerAI`、`function enemyAI`、`busterUntil`、`charge`。
記低：玩家子彈速度（p.spd 實值）、敵人各 boss 嘅 hp／傷害／fireMs／moveMs／pushRate、玩家移動 tick 同行動率公式、玩家血量／受傷機制。

## 第二步：寫問題紙（繁體中文，600-900 字）
內容包括：
- 遊戲機制簡介（grid、移動、子彈、命中判定、卡牌 wide／cannon 需同行先打到）
- 現有數值（第一步攞到嘅實數）
- 擬改三項：
  - 【A】玩家走位升級：改加權選擇——預測場上子彈一格內彈道，威脅格負分；戰術格正分（敵人前壓時退後保持距離、自己手上有 wide／cannon 要同行先打到就主動對行）；冇威脅先隨機（解決而家呆企）
  - 【B】加自動攻擊：每約 1 秒自動射一發普攻（只在同行先出）＋ 滿氣自動出集氣炮（唔使玩家撳）
  - 【C】子彈提速：p.spd 由現值 +50%
- 只問三個嘢：
  1. 邊個改動會令難度崩（太易／太難）
  2. 邊個方向本身錯
  3. 有冇漏咗嘅風險（例如同敵人 AI 冇改嘅互動、走位太聰明會令玩家冇得玩、自動攻擊令遊戲變被動觀賞）

## 第三步：問老師（ego-browser 操作 https://chat.qwen.ai/ ，帳號已登入）
寫 .mjs 落 `C:/Users/kwoky/ego/qwen-teacher-20261207/`，然後 `cd /c/Users/kwoky && ego-browser nodejs <該檔>`。

實測有效流程（照抄，唔好自己摸索）：
1. `taskSpace` → `page.goto("https://chat.qwen.ai/", {timeout:90000})` → `waitForTimeout(5000)`
2. 揀模型：用 leaf-element 幾何點擊（**唔好用 querySelector("button")——實測搵唔到**）：掃所有 leaf element，文字 match 正則 `Qwen` + 數字 + `-`，取 `getBoundingClientRect()` 中心 `page.mouse.click(x,y)`（Qwen3.7-Plus chip 實測喺約 (312, 30)）；再掃選單搵含 `Qwen4-Max` 嘅項目點落去；最後再掃一次 chip 驗證已切換（唔係 Qwen4-Max 就重試）
3. 填問題：React 要 native setter + input event（`Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(el, text)` 再 dispatch `input` event）
4. poll 答案：前 20 秒用 1.5 秒 poll，之後 3 秒（長答要 3 分鐘以上）
5. 一個腳本由 goto → 揀模型 → 貼 → poll → 存檔**一次過做完**，唔好分幾次跑（每次重接頁好慢）
6. 狀態唔好靠截圖，直接 `evaluate` 讀 `location.href` ／ chip 文字 ／ textarea 有冇清空，一次 print 出嚟

答案存：`C:/Users/kwoky/ego/qwen-teacher-20261207/answer-01.txt`

## 成本紀律
Free 有額度，唔好問閒話，只問一次，一次過晒三個問題。

## 回報格式
1. 問題紙全文
2. 老師答案全文（唔好淨係摘要，要睇原文）
3. 存檔路徑
4. 第一步攞到嘅真實數值（玩家子彈速度、敵人 hp／fireMs／moveMs／pushRate）

## 停手條件
chat.qwen.ai 出登入牆／限流／排隊 → 即刻停手回報，唔好硬撞。
