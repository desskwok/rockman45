# 戰鬥三項修復 — brief v2（2026-12-04，金魚 12 缺口全修）

【檔案】C:\Users\kwoky\Temp\rockman45\prototype\index.html（1424 行、vanilla JS、IIFE "use strict"、CRLF）

【主人三項回報】① barrier 無護盾顯示效果 ② 集氣攻擊冇集氣效果顯示＋射程去唔到最尾格 ③ 冇咗普通射擊

【金魚 12 缺口 → 本版修法】
1. **render 唔清 cell class**（L411-437 只 add 唔 remove）：render 開頭（L422 `burning` remove 附近）加每幀 `document.querySelectorAll(".cell.charge,.cell.shielded").forEach(el=>el.classList.remove("charge","shielded"))`——之後 L437 等 add 先生效、舊格自然消失。
2. **shielded 視覺已存在但太弱**（L44 `.navi.player.shielded` 2px 環、L417 每幀套——主人睇唔到）：**加強雙層**——L44 改 `.navi.player.shielded { box-shadow: 0 0 0 3px #6ec1ff, 0 0 18px #6ec1ff, inset 0 0 10px #6ec1ff; }`；**加** `.cell.shielded { box-shadow: inset 0 0 14px #6ec1ff; border-color:#6ec1ff !important; }`（render L437 同款加 cell add——cell.className 唔重設所以靠 #1 每幀清）。兩層光罩（棋子＋格）主人實見到。
3. **box-shadow 衝突**：`.cell.pv`（卡預覽）加 `!important`（揀牌預覽優先）；`.cell.charge` 現有 chgPulse 照舊（同 pv 撞時 pv 贏——接受，揀牌時先緊要）。
4. **chargeStart 語義**：**寫死 `BUSTER_CD = 700`**（普通射冷卻）＋ `CHARGE_MS = 1500`（充能）；restart L833 區加 `chargeStart = Date.now();`（**開局開始充能、唔係即滿**——開局第一撳=10 傷，1.5s 後=40）。0 唔再當「已滿」——判斷永遠 `Date.now() - chargeStart >= CHARGE_MS`（chargeStart>0 前提喺 restart 保證）。
5. **fireBuster 次序**：**先判斷後 reset**——`var ready = (Date.now() - chargeStart >= CHARGE_MS); var dmg = ready ? 40 : 10; ... spawnProj(...dmg, ready ? "buster charged" : "buster"...) ; glogEv(...kind: ready?"charged":"normal"...); busterUntil = Date.now() + BUSTER_CD; chargeStart = Date.now();`（fx 只 ready 時「集氣!」、normal 時細字「射擊」）。
6. **chargeOn 廢**：L248 刪 `chargeOn`（L437 改用第 7 條條件）；render L437 改 `if (Date.now() - chargeStart < CHARGE_MS) cells[player.r][player.c].classList.add("charge");`。
7. **兩級 UI**：renderStatus L479-480「Buster 就緒」→ `busterUntil<now ? "Buster 就緒" : "Buster 冷卻中"`；**新 `#charge-tip`**（`.status` 區尾加 `<div id="charge-tip"></div>`）——renderStatus 內更新：充能中 `「⚡充能中…」`、滿 `「⚡集氣完成（Z=40 傷）」`；fireBuster 尾 call `renderStatus()`（即時反饋）。
8. **log/鉤**：buster event 加 `kind`（命中 dmg 照 hurtE L541 有）；**__t 加**：`fireBuster()`（直接 call——確定性驗兩級）、`state()` 加 `shield`（player.shield）同 `chargeReady`（boolean）欄。
9. **round-06 冇 buster 覆蓋**：驗收加新 round-07.mjs（三項專驗）——唔改 round-06。
10. **判定收窄**：L766 else 分支（cannon/shot/buster 共用）`enemy.c - 0.5` → `enemy.c - 0.35`；**wide L742 一齊收窄** `enemy.c - 0.5` → `enemy.c - 0.35`（金魚：wide 4.28 更早爆——取消 v1「唔郁 wide」）；homing L758 `-0.5` → `-0.35`；敵側 L774 `player.c - 0.5` → `player.c - 0.35`（對稱）。收窄後彈心要飛入敵格 0.15 先中——**敵格 5：彈心 ≥4.65（格 5 內）→ 視覺彈入格 5 先爆** ✅。出界 6.5、速度不變。
11. **敵側收窄時序**：延後 ~0.03s——round-06 forceFire 驗 spawn 行為唔係 hurt 時序——安全。
12. **charge-tip 位置/時機統一**：`.status` 區尾（L186-200 內）`<div id="charge-tip">`；**只由 renderStatus 更新**（每幀）＋fireBuster call renderStatus——冇並列矛盾。

【help 文案】L203-204 改：`Z/Buster：普通射擊 10 傷（0.7s 冷卻）｜1.5 秒自動集氣 → 40 傷大彈`；L204「Buster 鈕＝集氣炮」同步改。

【唔准改】frame 主邏輯、stepProjs 除上述判定、fireSelected、renderHand、buildDeck、#deckview/#oppview、log 既有欄、存檔 key、SAVE_V、OPPONENTS、L439 p-hp-fill、wide/targetC bomb 邏輯（只收窄 wide 判定）。

【成功點驗】（round-07.mjs 新寫；真 browser）
1. **兩級傷害**：`__t.fireBuster()` 開局（chargeStart=Date.now() restart 後 <1.5s）→ hurtE dmg=**10**；等 1.5s 後再 fire → dmg=**40**＋log kind=charged
2. **充能視覺**：射後 `#charge-tip`「⚡充能中…」＋玩家格 `.charge` 金色；1.5s 後 tip「⚡集氣完成」、格金色消失
3. **shielded 視覺**：`__t.shield()` → `.navi.player.shielded` 藍環＋`.cell.shielded` 格光罩同時在；shield=false → 兩者即時消失（每幀清生效）
4. **射程**：敵 c=5 行啱（setPos 同行）→ 彈心飛入格 5 先爆（hurtE 有 dmg＋爆點 fx 喺格 5）；行唔啱 → tail 飛到底（現狀）
5. help 文案、#charge-tip 更新時機
6. **回歸**：round-06 13 項重跑全 PASS
7. 零 console error（__errs=0）
