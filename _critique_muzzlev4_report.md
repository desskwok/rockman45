# 挑刺報告：rockman45「muzzle anchor（炮口錨點）」v4 改動

- 審查日期：2026-12-08
- 對象：`prototype/src/game.js`（改動後）vs `game.js.bak-muzzlev4-20261208`（改動前）
- 附帶：`prototype/src/characters.json`、`prototype/index.html`（build 產物）、`ego/_muzzle_probe.mjs`、`ego/_muzzle_probe_crack1.json`、`_brief_muzzle_anchor_v4.md`
- 性質：**只讀挑刺，冇改任何生產檔**。所有引述行號＝改動後 `prototype/src/game.js`。

---

## 總評（先講結論）

金魚 v3 列嘅 **4 個 P0 真係修好**（逐項驗證見尾段）。核心機制（spawn 時算一次偏移存彈身、每幀只加返、座標統一減 gw rect、muzzle=0.9989、探針用 PNG alpha 做獨立 ground truth）全部對。

但係今次改動**引入咗一個視覺回歸**：**散彈（spread）多行會喺畫面上塌成一條線**（`game.js:508` 用「彈自己嗰行」計 `ay`，抵消咗行距）。而現有探針**只射 buster 單行，完全捉唔到**。另外玩家所有子彈嘅視覺高度比敵人 sprite 中心高約 48px（同排命中時子彈喺敵人頭頂飛過），brief 自己列咗呢個要做截圖確認但**未做**。

冇發現「子彈唔識飛／唔再扣血」級數嘅 gameplay P0；P0 級問題集中在**測試守門嘅靜默盲點**。

---

## P0（會壞 gameplay／測試靜靜失效）

### P0-1　「玩家彈會飛」嘅交貨證據只有 1 個成功樣本，探針靜靜可以冇證據照過
- **邊一行**：探針 `ego/_muzzle_probe.mjs` 嘅 `one()` flight 段 87–114 行**冇重試**（cols 段 47–79 有 3 次重試，flight 冇）。實測 `ego/_muzzle_probe_crack1.json` 嘅 `flight[1]` ＝ `{"err":"no proj", ...}`——即係第二次 flight 採樣失敗，只剩 `flight[0]`（c=1，xs=[481.36,492.14,503]）一個成功樣本。
- **乜情況出事**：headless 環境 `__t.fireBuster()` 撞 BUSTER_CD（700ms）／元素時序，`one()` 捉唔到新 `.proj` 就回 `{err:"no proj"}`，`out.frames.push` 照 push，最終報告照寫「玩家彈逐幀遞增」都成立（因為最低限度 1 個樣本）。若下次跑到 0 個成功樣本，**P0-1「冻彈」專項就靜靜失去所有證據，但 gate 一樣綠燈**。呢個正是 brief 最驚嗰種「測試靜靜失效」。
- **點重現**：`node --import ./ego-shim.mjs _muzzle_probe.mjs crack2` 連跑幾次，睇 `flight` 陣列——會間中得 1 個樣本甚至 0 個。修法：`one()` 學 cols 段加 3 次重試，或者 `flight` 空／error 時直接 `process.exit(1)`。

### P0-2　玩家彈完全唔喺 round-06/09/10 覆蓋範圍，探針又只測 buster 單行 → 散彈回歸「測試靜靜過」
- **邊一行**：`game.js:1698`（spread 多行 spawn）＋ `game.js:508`（ay 用彈自己嗰行計）。round-06/09/10 只讀敵彈 x（brief 80 行自己承認），玩家側唯一守門係探針，而探針 84–114 行**只 `fireBuster`**，冇 spread／homing／多行樣本。
- **乜情況出事**：見 P1-1（散彈塌線）——呢個係**今次改動引入嘅真回歸**，但所有現有測試（72/72）同探針都會照綠燈，因為冇任何一條路徑去讀「多行玩家彈嘅視覺 Y」。即「敵彈零影響」成立，但**唔代表玩家側冇壞**。
- **點重現**：入戰，player 喺中間行（r=1），揀 `spread` 晶片開火——3 粒彈喺 3 個邏輯行，但畫面 3 粒疊喺同一條水平線（見 P1-1）。round-06／探針都唔會報。

---

## P1（視覺錯位／邊界條件）

### P1-1　散彈（spread）多行會喺畫面塌成一條線（本改動引入嘅回歸）
- **邊一行**：`game.js:506-508`
  ```js
  if (o.side === "p" && muzzleReady && player) {
    var _m = poseAnchor();
    if (_m) { var _q0 = cellXY(o.c, o.r); o.ax = _m.mx - _q0.x; o.ay = _m.my - _q0.y; }
  }
  ```
  `o.ay = _m.my − cellXY(o.c, o.r).y`：`_q0` 用**呢粒彈自己嗰行**嘅格中心。placeProj（`game.js:577`）每幀 `top = q.y + o.ay`，而 `q.y = cellXY(o.c,o.r).y`——`o.ay` 啱啱抵消返自己行嘅中心。
- **乜情況出事**：對同一行（玩家自己行）冇事，彈固定喺 muzzle Y。但 spread 一次喺 `spreadRows(player.r)`＝`[pr-1, pr, pr+1]`（`game.js:1696`）開 3 粒，3 粒 r 唔同 → 每粒各自得到 `ay = muzzleY − 該行中心`，於是 3 粒嘅視覺 `top` 全部等於 `muzzleY`——**3 個行塌成一條線**，但邏輯照樣打 3 行、扣 3 次血。玩家會以為淨係射咗 1 粒。
- **根因**：`ay` 應該用**玩家所在行**做基準（`cellXY(player.c, player.r).y`），唔係彈自己嗰行，先會保留行與行之間嘅位移。
- **點重現**：入戰，player r=1，用 `spread` 晶片（`def.kind==="spread"`）→ 目測 3 粒彈重疊；用 devtools 睇 3 個 `.proj.spread` 嘅 `style.top` 完全一樣。改前（bak）3 粒係 3 條唔同高度。

### P1-2　玩家子彈視覺高度比敵人 sprite 中心高約 48px：同排命中時子彈喺敵人頭頂飛過（未做截圖確認）
- **邊一行**：`game.js:508`（`o.ay = _m.my − 行中心`）→ `game.js:577`（每幀加返）。實測 `_muzzle_probe_crack1.json`：`projY=77.25`，同排 `cellCy=125.22` → Δ＝**−47.97px**。muzzle 取 `0.2908`（立繪上段）令子彈飛喺立繪胸/肩高。
- **乜情況出事**：敵人 `.navi` sprite 係 `height:82%` 置中於格（中心≈格中心 125.22，機體約 92–158px），玩家立繪 124px 高、中心喺 103。子彈飛喺 77px＝**高過敵人機體頂（≈92px）約 15px**。即同排命中時，子彈視覺喺敵人頭頂掠過但仍然扣血。brief 88-91 行自己都寫「P2：成品截圖確認唔難看」——**但交貨係咪有做截圖？冇見到**。呢個係「要唔要接受」嘅產品判斷，唔係純技術 bug，但**未驗證就當完成**。
- **點重現**：1200×900，player 同 enemy 放同一行，開 buster，睇子彈水平線 vs 敵人機體——子彈走喺敵人上半身以上。對照改前：舊 `placeProj` 用 `q.y`＝格中心，子彈啱啱穿過敵人機體中心。

### P1-3　回血腳光環（spawnHeal）用「中心 dy」→ 浮高約 22px，離開腳部
- **邊一行**：`game.js:1084`（`cy = q.y + playerFxDY()`）＋ `game.js:1086`（`glow.style.top = cy + s.h*0.32`）。
- **乜情況出事**：`playerFxDY()` 係「立繪矩形中心 Y − 格中心 Y」≈ −22px。腳光環本意貼玩家腳部（立繪底 ≈165px），但減咗中心 dy 後 `top = 103.2 + 0.32×cellH ≈ 128.6`，由「腳位 150→」浮到「格中心附近」。**腳光環應該跟立繪底（腳），唔係中心**——brief P1-6 一刀切叫佢跟中心 Y，語意上錯位。
- **點重現**：入戰回血（食 recover 或自然回血觸發 `render:378 spawnHeal`），睇腳下綠色光環——而家浮喺身體中段，唔貼腳。

### P1-4　移動同開火喺同一 tick：子彈由「上一格」槍口出
- **邊一行**：`game.js:508` 用 `poseRectCache`（上次轉格時 capture）＋ `game.js:331-341`（只喺 `lastPoseIdx !== pIdx` 先更新 cache）。
- **乜情況出事**：玩家啱好喺「移動事件」同「開火」之間、render 未跑嗰刻開火，`poseRectCache` 仍然係**上一格**嘅立繪矩形 → `ax` 用舊槍口 → 子彈由上一格右緣彈出（偏差≈1 格寬）。命中判定照用邏輯 `p.c` 唔受影響，純視覺，但邊界 tick 會見到子彈「跳格」彈出。
- **點重現**：高頻連撳移動＋射擊（touchbar/鍵盤同時），捕捉某發彈 spawn 位置比預期偏一格。偶發。

### P1-5　玩家／敵人傷害數字同屏兩個高度（22px 差）
- **邊一行**：`game.js:1231`（玩家受傷 `fx(..., playerFxDY())`）vs `game.js:1209`（敵人受傷冇 dy）。
- **乜情況出事**：玩家數字對齊立繪中心（103），敵人數字對齊格中心（125），同屏相差 22px。brief 明列「敵側唔傳」係設計取捨，但玩家見到「扣自己血」同「扣敵人血」數字喺兩個水平線，觀感唔一致。屬已知取捨，記錄低。

---

## P2（風格／維護／驗證清晰度）

1. **探針 dmg metric 誤導**（`_muzzle_probe.mjs:131-136`）：量 `.fx` 嘅 `rectCy` 會受 WAAPI `translateY` 動畫漂移——crack1 三次量到 86.02／89.49／79.55，全部遠離 `poseCy=103.2`。其實 `styleTop=103.203 == poseCy=103.203` 完全正確。**驗收應以 `styleTop` 為準，唔好睇 `rectCy`**，否則下次有人照 `rectCy` 對比會誤報「差 17px」。
2. **寬高比警報抓唔到「被壓窄」**（`game.js:490-491`）：`expect=896/1200` 寫死。`width:auto` + `max-width:40%` 會保持 aspect（height auto），所以 ratio 唔變→**永遠唔會 warn**；但 aspect 保持其實唔影響 muzzle 百分比，故呢條 alarm 實質係「防換角色圖」多過「防壓縮」。換角色（唔同 canvas 尺寸）會誤報，報告要寫清楚。`muzzleWarned` 只 warn 一次亦 OK。
3. **`posePlaced`／`muzzleReady` 唔會 reset**（`game.js:469`、532）：`buildCellXYCache` 只 reset `poseRectCache=null`，靠 `poseAnchor()` 返 null 兜底。邏輯繞，可讀性差；若日後有人喺 `poseAnchor()` 加 fallback 就會靜靜用舊值。
4. **`playerFxDY()` 喺 `spawnHeal(c,r)` 內忽略傳入 `c,r`**（`game.js:1084` 用 `playerFxDY()`→內部讀 `player.c/player.r`）：目前唯一 caller 傳嘅就係 player 座標，冇事；但簽名有 `c,r` 卻唔用，屬隱性耦合，將來重用會出事。
5. **characters.json 部署事實**：`build.py` 只 byte-join `src/` parts，**唔 copy json**（已核實 `build/index.html` 冇 characters.json）。若部署只 serve `build/`，`fetch("src/characters.json")` → 404 → catch → 用內嵌常量（同值，暫無害）。但**標定工具寫入 json 後，部署產物唔會跟**——報告已應 brief 要求寫明（`game.js:465-466` 註釋有寫）。
6. **每 pose 切換都強制 reflow**：`setPlayerPose` 每次射擊改 `src`（idle↔shoot↔hit，`game.js:456`）→ `<img>` load 觸發 `cachePoseRect()`（`game.js:497`）→ `getBoundingClientRect()` 同步 layout。rapid fire 下每秒多次強制 reflow，屬 brief item 6「fps ≤8%」風險點，建議實測確認。
7. **`characters.json` 冇 .bak、行尾 LF**（`game.js` 已核實無 BOM／全 CRLF／bareLF=0，符合 brief item 8；json 係 LF／CRLF=0）。若標定工具寫入會唔會破壞格式，未驗。
8. **「射擊」／「集氣!」text fx 位置**（`game.js:1657-1658`，`player.c+0.7`、冇 dy）：狀態字白名單唔傳 dy 係設計，但呢兩個字用 cell 中心 Y（比立繪中心低 22px）＋水平偏右 0.7 格，觀感同立繪兩級。記錄低。
9. **註釋同實作輕微不一致**：`spawnHeal` 用中心 dy，但註釋寫「同其他玩家視覺一致」；而 `spawnRing` 明確唔改（X 偏右半格保留，`game.js:641` 起）——屬 brief 決定，但同一檔內「玩家視覺」標準唔統一，維護時易混淆。

---

## 逐項回答你點名嘅 5 個關注點

**① 每幀 vs spawn 一次嘅混淆有冇漏**
- 主線冇漏：`placeProj`（574-578）每幀只 `q + (o.ax||0)`，偏移喺 `spawnProj`（506-508）算一次存彈身，凍彈 bug（v3 P0-1）已修，實測 flight xs 逐幀遞增 ✓。
- **但有一個 spawn 時嘅漏**：`o.ay` 用「彈自己嗰行」計（`game.js:508`），令 spread 多行塌線（P1-1）。呢個唔係「每幀重算」問題，係「spawn 用錯基準行」問題。

**② 座標系（viewport vs #grid-wrap）有冇混用**
- 冇。`cachePoseRect`（`game.js:486`）一律 `ir.left/ top − gr.left/ top` 存 gw 相對；`poseAnchor` 用 gw 相對；`placeProj` 亦係 gw 相對。實測 `dx≈−0.12px`（crack1 全 6 欄），符 ≤5px 目標 ✓。
- 附註：shake 時 grid-wrap transform 會連 img 一齊移，但 `ir − gr` 兩邊同移，shake 自動抵消，唔會污染 cache ✓。

**③ 敵彈路徑係咪真係零影響**
- 係。所有敵彈 `side:"e"`（`game.js:1330/1332/1632/1640/3699` 等）唔入 `if(o.side==="p")`（506）；`placeProj` 對冇 `o.ax/o.ay` 嘅敵彈行 `||0`＝舊路徑，數值上完全等同改前 ✓。

**④ 測試覆蓋盲點（邊啲路徑冇測試讀 x）**
- round-06/09/10 只讀**敵彈** x（no-regression，唔係玩家驗證）。
- 探針只 `fireBuster` **單行** → spread／homing／多行玩家彈嘅 Y **完全冇覆蓋**（P0-2／P1-1）。
- 探針 `flight` sample 唔穩定、冇重試（P0-1）。
- 探針只量 spawn 位置同 3 幀 x，**冇斷言「偏移後子彈照樣打中敵人扣血」**（hitbox 同視覺脫鈎嘅影響冇驗收）。characters.json fetch 路徑亦冇測試（錯路徑會靜靜 fallback 同值常量，測唔出）。

**⑤ 金魚 v3 列過嘅 4 個 P0 係咪真係修正咗**
| v3 P0 | 狀態 | 證據 |
|---|---|---|
| P0-1 冻彈（每幀重設 x） | ✅ 修好 | `game.js:506-508` spawn 算一次；`574-578` 每幀只加；crack1 flight xs=[481.36,492.14,503] 逐幀遞增 |
| P0-2 座標系（viewport vs gw） | ✅ 修好 | `game.js:486` 減 gw rect；6 欄 dx 全部 ≈−0.12px |
| P0-3 muzzle[0]=0.9989（非 0.895） | ✅ 修好 | `game.js:467` `MUZZLE_DEF={player:[0.9989,0.2908]}`；json 同值 |
| P0-4 循環論證 | ✅ 修好 | `_muzzle_probe.mjs:20-42` ground truth＝PNG alpha `lastCol=895`（唔靠 0.9989 常量）；tx 用 `(lastCol+1)/W·pose.w` 獨立映射 |

---

## 建議（按優先次序，僅供實裝者參考，本審查不改檔）

1. **P1-1 散彈塌線**：`game.js:508` 將 `o.ay` 改用玩家行做基準——`o.ay = _m.my − cellXY(player.c, player.r).y`（`o.ax` 維持用彈自己 c，因為水平要靠彈自身起點計）。
2. **P0-1/P0-2 測試守門**：探針 flight 加 3 次重試＋空樣本 `exit(1)`；補一個 spread（多行）樣本讀 3 粒 `.proj` 嘅 `style.top` 必須唔同。
3. **P1-2 垂直高度**：做 brief 已列但未做嘅成品截圖，確認子彈飛喺敵人頭頂係咪可接受；唔接受就調整 `MUZZLE[1]`（0.2908）或用敵人 sprite 中心做對齊參考。
4. **P1-3 腳光環**：`spawnHeal` 腳光環個別用立繪底（`poseRectCache.y + h`）而唔係中心 dy。
5. **P2 探針 metric**：dmg／death 驗收改用 `styleTop`，唔好睇 `rectCy`。
