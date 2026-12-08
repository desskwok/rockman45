=== 挑刺對象：rockman45 spread 塌線修復（只讀審查，唔准改生產檔）===
改動一（生產檔 C:/Users/kwoky/Temp/rockman45/prototype/src/game.js 行508，spawnProj 內）：
舊： if (_m) { var _q0 = cellXY(o.c, o.r); o.ax = _m.mx - _q0.x; o.ay = _m.my - _q0.y; }
新： if (_m) { var _q0 = cellXY(o.c, o.r); var _qp = cellXY(player.c, player.r); o.ax = _m.mx - _q0.x; o.ay = _m.my - _qp.y; }   // P1-1 fix：ay 基準＝玩家行（唔係彈自己行），防 spread 多行塌成一條線
背景：ax 基準用彈自己格（原設計），ay 之前都用彈自己格；實測發現 spread 3 行嘅 ay 偏移互相抵消行距，令 3 粒散彈喺畫面塌成一條線。今次只改 ay 基準為玩家格（spawn 時算一次 offset 存彈身 o.ax/o.ay，每幀用）。敵彈唔入呢個分支（o.side!==p）。

改動二（測試檔 C:/Users/kwoky/Temp/rockman45/ego/_muzzle_probe.mjs）：
(a) 原 one(c,r) 改名 once(c,r)，新增 one() 包 3 次重試（每次隔 800ms），3 次都冇新彈回 {err:"no proj after 3 tries"}。
(b) 新增 spread 段：setHand(['spread','spread','spread'])、setPos player c1 r1、keydown '1' 揀卡、keydown 'x' 發射，80ms 往後讀 .proj.spread 嘅 style.top，回 {n, tops, uniq}；uniq = top 保留 2 位小數嘅去底數。
(c) out 加 spread 欄；末尾 GATE：flight 有冇一幀冇 err 且 xs 三幀遞增、spread n>=3 且 uniq==3，任一唔達 → console.error GATE FAIL + exit(1)，否則 exit(0)。

【背景資料】之前獨立挑刺報告喺 C:/Users/kwoky/Temp/rockman45/_critique_muzzlev4_report.md（審 v4 改動，可對照）。build gate=OK three_way=True（270,603B, sha 0b0ce484ee9f431d）。安全網＝ego/run4.py（round-06~11）＋chk-btn.mjs＋chk-home.mjs，探針＝_muzzle_probe.mjs，伺服器 http://localhost:8000/ 已行緊。驗證結果你自己跑一次攞，唔好信任何人嘅 pass 數。

【你要交】逐項「邊一行＋乜情況會出事＋點重現」，分 P0/P1/P2，繁體中文，寫到 C:/Users/kwoky/Temp/rockman45/_critique_spreadfix_report.md。重點方向（唔限於）：ay 基準改動對單行彈/buster/其他玩家彈種（非 spread）有冇副作用；玩家移動後彈身上殘留舊 offset 嘅影響；探針 GATE 會唔會空綠燈或假綠燈；探針有冇污染生產狀態。可以跑只讀測試，禁止改任何生產檔。