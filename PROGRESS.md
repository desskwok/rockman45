# Rockman EXE 4.5 重製 — 開發進度（2026-12-03）

## 項目
`C:\Users\kwoky\Temp\rockman45\prototype\index.html` — 6×3 格對戰 prototype（單檔 vanilla JS，port 8000 http.server 行緊）
藍圖：`game_blueprint.md`（P0-P7 路線）；spec：`gameplay_spec.md`；新卡 brief：`prototype\brief-chips-batch2.md`（v2 已過金魚審）

## 進度總覽
- ✅ P0 前段：原 4 卡（Cannon/Wide/Bomb/Recovery）＋ log 對賬（Stage1+3 bad=0）
- ✅ P0 新 4 卡：**10 個 patch 全落地、測試全綠**（詳下）
- ✅ 挑刺 14 項 → **13 項修復全部落地＋驗證通過（2026-12-03 16:5x）**、2 項拒（12 視覺滯後一幀、13b 劍開局等前壓係設計）；node --check OK、CRLF 一致、diff 範圍乾淨；備份 `prototype\index.html.bak`（驗收後可刪）
- ✅ P1 存檔基建：**交貨（2026-12-03 17:5x）**——brief v2（金魚審 17 缺口全補）→ 實現 → 7 項驗收 → 獨立挑刺 8 問題（修 7 拒 1）→ 終驗 A5/5＋B9/9＋C 回歸全綠零 error。詳下「P1 記錄」
- ⬜ P2 組牌頁（36卡）→ P3 多對手 → P4 地圖事件 → P5 LLM 事件 → P6 任務強化對換 → P7 Pet 主頁

## 修復後驗證（rm45fix2 測試 2026-12-03）
- pv 8/8（homing 公式改敵行後照中）、deck 31、sword hit/miss、spread [0,1] 2發、shieldOn、shielded class、killPlayer 穿盾、clamp(99→5/2) 全 ✅
- **homing 相鄰案例 p(c2,r0)→e(c3,r1)：舊版 100% miss → 新版 "hit" 25傷** ✅（第1項修復核心驗證）
- barrier 重複：還卡＋取消 cd＋盾保持＋冇重複 shieldOn ✅（注意：card log 照出——test 唔好要求 0 log）
- gameOver 後 spread 殘彈結算：killEnemy 後 clearLog → 0 筆 hurtE ✅（第14項；killEnemy 自己會產 1 筆 hurtE，test 要計時點）
- blocked log `{dmg:0, blocked:true, absorbed:10}`、第二發穿盾 hp 990 ✅（第5項）
- 敵彈起點 enemy.c+0.5 生效（敵前壓 c3 後彈由 c3.5 出、9秒內兩發）✅（13a）
- 全段 window.__errs=0

## 已知 test 陷阱（補充）
- `__t` 冇 restart 鉤子 → 分段測試用 page.reload 重置（裝 error listener 要重裝）
- 敵人射擊週期較長（gauge 機制），blocked log 測試要等 ~9 秒唔係 3 秒

## 新 4 卡實現（已落地＋測試通過 2026-12-03）
| 卡 | kind | 行為 | 測試 |
|---|---|---|---|
| Wide Sword | melee | 即時斬30傷，範圍=面前1-2格×3行，cellHit() 驗敵格 | hit 30✅ 遠距 miss 零誤傷✅ |
| Spread | spread | 3發直彈各15傷，行=自己行±1夾邊去重(spreadRows)，kind:"shot" 嚴格同行 | r=0→[0,1] 2行2發✅ |
| Homing | homing | 追蹤彈25傷，行收斂 2.2行/s，p.c>=敵c-0.5 後持續驗行差<=0.75，飛到 COLS+1 先 miss | 相鄰案例 100%miss→hit ✅（挑刺修復後） |
| Barrier | shield | player.shield=true，hurtPlayer 擋第一擊（log blocked:true） | 擋99999 hp不變 盾消耗✅ |

基礎設施：CHIP_DEFS+4、buildDeck 36張（舊4×5+新4×4）、chipCells(type) 唯一真相（render 預覽共用）、__t.setHand/setPos/shield 測試鉤子、enemyAI 30%/tick 前壓（min c=3）、restart shield:false。

## 測試環境（重要，防止重踩）
- `ego-browser nodejs <<'EOF'`（taskSpace("名")、page.goto localhost:8000、`task.finish({ keep: "all" })` 先唔會炸）
- log 欄位：**`x.type`**（係 "card"/"sword"/"hurtE"…），**`x.t` 係 performance.now 時間戳**——用 x.t 判斷會全部假陰性（已中過一次）
- 出招 CD：`chipUntil` 600ms——**連續 fire 之間要等 700ms**，否則第二發靜靜 return 連 card log 都冇（已中過一次）
- 出招=click chip 兩次（第一揀、第二出）；setHand 後 selected=-1
- 8 種卡 pv 對賬：test 端獨立寫 pvCells() 公式 vs DOM .cell.pv（dataset.r/c），8/8 true
- 零 error：window error listener 記入 window.__errs

## 挑刺結果（deleg_bf898aeb，14 項）＋判定
### 13 項（**全部已修＋驗證 2026-12-03 16:5x**，方案留檔）
1. Homing 必 miss（命中窗只喺 c 重疊一幀、行差 0.25 太苛、removeProj 飛過即殺）★最重
2. Spread/Homing 彈無 CSS 樣式→透明睇唔到
3. restart 唔清 booms（上局高亮帶入新局）
4. killPlayer 被 shield 攔→測試鉤子死唔去
5. blocked hurtP 帶 dmg:99999 但 hp 唔變→Σdmg 對賬爆
6. setHand 唔清 chipUntil→測試連招被 600ms CD 吞
7. setPos/setHand 無驗證→r=3/c 非法→render TypeError→rAF 鏈斷遊戲永久凍結
8. Barrier 重複施放白食卡（shield 已 true 照食 cd 照出）
9. Shield 冇持久視覺（fx 0.5s 後無跡、HUD 無顯示）
10. Homing pv 誤導（只顯示自己行，實際追敵行）；Barreir pv=自己格（呢個係 brief 定義，保留）
11. shotMissRow：spread 出嘅冇 kind 欄、同 cannon miss 分唔開
13a. 敵彈起點恆 COLS-0.2=5.8，敵人前壓到 c=3 時子彈由遠處飛出（錯位）→ 改 enemy.c+0.5
14. gameOver 後 stepProjs 仍結算餘下彈（贏咗後 log 仲有傷害）

### 拒 2 項
12. Homing 視覺慢 16ms 一幀 — 太輕微，唔值改動
13b. 開局劍（敵 c=5、劍最遠 c=4）必 miss — 設計：近戰要等敵人前壓（~2.4s），原作感；敵人前壓機制已做

## 修復方案（13 項，逐項「位置＋改法」）
1. stepProjs homing 分支重寫：rate 1.8→2.2；命中窗改「p.c >= enemy.c-0.5 後持續驗」行差<=0.75 命中；飛過後唔即殺，p.c > COLS+1 先 shotMiss 殺彈
2. CSS 加：`.proj.spread{background:#9ef0ff;box-shadow:0 0 6px #9ef0ff}`、`.proj.homing{background:#ff5fd0;box-shadow:0 0 8px #ff5fd0}`
3. restart 入面 `projs.length=0;` 旁加 `booms.length = 0;`
4. __t.killPlayer：`function(){ player.shield = false; hurtPlayer(99999); }`
5. hurtPlayer blocked 筆改：`{ dmg: 0, absorbed: dmg, blocked: true, hp: player.hp, ... }`（對賬 Σdmg 直接加得）
6. __t.setHand 加 `chipUntil = 0;`
7. setPos：c/r 用 `Math.max(0, Math.min(COLS-1, c|0))` clamp；setHand：`if (CHIP_DEFS[arr[i]])` 先放入
8. fireSelected shield 分支：`if (player.shield) { hand[selected] = type; chipUntil = 0; fx("Shield up!",...) } else { shield=true; fx; glogEv shieldOn }`（已食嘅卡還返、CD 取消）
9. render：`n.className = "navi player" + (player.shield ? " shielded" : "")`（navi 每幀重設自動清）+ CSS `.navi.player.shielded{box-shadow:0 0 0 2px #6ec1ff,0 0 10px #6ec1ff}`
10. chipCells：homing 拆出獨立分支 `for cc: out.push({r: enemy.r, c: cc})`（預覽=追去敵行）；cannon 留自己行
11. stepProjs generic shotMissRow log 加 `kind: p.kind`（spread="shot"、cannon="cannon"）
13a. enemyFire spawn `c: COLS - 0.2` → `c: enemy.c + 0.5`
14. stepProjs for loop 開頭加 `if (gameOver) break;`

## 下一步
1. P2 組牌頁（36 卡 deck builder——讀存檔 collection.deck，組完 saveGame；藍圖話「組牌先入場」）
2. P3 多對手（每對手獨立 data 結構）
3. P4 地圖事件（10 系統入口）

## 關鍵檔案
- 遊戲：`prototype\index.html`（~29,440 bytes，CRLF）
- 藍圖：`game_blueprint.md`；brief：`prototype\brief-chips-batch2.md`
- 挑刺 transcript：`C:\Users\kwoky\AppData\Local\hermes\cache\delegation\live\deleg_bf898aeb\task-0.log`
- URL：localhost:8000 / 100.89.117.76:8000（tailscale）；log key `rm45log`、存檔 key `rm45save`

## P1 記錄（存檔基建 2026-12-03 交貨）
- Schema：key `rm45save`，SAVE_V=1，section：profile/collection{owned,deck}/navi{active,roster}/progress{map,quests,rewards}/tournament/economy{zenny,shards}；型別全定死喺 brief-save-infra.md（v2）
- 流程：brief v2 →（金魚審 17 缺口全補）→ delegate 實現 → 7 項驗收 → 獨立挑刺 8 問題 → 修 7 拒 1 → 終驗全綠
- 挑刺 8 修 7：①__proto__ 原型污染 ②舊檔 v 未 stamp ③v>SAVE_V 被舊骨架靜默覆蓋（改原樣照讀）④標量冇型別驗證 ⑤saveGame 唔驗參 ⑥無參 __t.save() 會 wipe 進度（改 touch=loadGame 再 save）⑦frozen 物件假報失敗（改 clone 再 stamp updated）。拒 1：roster 動態新成員冇補欄（P7 加角色時帶齊欄，唔加特判）
- 終驗：A 5/5（型別表/殘缺補齊/壞 JSON/reset/save 失敗契約）＋B 9/9（__proto__ 頂層+嵌套、字串 v、v=0 stamp、v=99 forward 原樣、標量型別、save 驗參、無參 touch 保留 zenny+created、frozen 可存）＋C 回歸（pv 8/8、sword、barrier、零 __errs）
- 已知語意（brief v2 同步）：loadGame 純讀唔回寫；v===SAVE_V 仍 merge 補缺欄（同版本殘缺檔要補）；v>SAVE_V 原樣 return 唔 merge；saveGame 非 plain object → false；boot 唔 call loadGame（P2 先接）
- test 新陷阱：`__t.save()` 無參=touch（保留 created/進度，只更新 updated）；poke fixture 後 loadGame 唔會回寫（fixture 穩定）
- 備份：prototype\index.html.bak（P0 時期，驗收後可刪）

## P2 組牌頁（2026-12-03 完成 ✅）
- 交付：prototype index.html 856→1169 行；#deckview z-100 全屏、touchbar「組牌」鈕、DECK_SIZE=36
- 流程：brief v2（金魚17缺口全收）→ 實現 → 挑刺10修（假pause frame停/P1 deck=[] migration三段/超額雙層防/corrupt提示/ownedMap cache）→ 真browser驗收全綠
- 驗收：首開36、邊界33/36紅字disabled、儲存reload保留、homing4上限、pause frozen+AI resume、鍵盤封、壞deck唔炸、儲存失敗紅字、未儲存丟草稿、migration deck=[]→36寫入、realPause 3秒零推進
- 設計保留：返回必restart（brief寫明）；fallback=36（brief算術錯4×4=16被實現子AI捉到）
- 驗收工具：ego-browser round-01~05（Temp\rockman45\ego\）

## P3 多對手（2026-12-03 完成 ✅）
- 交付：index.html 1169→1424 行；OPPONENTS 4 Boss（Met/GutsMan/QuickMan/ShadowMan：hp/速度/aim random|playerRow/傷害/外觀色）＋#oppview 揀手頁＋順序解鎖＋overlay「下一個/再戰」
- 流程：偵察→brief v1→金魚17缺口→v2實現→挑刺13問題→12修（連擊guard/返回resumeBattle唔洗新局/saveGame guard/解鎖全鏈校驗/--e2配色/Enter放行）→真browser 13/13 PASS×3
- 關鍵：存檔 progress.opponents（v保持1、mergeSave自動補、boot落盤）；resumeBattle=對戰中返回唔重開；enemy.def引用OPPONENTS只讀；__t 加 oppCurrent/setOpp/forceFire/onerror __errs
- 挑刺保留：ENEMY_MAX 死碼（常數檔頭慣例）
- 驗收：ego round-06（13項：migration/fallback/4卡鎖/met/guts1400/aim行為/overlay/cleared落盤/下一個/隔離/回歸/連擊/resume）

## 對戰三項修復（2026-12-04 完成 ✅，主人回報）
- 三項：barrier 冇護盾視覺／集氣冇視覺＋射程去唔到最尾格／普通射擊冇咗
- 交付：index.html 1424→1458 行；兩級 Buster 回歸（普通射 10 傷 cd700／1.5s 自動集氣 40 傷）＋#charge-tip＋格金色 pulse；barrier 雙層光罩（navi 環＋cell inset）；判定收窄 -0.5→-0.35 五處（彈飛入格先爆）
- 流程：偵察實測→brief v1→金魚 12 缺口→v2 實現→挑刺 11 問題→10 修（L2 接受）→round-07 新寫 6 項＋round-06 回歸 13 項
- 驗收：round-07 6/6（連跑×2）＋round-06 13/13；node OK、bare LF 0
- 重點修：charge pulse 被 !important 蓋（pv 改 outline）、暫停免費充能（pauseAt/shiftCharge）、e.repeat、fireBuster deckOpen 守衛、免每幀全掃（lastCC/lastSC）

## P4 世界地圖＋事件＋獎勵（2026-12-04 完成 ✅）
- 藍圖 L27；index.html 1458→1891 行；只改 prototype/index.html
- 交付：#mapview modal（z100）＋6 節點線性地圖＋6 預製事件（choices/eff z+s+hp）＋economy（zenny/shards/rewards 上限 50）＋progress.hp 持久帶傷（輸咗滿血重試）＋touchbar 第 6 粒「地圖」＋battle/boss 節點連動 oppview（mapBattleNode 記錄先推進）＋n6→"done" 終態＋__t 四鉤（mapCurrent/setMap/grantEco/setEvent）
- 流程：偵察→brief v1→金魚 15 缺口→v2 實現→round-08 真 browser 13/13×2→挑刺 12 問題→11 修→round-06/07/08 全綠（13/13＋6/6＋13/13）
- 重點修：勝利亂推進（mapBattleNode）、1HP 卡死（lose 滿血）、pauseAt 覆寫（markPause）、restart reroll 事件、戰鬥中開地圖刷、事件卡軟鎖、hp 型別
- 文件：brief-p4-map.md、ego/round-08.mjs

## P8 比賽制＋精簡 touchbar＋12 對手（2026-12-04 完成 ✅）
- 藍圖 P8；index.html 2573→3055 行；brief-p8-tournament.md（v3，金魚兩輪審：v2 28 缺口全補）
- 交付：①touchbar 7→3 粒（⚡/Buster/♻，syncTouchbar() 非戰鬥隱藏＋四入口 battleActive guard＋testForceView 逃生門）②三級比賽制 TOURNEY_ROUTES/META（🥉met→quick→guts / 🥈fire→aqua→wood→elec / 🥈→ice→star→wind→shadow→Forte Boss），逐場解鎖、場勝獎＋大獎每級一次、棄賽路徑、tournament migration（level 白名單＋route id 真實性驗證）③12 對手：8 新（fire/aqua/wood/elec/ice/star/wind/forte）＋2 升級（guts 前壓猛、shadow 隱身）＋2 保留，全部 skillFx 實裝（tourneyOnly 只經比賽出場，唔入自由對戰清單）
- 流程：brief v3 → 第一單 A+B+C+E1-3（撞上限兩次接力）→ Section D（撞上限兩次接力＋1 單修 star）→ 挑刺 v2 9 問題 → 修 8 拒 1（棄賽刷 Z＝已知設計）→ 砂糖親驗五份全綠
- 驗收（實跑）：round-06 13/13、07 6/6、08 13/13、09 13/13、**round-10 新建 21/21**；node --check OK、0 bare LF、全 CRLF
- 重點：round-09 helper 斷鏈（shopUI）＋round-08 guard 假 FAIL 由 setup fallback 修（__t.openX(true) test-only force）；star 隕石根因＝RAF frame 代打（加 manualSkillTick 旗標，restart 清位）；挑刺修：restart 清旗標/結算清 tourneyMatch/比賽頁互斥/大獎 ecoVal/完成清 active/migration 白名單/ov-next filter tourneyOnly
- 已知：round-07 偶發 exit 1（既有 flaky race，L89 .navi.player null），非 P8 回歸
- 文件：brief-p8-tournament.md、ego/round-10.mjs、挑刺 transcript deleg_83a44be1


## 2026-12-06 批E 風格統一＋動態背景（P10?）
- 地圖直轉 bug fix：dropMapForNav（battleActive 守衛）＋重複 var mvEl 刪除，安全網 7 支全綠，挑刺 9 條 0 HIGH。
- 批E：①tournamentview .hv-btn、②dv/ov/mp/sh 四導航鈕 canonical 八項一致、③mp-node clip+inset陰影（sh-row/ov-card 走角括號 fallback）、④全站 button font-family、⑤戰鬥畫面統一（#appbar cyan 語意 + touchbar !important 反制，保留出招藍/Custom金）。挑刺 3 MED 已修（clip 裁走 outer glow → filter: drop-shadow；戰鬥面板補 Chakra 字體）；mp-node.cur 邊色還原 #ffd94a。
- 動態背景：brief-bg-canvas-20261205.md 已批＋實裝（純加 274 行：canvas 雙層、A/B/靜態/粒子/雨字、15fps 時間閘、visibilitychange 停開、rm45bg localStorage try-catch）。挑刺 0 HIGH 唔阻交貨；安全網 8 項全綠（run4 有效 72/72、chk 15/15+4/4+11/11+8/8、railfit 3/4 預期、bg_check 13/13）。終驗待主人手機（iOS fixed 層 + A/B 切換觀感）。
- 硬知識入檔：prototype/_ops_notes.md（build 流程/CRLF/CDP 9222/已知 flake/clip 吃 glow）。
- 最終 sha 8d7d841f…，bytes 217,544，BOM True bareLF 0，keyframes 6（零 headroom，再加動畫要先合併）。

## 2026-12-06 藍圖三項（主人指示「記入 plan 先」）

1. **角色全部獨立樣** — 總數 13（敵方 12：Met/GutsMan/QuickMan/ShadowMan/FireMan/AquaMan/WoodMan/ElecMan/IceMan/StarMan/WindMan/Forte ＋ 主角 1）。現況 12 隻共用同一套 CSS 身體、只有 `color` 換色（`enemy-*` 專屬類＝0）。做法：主人圖生圖逐隻出圖（提示語由砂糖出，附色值/技能/原型）→ per-id PNG 入 battleview。狀態：未開工。
2. **晶片要有卡圖** — CHIP_DEFS 8 隻（cannon/wide/bomb/recover/widesword/spread/homing/barrier）要配卡圖（組牌頁＋預覽用）。狀態：未開工。
3. **戰鬥特效唔夠靚（升級）** — 方向：主力維持 CSS（元素<10 最順），大爆炸粒子先開專屬細 canvas；⚠️ `@keyframes` 已 6/6 零 headroom，加動畫前要先合併。狀態：未開工。

相關進行中：戰鬥頁「撤退」掣 deleg_ef8d8f9a（2026-12-06）

