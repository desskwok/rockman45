# P3 多對手 — brief v2（金魚 17 缺口全修，2026-12-03）

【檔案】C:\Users\kwoky\Temp\rockman45\prototype\index.html（1169 行、vanilla JS、IIFE "use strict"、CRLF）

【目標】對手角色庫（4 個 Boss：外觀／AI 參數／開火模式差異）＋揀對手畫面＋贏咗解鎖下一個。AI 參數差異即技能，唔做花哨 Boss 技能。

【偵察事實（行號照改）】
- enemy 只 {c,r,hp}（L738）；ENEMY_MAX=1000（L200）；PLAYER_MAX 同行
- setInterval：playerAI,500 / enemyAI,800 / enemyFire,1600（L751-753）
- enemyAI 前壓 `Math.random()<0.3`（L572）；enemyFire 目標行 `Math.floor(Math.random()*ROWS)`（L578）、dmg:10（L579）；PROJ_SPEED 5.5（L204）
- 外觀：render className 覆寫（L365）、CSS .navi.enemy（L43）、--e（L14）
- HP 區：label span「敵方 HP」L144（無 id）、#e-hp-text L387、#p-hp-fill L388（**玩家，唔准郁**）、#e-hp-fill L389、#hp-bottom L390-391 亦用 ENEMY_MAX
- restart() L729-759 無參數；呼叫 3 處：L772 R、L984 closeDeck、L1164 boot
- endGame L512-518 零結算；overlay L176-179 無按鈕；#overlay z20、touchbar z99
- **loadGame L1096-1105：v===SAVE_V 一樣行 mergeSave（L1105）**——nested dict 會自動補（L1075-1083 遞歸）→ 舊檔 `progress.opponents` 記憶體已補，**唔使手動補**；但 loadGame 純讀唔回寫（L1087）
- keydown 隔離只擋 deckOpen（L762）
- 檔案無 window.onerror／__errs

【設計（寫死）】
1. OPPONENTS 常數（ENEMY_MAX 附近），**唔准 mutate**：
   { id:"met", name:"Met", color:"#ff4d5e", hp:800, moveMs:900, fireMs:1800, pushRate:0.2, aim:"random", dmg:10, skill:"" }
   { id:"guts", name:"GutsMan", color:"#ff9c40", hp:1400, moveMs:1100, fireMs:2000, pushRate:0.35, aim:"playerRow", dmg:16, skill:"前壓猛" }
   { id:"quick", name:"QuickMan", color:"#4da3ff", hp:1000, moveMs:500, fireMs:1000, pushRate:0.1, aim:"random", dmg:8, skill:"快" }
   { id:"shadow", name:"ShadowMan", color:"#a06bff", hp:1200, moveMs:700, fireMs:1400, pushRate:0.3, aim:"playerRow", dmg:14, skill:"瞄行" }
   （aim:"playerRow"＝敵彈目標行=player.r；"random"＝現狀 Math.random()*ROWS。數值唔准改）
2. 存檔：defaultSave（L1050-1054 progress 區）加 `opponents:{ current:"met", cleared:[] }`。**落盤**：boot 喺 ensureDeck 之後加一次——`try { var raw = JSON.parse(localStorage.getItem(SAVE_KEY)); if (raw && !raw.progress?.opponents) { saveGame(loadGame()); } } catch (e) {}`（loadGame 已 mergeSave 補記憶體，saveGame 寫全套；corrupt 檔 catch 吞咗唔寫）。SAVE_V 保持 1。
3. 校驗（防 boot 死）：restart() 入面 `var oppDef = OPPONENTS.filter(function(o){ return o.id === (loadGame().progress.opponents || {}).current; })[0] || OPPONENTS[0];`（手改檔 id 錯 → fallback Met）。**所有 def 取用一律經 `enemy.def`（restart 時 `enemy = {..., def: oppDef}` 引用，只讀）**——enemyAI 入面寫 `enemy.def.pushRate`（唔係裸 `def.pushRate`，函數作用域冇 def）；enemyFire 寫 `enemy.def.dmg`、`enemy.def.aim`。
4. restart() 改（其餘簽名/呼叫點唔郁）：
   - L738：`enemy = { c:5, r:1, hp:oppDef.hp, maxHp:oppDef.hp, def:oppDef }`
   - L752：`setInterval(enemyAI, oppDef.moveMs)`；L753：`setInterval(enemyFire, oppDef.fireMs)`
   - HP label：restart 內一次性 `document.getElementById("e-hp-label").textContent = oppDef.name;`（HTML L144 span 加 id）
   - 分母：L387 `e-hp-text` 用 `enemy.maxHp`；L389 `e-hp-fill` 用 `enemy.maxHp`；L390-391 `#hp-bottom` 敵方數用 `enemy.maxHp`。**L388 p-hp-fill 玩家嗰行一字唔郁。**
5. AI/開火改動：
   - L572 前壓率 → `enemy.def.pushRate`
   - L578 目標行：`var tgt = enemy.def.aim === "playerRow" ? player.r : Math.floor(Math.random()*ROWS);`（spawn 位置 L579 由 enemy.c+0.5 出發唔變——只有行變）
   - L579 `dmg: enemy.def.dmg`
6. #oppview（跟 #deckview 慣例：fixed inset:0 z-100、.open=display:block、CSS L104-133 同款變量）：
   - touchbar 第 5 粒 `mkBtn("對手", openOpp)`（5 粒 flex:1 照分）
   - 頁面：4 卡（名＋色 dot＋hp/速度/開火＋skill 標籤＋已通關 ✓）；**解鎖規則：OPPONENTS[0] 永解鎖，index i 要 `cleared` 含 OPPONENTS[i-1].id**；鎖卡加 .locked（灰、click 無效）；選中 .sel 金 #ffd94a 高亮
   - 底部：「上場」（enabled 當選中且解鎖）＋「返回」
   - openOpp：`if (oppOpen) return;`（重入 guard）＋ `oppOpen=true;` ＋ `clearTimers()` pause ＋ 渲染
   - 「上場」：`var s = loadGame(); s.progress.opponents.current = picked; saveGame(s); closeOpp();`（**saveGame 先**，restart 才讀到新值）；closeOpp＝`oppOpen=false; renderOpp 關; restart();`
   - 「返回」：唔改 current，closeOpp（restart 用返舊對手）
   - keydown L762 改 `if (deckOpen || oppOpen) return;`（R/1-5/X/Z/C 全封）
   - oppview 期間 frame 停：L716 `if (!gameOver && !deckOpen)` 加 `&& !oppOpen`（stepProjs 唔推進）
7. 結算（endGame 即時讀寫，防舊物件蓋檔）：`endGame("win")` 內加——
   `var s = loadGame(); var c = s.progress.opponents.cleared; if (c.indexOf(enemy.def.id) < 0) { c.push(enemy.def.id); saveGame(s); }`
8. overlay 按鈕（endGame 期間先顯示）：
   - HTML #overlay-text 下加兩個 `<button id="ov-next">下一個對手</button><button id="ov-again">再戰</button>`（CSS 跟 mkBtn 慣例、display:none default）
   - **只 win 且 `OPPONENTS[idx+1]` 存在**先 show ov-next（idx=findIndex current）；「再戰」win/lose 都 show
   - ov-again click → `restart()`；ov-next click → `var s=loadGame(); s.progress.opponents.current=OPPONENTS[idx+1].id; saveGame(s); restart();`
   - **防 touchbar 蓋**：endGame 內 `document.getElementById("touchbar").style.pointerEvents="none";`、restart() 內恢復 `""`（touchbar z99 喺 overlay 上——gameOver 期間本來冇用）
9. debug __t（L1133-1160）加：
   - `state().e` 加 `maxHp`、`defId: enemy.def.id`
   - `oppCurrent()`：讀存檔 current
   - `setOpp(id)`：`var s=loadGame(); s.progress.opponents.current=id; saveGame(s); restart();`（id 冇校驗——測試鉤，錯 id 由 restart fallback Met）
   - `forceFire(row)`：即刻 spawn 一枚敵彈（dmg 0 測試彈、行=row）供 aim 驗證
10. window.onerror 鉤（IIFE 內 boot 區）：`window.onerror = function(){ window.__errs = (window.__errs||0)+1; };`（驗收用——現檔案冇）

【限制】
- 唔准改：frame 主邏輯（除 #6 嗰個 && !oppOpen）、stepProjs 其他、fireSelected、renderHand、buildDeck、組牌頁 #deckview 行為、log（glogEv/rm45log）、存檔既有 key、SAVE_V（保持 1）、L388 玩家 HP 行
- 行尾 CRLF；IIFE 內；跟現有 var/函數風格

【成功點驗（交貨前必過）】
1. P1 舊檔（v1 冇 opponents 欄）→ boot → 記憶體 `load().progress.opponents={current:"met",cleared:[]}`，且 localStorage 落盤有呢欄
2. 手改 current="xyz" → reload → boot 唔死（fallback Met）、__errs=0
3. 揀對手頁：4 卡、met 解鎖其餘鎖（locked click 冇反應）、選 guts 高亮
4. 上場 guts：state().e.maxHp=1400、defId="guts"、HP label 讀 GutsMan、#hp-bottom 分母 1400、外觀橙
5. setPos 玩家行 r=2 → forceFire() → 彈 spawn 行=2（aim=playerRow 對手）；切 quick（aim random）forceFire 不跟行
6. killEnemy → overlay 出「下一個」＋「再戰」、cleared 加 met 且落盤、touchbar pointerEvents=none
7. 撳「下一個」→ current=guts、restart 生效（defId=guts）；lose 時只有「再戰」
8. oppview 開住撳 R/1/X → 全無反應（隔離）；返回後 restart 用存檔 current
9. setOpp("shadow") → oppCurrent()="shadow" 且 restart 後 defId="shadow"
10. 回歸：組牌頁照常、pv 8/8、deck 36、window.onerror __errs=undefined（零 error）
