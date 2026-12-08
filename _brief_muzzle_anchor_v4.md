# Brief v4：角色錨點（muzzle anchor）架構 — 已吸收金魚 v3 全部 P0/P1

## 目標（一句）
玩家子彈出擊點改由「立繪矩形 ＋ 每角色 muzzle 百分比」一次性算偏移，玩家側其餘視覺對齊角色矩形。

## ⚠️ v3 被判死嘅 4 個 P0（已全部修正入本版，唔好再踩）

### P0-1 冻彈（最致命）：`placeProj` 係**每幀彈道更新器**，唔係出擊點
- `stepProjs` 每幀對**所有**彈 call `placeProj`（`game.js:1681-1689`）
- ❌ v3 寫法（每幀直接用 poseRect 寫 x）＝ 玩家每粒彈每幀拉返槍口同一個 x，**永遠飛唔出**；而且 round-06/09/10 **冇任何測試讀玩家彈 x**，72/72 照過
- ✅ **正確做法：偏移只喺 spawn 時算一次、存喺彈身**：
  ```js
  // spawnProj（僅 side==="p" 且 muzzleReady）
  var q0 = cellXY(o.c, o.r);
  o.ax = muzzleX_gw - q0.x;   // muzzleX_gw = 槍口喺 #grid-wrap 相對座標
  o.ay = muzzleY_gw - q0.y;
  // placeProj（每幀，維持彈道）
  el.style.left = (q.x + (o.ax || 0)) + "px";
  el.style.top  = (q.y + (o.ay || 0)) + "px";
  ```
- 敵彈冇 `ax/ay` → `|| 0` → **完全行舊路**（round-06 安全）
- 弹飛行時帶住固定偏移＝槍口水平線直飛，合理
- **五種玩家彈一齊受惠**（bomb/spread/homing/cannon/wide 全部 `side:"p"`，1627/1639/1642/1647）——**係預期**，要喺報告寫明；bomb 判定用 `p.c`，視覺 x 同判定中心脫鈎約 0.28 cell（**屬已知、唔係 bug**）

### P0-2 座標系：`poseRect` 係 viewport 座標，`.proj` 係 `#grid-wrap` 相對
- `.proj` append 落 `#grid-wrap`（466-469），`left/top` 相對 gw；`getBoundingClientRect()` 係 viewport
- 慣例見 `buildCellXYCache` `game.js:489`：`cr.left - gRect.left`
- ✅ cache 時**一律減 gwRect**，存「gw 相對」值；唔係全部玩家彈會偏移 gw.left（桌面約 360px）

### P0-3 `muzzle[0]` 數值錯：應係 **0.9989**，唔係 0.895
- v3 寫 0.895 係 **895/1000 筆誤**；實情 PNG 寬 896，最右實心 column ＝ **895/896 = 0.9989**（槍口＝立繪右緣）
- 算術驗證：槍口 ＝ 中心 +0.5787 cell（立繪半寬）→ 舊彈起點 +0.3 cell → 差 **0.279 cell = 22.3px** ✓ 同金魚 v2 實測一致；col5 被 clamp 到 0 → 0.578 cell = **46.2px** ✓
- 用 0.895 會差 9.7px（cell 80）／5.8px（cell 48）→ **±5px 驗收必掛**
- ✅ **`muzzle = [0.9989, 0.2908]`**（0.2908 = 349/1200，y 中位）
- 附帶：`max-width:40%`（style.css:899）現有窄屏唔會截（390×40%=156 > 74px）——**加一個寬高比警報**：若 `poseRect.width/height` 偏離 `896/1200×1.55` 超 5% → `console.warn`（防將來角色圖比例唔同／被 40% 壓縮）

### P0-4 驗收循環論證：唔可以用「彈 rect vs 同一條公式」
- ❌ v3 item 1 兩邊用同一條公式 → 恒等 0px，量唔到任何錯
- ✅ **ground truth ＝ 獨立基準**：`ego/_muzzle_probe.mjs` 對 **PNG alpha 最右實心 column**（讀 player_shoot.png，x=895/896×rect 寬）量，**改前改後跑同一支探針**
  - 改前基線：c0 ≈ 22.3px、c5 ≈ 46.2px（欠 22~46px）
  - 改後目標：**全部 ≤5px**

## 角色配置
- **muzzle 內嵌 JS 常量**（`game.js` 內，值 `muzzle:[0.9989, 0.2908]`）——**P1-4：`file://` 雙擊開單檔 build 時 fetch 會被 CORS 擋**，內嵌常量先保證「主人本機開就見到改好」
- `prototype/src/characters.json` 同步存一份（值一樣）→ 將來標定工具寫入、讀到就覆寫常量
- ⚠️ **fetch 路徑係 `src/characters.json`**（P1-3：server root ＝ `prototype/`，寫 `characters.json` 會 **404 → 永遠 fallback → 功能靜默消失**）
- fetch 失敗／未返 → 用內嵌常量（**唔係 fallback 舊路**——舊路已經唔啱）；json 返嚟先覆寫
- build.py 只 byte-join `src/` parts 入 index.html，**唔會 copy json**（P1-5）→ 內嵌常量就係 build 產物嘅正式來源，json 只服務標定工具；**報告要寫明呢個部署事實**

## 要做
1. **讀配置**：內嵌常量起步，json 併行覆寫（見上）
2. **玩家子彈出擊**：按 P0-1／P0-2 嘅 ax/ay 寫法；**只改 `side==="p"`**
   - `spawnProj` 加 4 行（算 ax/ay）；`placeProj` 改 2 行（加 `o.ax||0`）
   - ⚠️ **P1-1 cache 掛點寫死**：poseRect **只喺** `render` 331 分支（`lastPoseIdx !== pIdx` 轉格）／resize（`buildCellXYCache` 已將 `lastPoseIdx=-1`，493）／`<img>` `load` 事件 —— **唔准每幀讀**（331-338 本來只轉格先行；每幀讀就係 read-write 交替 reflow）
   - ⚠️ **P1-2 0 寬競態**：`width:auto`（style.css:899）src 未 decode 前 width=0；`setPlayerPose` 每次射擊改 src（448-457）→ **`width===0` 時唔 cache、保留舊值**，並喺 img `load` 事件補讀一次；`poseRectCache` 初值 null → 未就緒時 `muzzleReady=false` 行舊路（唔 TypeError）
3. **玩家側其餘視覺**（對齊**角色矩形中心 Y**，唔係槍口）：
   | 視覺 | 改法 |
   |---|---|
   | 傷害數字 `fx()` | 簽名 `fx(text, c, r, color)`（529）→ **dy 加第 5 位**，`\|\| 0` 兜底。**白名单（P1-7 寫死）**：`:1172` 玩家受傷 **傳**、`:1624` 回血 `+50` **傳**（係數字類）、`:1150` 敵側 **唔傳**、狀態字（「種子 -15」「風 -8」「推!」「隱身」「MISS」等）**一律唔傳**（避免兩級高度） |
   | 爆炸核 `spawnBreak` | 加 optional `dy=0`；玩家死亡 call（`:1179`）傳；敵死（`:1156`）唔傳 |
   | 斬擊 `spawnSlash` | 全 repo 只一個 call（`:1631` 玩家 widesword）→ 直接減 dy；框高唔改（框底會浮離最底行，**接受、報告列出實際偏差**） |
   | 集氣粒子／ready 核環 `fxChargeEmit`(`:946`)、`fxChargeShowReady`(`:961-966`) | 由格中心 Y 改角色矩形中心 Y（charge_unify 唔認領呢兩個嘅 Y） |
   | **回血 `spawnHeal`（P1-6 捉到漏）** | `render:376` 每次回血 call、定義 `1021-1043` 用 `cellXY` cy → **同樣改角色矩形中心 Y**，唔係就同其他玩家視覺兩級高 |
   | `spawnRing` | **唔准改**（X 其實偏右半格，屬另一單，記錄低） |
   | `spawnSpark` | **唔改**——只喺 `hurtEnemy` 出現 |
4. **cellH 來源**：需要格高用 `cellSize()`（`game.js:254-257`，＝`grid.clientHeight/3`）。（v4 更正：v3「3D 投影 rect 高」一句同現碼無關，`cellXY` 用 2D 格 rect——**刪咗嗰句，唔好令實裝者搵鬼**）

## 次序
**本單先行**，`charge_unify` 後行（佢已改用字串錨點、唔信行號）。**本單不准刪任何檔內符號**（`spawnChargeBolt`／`#chg-ring`／`chgPulse`／`fx` 签名一律留俾下一單）。

## 唔做咩
- 唔改 `cellXY`／`buildCellXYCache`／命中判定／傷害／`state()`／任何測試斷言值
- 唔改敵側任何嘢（彈、數字、爆炸、火花）
- 唔改立繪大小／掛點
- 唔掂 `ego/` 檔（**新探針 `_muzzle_probe.mjs` 例外——係要新建嘅**）、唔掂 charge_unify 範圍

## 成功點驗（交貨必附實際數字）
1. **`ego/_muzzle_probe.mjs` 先 commit**：ground truth ＝ PNG alpha 右緣（獨立基準，**唔係同公式互比**）；改前基線 c0 22.3／c5 46.2 → **改後玩家全欄 ≤5px**（逐欄 c0-c5 貼出）
2. **玩家彈真的會飛**（P0-1 專項）：實機/探針記錄 spawn 後 3 幀嘅 x —— **必須逐幀遞增**（唔係釘死喺槍口）；同時列 bomb/spread/cannon 各一發嘅首幀 x
3. `ego/run4.py` → **72/72 FAIL=[]**；round-06 前後一致（**但金魚 P2：round-06 只讀敵彈，係 no-regression，唔係玩家彈驗證**——玩家彈驗證靠 item 1/2）
4. 玩家受傷數字／玩家死亡爆炸核 Y：**只打一次傷害**（唔疊 `_fxStack`——佢係閉包局部，**外部讀唔到 `n===1`，P2 更正**），elapsed 鎖 spawn 後 rAF+100ms±16ms，取 3 次中位數，對比改前（改前數字由探針先量一次入檔）
5. 爆炸核量 **`.fxp-core`** rect 中心（唔好量粒子——隨機 vy 會誤差幾十 px）
6. **fps 跌幅 ≤8%**（P1-8 更正：60fps 嘅 2% ＝ 1.2 幀，低過 `_fps_pair` 噪聲，2% 根本量唔到）
7. build 兩步 `gate=OK`、three_way sha 一致
8. 編碼：game.js **無 BOM、全 CRLF、bareLF=0**；Python 改檔顯式 `newline=""`
9. **附「改後新行號對照表」**（P1-10：charge_unify 要用）

## 附註
- 實測參考（1200×900、cell 80）：格中心 r1 Y=213.22、立繪 top=129.22（＝格底−124）、槍口 Y＝129.22+124×0.2908＝**165.27**、Δ＝**−47.94**（複算一致，實測值）
- 390×844 Δ＝−36.55（cell 59）
- 槍口 X ＝ 中心 +0.5787 cell ＝ 格右緣外 **6.3px**（c0-c4 已出格）→ **P2：成品截圖確認唔難看**（彈會視覺壓住右邊格線，屬預期）
