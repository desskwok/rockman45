# rockman45 spread 塌線修復 — 獨立挑刺報告

> 審查員：獨立第三方（只讀，無改任何生產檔；自建測試檔放 ego/）
> 對象：`prototype/src/game.js` 行508（spawnProj）、`ego/_muzzle_probe.mjs`
> 格式：P0（必修，會壞/走數）/ P1（高風險）/ P2（建議）
> 驗證環境：node v24.13.0、`http://localhost:8000/` 回 200、ego-shim 直連 CDP:9222
> 驗證方式：自己重跑 `_muzzle_probe.mjs`（label=crit_spreadfix_self，GATE EXIT=0）＋自建 `ego/_crit_spread_extra2.mjs` 測邊界/殘留 offset

---

## 改動摘要（任務紙 diff 對照實碼）
- **改動一 game.js:508**：
  - 舊：`o.ax = _m.mx - _q0.x; o.ay = _m.my - _q0.y;`（`_q0=cellXY(o.c,o.r)` 彈自己格）
  - 新：`o.ax = _m.mx - _q0.x; o.ay = _m.my - _qp.y;`（`_qp=cellXY(player.c,player.r)` 玩家格）
  - 只改 ay 基準；ax 維持彈自己格。`o.side==="p" && muzzleReady && player` 才入分支，敵彈唔入。
- **改動二 _muzzle_probe.mjs**：(a) once→one 重試 3 次（隔 800ms）；(b) 新增 spread 段（setHand 3×spread、setPos c1r1、keydown '1'/'x'、80ms 後讀 `.proj.spread` style.top、計 uniq）；(c) 末尾 GATE：flight 有冇一幀 xs 遞增、spread `n>=3 && uniq==3` 否則 exit(1)。

---

## 我獨立驗證到的事實（非聽人講）
1. 修復有效：spread 3 粒 top = `[1.18372, 77.2623, 154.873]`，`uniq=3`，GATE `EXIT=0`。行距 ≈76.7px = 一行格高，中間粒 `77.26` 正好等於 buster 槍口 Y（cols 段 projY=77.25），側兩粒 ±一行。塌線確實解決。
2. 邏輯推導：舊式 `ay=my−centerY(自己格)` → 3 粒 top 全部 =`my`（`uniq=1`，塌成一條線）；新式 `ay=my−centerY(玩家格)` → 中粒=`my`、上粒=`my−行高`、下粒=`my+行高`。數值吻合。
3. 非 spread 冇副作用（見 P1-下「結論：安全」）。
4. 移動後飛行中彈 top **唔變**（見 extra2：tops0=afterMoveUp=afterMoveDown），殘留 offset 行為正確。

---

## P0 — 需立即處理

**P0：無發現。** 改動一日志與數值均正確，無令遊戲壞掉、無令生產邏輯走數的硬缺陷。
（若硬要講最接近 P0 的是下面 P1-1 的 GATE 假綠燈 —— 佢唔會令「遊戲」壞，但會令「驗證」講大話，故歸 P1。）

---

## P1 — 高風險 / 會靜靜走數

### P1-1 ｜ GATE 在「槍口未載入（muzzleReady=false）」時會假綠燈，連未修的舊 bug build 都能過
- **邊一行**：`_muzzle_probe.mjs` 行211-213 的 `spreadOK`／`flightOK`；配合 game.js:506-509 分支條件 `o.side==="p" && muzzleReady && player`。
- **乜情況出事**：spawnProj 只在 `muzzleReady` 為 true 時先設 `o.ax/o.ay`。若立繪圖未 decode 完／`poseRectCache=null`（慢機、CI 首跑、圖 404、resize 後 cache 作廢未重讀），整段 if 被跳過 → `o.ay` undefined → `placeProj` 用 `(o.ay||0)=0` → `top=cellXY(o.r).y`＝三格格心。三格格心本身就有 3 個唔同 Y → `uniq==3` → **spreadOK=true**。而 flight 只要有彈飛都會 true。結果：即使 ay 完全冇生效（甚至係未修復的舊 build），GATE 都 `exit(0)` 綠燈。
- **為何係真風險**：exit GATE **完全冇斷言「muzzle 有生效」**（cols/dmg/death 段只印唔 gate）。塌線 bug 只在 muzzle 生效時才出現（`ay=my−自己格`吞行距）；muzzle 唔生效時反而 uniq=3，令 GATE 對「未修復＋muzzle 死」或「修復＋muzzle 死」一律綠。即 GATE 驗唔到「改動一有冇真正行到」。
- **點重現**：
  1. 將 `assets/poses/player_shoot.png` 暫時改名（或 DevTools 阻擋該請求）令 decode 失敗；
  2. 跑 `node --import ./ego-shim.mjs _muzzle_probe.mjs x`；
  3. 觀察 cols 段 `projY` 變咗≈`cellCy`（125）而唔係槍口 77，但 GATE 仍然 `EXIT=0`。
  4. 或：把 game.js:508 改回舊式 `_q0.y`，同時令 muzzleReady=false → GATE 一樣綠（證明佢擋唔到舊 bug）。
- **建議修法（挑刺，不改）**：spread 段加斷言「中粒 top ≈ 同場 buster projY（槍口）誤差 <2px」，並 `some` 檢查側粒 `|top−中粒|≈行高`；另加 `muzzleReady` 前置檢查，未 ready 直接 fail 唔好綠。

### P1-2 ｜ 探針會污染生產存檔：killPlayer 寫 `rm45save` 敗場、每次發射寫 `rm45log`
- **邊一行**：`_muzzle_probe.mjs` 行144-165（death 段 3 次 `__t.killPlayer()`）；game.js:1352 `checkEnd→endGame("lose")`；game.js:1376 `if(result==="lose"){…saveGame(s)}`；以及每次 fire 的 `glogEv`→game.js:1187 `localStorage.setItem("rm45log",…)`。
- **乜情況出事**：`killPlayer()`=`hurtPlayer(99999)`→hp=0→`endGame("lose")`→`saveGame`，會把 `progress.hp` 寫回滿血、敗場寫入 `localStorage["rm45save"]`；spread/buster 每次發射 `glogEv` 寫 `rm45log`。ego-shim（行3）**只 attach 到 CDP:9222、冇自帶 `--user-data-dir`**，即寫入邊個瀏覽器 profile 就污染邊個。若 9222 係主人真遊戲同一個 Chrome profile，跑一次探針就會篡改主人存檔（hp、敗場、log 暴增）。
- **為何算 P1**：任務紙明問「探針有冇污染生產狀態」，答案係**有**（非 localStorage 之外，還有 rm45log）。呢個唔係今次 spread 改動引入（death 段舊有），但屬審查範圍且會被反覆跑。
- **點重現**：開 DevTools→Application→Local Storage→`localhost:8000`，記低 `rm45save.progress.hp` 同 `rm45log` 長度；跑一次 `_muzzle_probe.mjs`；再睇 → hp 被寫回、rm45log 多咗十幾條 `card`/`spread`/`hurtP`/`boss` 記錄。
- **建議**：探針開跑前備份/清空 `rm45save`、`rm45log`，跑完還原；或用獨立 `--user-data-dir` 的 Chromium 起 9222。

> 註：`setHand`（game.js:3649）只改記憶體 hand/selected/chipUntil + render，**唔寫存檔**；`setPos` 亦唔寫。真正污染源係 `killPlayer`（save）同 `glogEv`（log）。

---

## P2 — 建議 / 覆蓋漏洞

### P2-1 ｜ flight 遞增只驗頭尾兩幀，唔係「三幀逐格遞增」
- **邊一行**：`_muzzle_probe.mjs` 行211 `f.xs[2] > f.xs[0]`。
- **乜情況**：任務紙要求「xs 三幀遞增」，實作只比第1幀 vs 第3幀。若中間幀反跌（例如 spawn 首幀被 CSS 重排拉返、或 FX-smooth 插值抖動）但淨值仍升，會 `true` 假綠。
- **重現**：構造一發第一幀 x 較大、第二幀回縮、第三幀再增的彈（可用 devtools 改 placeProj 注入），GATE 仍綠。
- **建議**：改 `xs[0]<xs[1] && xs[1]<xs[2]`。

### P2-2 ｜ spread GATE 只驗「有 3 個唔同 top」，唔驗間距正確、唔驗同槍口對齊
- **邊一行**：`_muzzle_probe.mjs` 行212 `R.spread.n>=3 && R.spread.uniq===3`。
- **乜情況**：uniq==3 只證明 3 個 top 唔相等。若間距錯（例如 ay 用錯半行、或 side 兩粒疊埋但中粒偏離槍口），只要 3 個值唔全等仍然綠。真正想要的是「中粒≈槍口、上下各偏≈一行」。現時呢點靠人眼看 json，唔靠 GATE。
- **重現**：把 ay 乘 0.5（人為改）→ tops 仍 3 個唔同 → GATE 綠，但視覺上三行只散開半行、貼埋一齊。
- **建議**：加中粒≈buster projY、`|top_i − top_mid| ≈ 行高` 的斷言（同 P1-1 一起做）。

### P2-3 ｜ 邊界 spread（r=0 / r=2）只有 2 粒，GATE 完全冇覆蓋
- **邊一行**：`_muzzle_probe.mjs` spread 段固定 `setPos({c:1,r:1},…)`；game.js:259 `spreadRows` 對 `>=0 && <=2` 去重。
- **驗證實測**（extra2）：r0→`[1.18,77.26] n=2`、r2→`[77.26,154.87] n=2`、r1→3 粒。即貼邊只出 2 粒（game.js:103 註「行夾邊去重」屬設計），但 GATE 要求 `n>=3`，故永遠只測中間行，邊界掛咗都測唔到。
- **建議**：加 r=0/r=2 各一發，斷言 `n===2 && uniq===2` 且兩粒間距≈一行。

### P2-4 ｜ spread 段單次、無重試，輸入時序一歪就「假紅」flaky
- **邊一行**：`_muzzle_probe.mjs` 行170-177（setHand→rAF→keydown '1'→50ms→keydown 'x'→80ms→讀）。
- **乜情況**：flight 段有 `one()` 3 次重試（行109），但 spread 段只發一次。若該 frame 玩家 stunned（`isStunned()` 令 fireSelected 早退，game.js:1671）、或 `chipUntil` 未冷卻（CHIP_CD）、或 '1'/'x' keydown 與 render 競態，`n=0` → GATE FAIL＝紅。呢個係「假紅」（flaky fail），會令人以為改壞；相反 muzzle 死時又係「假綠」（P1-1）。雙向都唔穩。
- **建議**：spread 段包同款 3 次重試；發射前 `__t.setPos` 後多等 1 rAF；或直接呼叫內部 `fireSelected` 測試 hook（若有）。

### P2-5 ｜（視覺，低）玩家中間行發 spread 時，最上粒貼／微越格頂
- **邊一行**：game.js:508 產生的 ay；`.proj`（style.css:88-89）`translate(-50%,-50%)`，`#grid-wrap`（style.css:27）無 `overflow:hidden`。
- **實測**：玩家 r=1 時上粒 top=`1.18`（彈心 Y），彈高 10px → 上緣≈`-3.8px`，即微微高過 grid 頂。因 grid-wrap 無 overflow:hidden 仍畫得出，但貼邊。根因係槍口 `my=77.26` 本身比格心 `125.22` 高約 48px（v4 錨點設計，非本次引入）。純觀感，功能正常。
- **建議**：如覺突兀，可對 spread 側粒的 offset 做上限夾（`±0.5 行`）或微調；否則可接受。

---

## 直接回答任務紙三個重點方向
1. **ay 改動對單行彈/buster/其他玩家彈種有無副作用？**
   → **無。** 所有非 spread 玩家彈（buster 1656、bomb 1686、homing 1701、cannon/wide 1706）spawn 時 `o.r` 一律 = `player.r`，故 `cellXY(o.c,o.r).y === cellXY(player.c,player.r).y`（r 皆整數，cellXY 的 Y 只由 r 定），新舊 ay **數值完全相同**。實測 buster `projY=77.25`＝槍口 `my`，與改前一致。ax 亦未改。
2. **玩家移動後彈身上殘留舊 offset 的影響？**
   → **係正確行為，非 bug。** offset 於 spawn 時烙死，彈飛出去 `top=centerY(o.r)+ay` 恆定。extra2 實測：發 spread 後把玩家 r 由 1→0→2，同一批 3 粒 top 完全不變（`[1.18,77.26,154.87]`）。即彈唔會跟玩家跳行，符合「子彈射出後走直線」的預期。
3. **探針 GATE 會唔會空綠燈或假綠燈？有冇污染生產狀態？**
   → **會假綠（P1-1）**：muzzle 未載入時 spread uniq=3 仍過，擋唔到「ay 冇生效」甚至舊 bug build。**污染有（P1-2）**：killPlayer 寫存檔、glogEv 寫 log。另有 P2-1/P2-4 的假綠/假紅時序縫。

---

## 總結
- 改動一（ay 基準）**邏輯與數值均正確**，塌線已解決，非 spread 彈種零副作用，移動殘留 offset 正確 → **無 P0**。
- 最大問題在**驗證側**：GATE 在 muzzle 未載入時假綠（P1-1）、探針會寫真實存檔/log（P1-2）。
- 次要：flight 遞增判準寬鬆（P2-1）、spread GATE 唔驗間距/對齊（P2-2）、邊界無覆蓋（P2-3）、spread 段無重試易假紅（P2-4）、最上粒貼格頂觀感（P2-5）。
