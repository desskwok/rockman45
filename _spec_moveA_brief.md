# Brief v2 — 走位升級 A（rockman45 playerAI 加權）〔已修：金魚 4 條全收〕

**目標**：`playerAI()`（prototype/src/game.js L1580）改為分級挑選：碰撞只認行 → 威脅按行計（只計 `side==="e"` 敵彈，前瞻 1.2s，涵蓋 spd0.5 慢彈），每候選格按候選 c 計抵達時刻；挑選次序：①安全行（1.2s 內冇敵彈會入 hit 帶）優先 ②戰術調整（敵前壓 enemy.c≤4 → 池內優先退後 c 更細；手有 wide/cannon → 池內優先 r===enemy.r；兩者都冇 → 池內均勻隨機）③冇安全行 → 揀「最早被撞時間最遲」嗰批 → 均勻隨機。同行必避分支維持每 tick 必郁豁免，但 up/down 兩個選項改為優先安全行（其餘同上：都危險就揀最遲被撞）。

**限制**：唔改 500ms interval；唔改 30%×spd 行動率閘（加權只喺擲骰過咗先計）；唔改子彈/傷害/敵 AI/render；唔准入敵人格；編碼保持現況（實測 CRLF、冇 BOM，唔強加）；hitstop／背景 tab 下 timer 照跑但彈凍結 → 預測會保守多避，接受。改完 `node --check` 必須過。

**唔做咩**：唔掂 B（自動普攻/集氣）同 C（彈速）、唔改 spdMul/冰緩/麻痺語義、唔改敵人 AI 前壓機率、唔加新檔（探針放 ego/）、唔改 UI。

**成功點驗**：安全網全綠（run4 72＋chk-btn＋chk-home＋node --check＋build gate OK）；兩枝情境探針：(a) 金魚 P0 重現——spd0.5 慢彈（約 1.09s 到）向玩家行飛緊，AI 喺彈到達前至少 1 個 tick 已離開該行；(b) 有安全行樣本 ≥10 時避開率 >70%，冇威脅時四方向都有被選（近似隨機）。

## 金魚判斷記錄（逐項）
1. 行碰撞→行評分：接受（改 brief 目標）｜projsInfo 冇 c → 探針唔用 projsInfo，AI 內部直接讀 `projs` closure：接受｜hitstop 保守：接受（寫入限制）｜三連發/全行彈：接受（逐粒 r 計＋8 粒全行 → fallback 必需）｜冇 BOM：接受（改「保持現況」）
2. 隨機 vs 前壓矛盾：接受 → 戰術只喺安全池內生效，其餘均勻抽｜前瞻=決策期：接受 → 前瞻 1.2s 而非 500ms（亦防 timer 遲tick）｜全行覆蓋機率 0：接受 → fallback「最遲被撞」寫明
3. 慢彈窗口外 P0：接受 → 1.2s 前瞻＋探針 (a) 重現｜漏同行分支：接受 → 同行必避 up/down 都做安全優先
4. 更簡單行掃法：接受（本 brief 即行-based，唔做逐格分數）｜驗收改中彈/HP：部分接受 → 探針 (a)(b) 具體化，60s 對局 A/B 留 optional


## v3 附記（挑刺 P1 修，2026-12-08）
- 挑刺發現 ①避彈必郁／②對行／③同行必避三者內在衝突：對咗行下一 tick 必被拉走 → cannon/集氣企唔穩。
- 修法：同行必避加持槍例外 —— 手上有 wide/cannon 且現位 1.2s 內冇威脅 → 企穩最多 3 tick（1.5s，≥ autoFire 700ms 節拍）；彈一入窗口例外自動失效照舊必郁。屬 AI 策略層，唔係遊戲規則。
- ③由「無條件必郁」改為「無威脅時必郁、持槍對行時限 3 tick」；A1 探針補 setHand 清空（防 random 手牌誤觸）、新增 A3 持槍企穩驗證。
- P2×4 記錄不修：退後優先蓋過對行（規格次序本來如此）、horizon 邊界近似、__t.pickMove 主頁誤用會 TypeError（測試掛勾，玩家接觸唔到）、非敵彈扣血機制未建模（範圍外）。


## v4 附記（二輪挑刺 P1 修，2026-12-08）
- 二輪挑刺：P0=0、P1×2、P2×5。
- P1-2a（貼身 spawn 入帶 0.16s 短過一個 tick）→ hold 條件加距離：`enemy.c - player.c >= 3` 先 hold；敵 push 到 c≤4 貼身即唔 hold 照郁。權衡記錄：距離 ≥3 時 aim=playerRow 敵人開火仍有 1 發命中機會（1.5s hold vs fireMs1800），代價 hp1000 單發 10-16 → 值博（換 cannon/wide 對行火力），交貨時列明。
- P1-5b（A3 驗證盲區）→ probe 補 A4：(a) 強威脅彈在窗必中斷 hold＋hp 無損；(b) 貼身距離規則必郁。
- P2×5 記錄不修：跨戰鬥 holdTicks 殘留（新局天然同行最多白企 1s）、playerAI 冇 gameOver guard（既有行為，非本次引入）、hold 1.5s=CHARGE_MS 週期首發食唔到滿氣、ShadowMan 隱身白燒 hold、敵人換行收益蒸發 —— 全部低危玩法權衡。


## v5 附記（三輪挑刺 P1 修，2026-12-08）
- 三輪挑刺：P0=0、P1×2、P2×4。
- P1-2（diff=3 邊際只 23ms 落 setInterval 抖動內）→ 門檻 3→4（spd1 入帶 0.705s，邊際 155ms），推導寫入註釋（P2-1 魔術數一併解）。
- P1-1（ShadowMan 隱身手裏劍 spd=1.4 未 spawn 突襲，diff=4 入帶 0.504s）→ 記錄為已知限制：moveThreat 天生見唔到未出生彈，唔 hold 都會中（tick 相位決定）＝策略等價，不設防；見咗嘅彈按實際 p.spd 計 tIn 必及時中斷（A4c 驗證）。改門檻到可防 1.4 需 diff≥5（玩家 c=0 限定），收益窄過代價，唔採納。
- P2-2（任務紙 spawn 位寫 c-0.5，實際碼 enemy.c+0.5）：本文件已更正理解，數字按 +0.5 重計（diff=4 → 0.705s 註釋入碼）。
- P2-3（vacuum 可令 player.c>3、diff 負數）：條件自然 false＝永不 hold，保守安全，不修。
- P2-4（holdTicks 跨局殘留）→ startBattle 加 `holdTicks = 0`。
- 探針補 A4c：(i) moveThreat 對 spd1.4 彈必非 Inf（數學層）(ii) 整合層必中斷 hold＋hp 無損。
