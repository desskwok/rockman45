# Brief v3：角色錨點（muzzle anchor）架構 — 玩家側視覺對位

## 目標（一句）
玩家子彈出擊點改由「立繪矩形 ＋ 每角色 muzzle 百分比」計算（唔再用格仔幾何加常數），玩家側其餘視覺同步對齊角色矩形。

## 為乜改方向（金魚審 v2 P0-1 實證）
- 舊思路（格中心 −0.62×cellH 死常數）**X 軸根本對唔上**：「槍口」實為立繪右緣 → c0-c4 今日全部差 22.3px、col5 差 46.2px（＝立繪半寬 0.579 cell）
- 格幾何追唔到角色構圖 → 一律改由 rect 算
- 主人已拍板：位置綁每隻獨立角色，將來新角色各填一個座標

## 角色配置（新檔 `prototype/src/characters.json`）
```json
{
  "player": { "img": "player_shoot.png", "muzzle": [0.895, 0.291] }
}
```
- `muzzle` = [寬%, 高%]，由圖左上角起算
- 0.895/0.291 係現圖實測（canvas 讀 alpha：最右有厚度 column x=895/896、y 中位 349/1200）
- 將來新角色由「標定工具」寫入（另一單，本單先用呢個值起步）

## 要做
1. **讀配置**：遊戲 load 時 fetch `characters.json`；**fetch 失敗要 fallback 返格幾何舊路**（唔准靜靜壞、唔准冧）。
2. **玩家子彈出擊點**（`placeProj`，`side==="p"`）：
   ```
   x = poseRect.left + poseRect.width  × muzzle[0]
   y = poseRect.top  + poseRect.height × muzzle[1]
   ```
   - ⚠️ **唔准每幀每粒讀 rect**（金魚 P1-4：read-write 交替強制 reflow 掉 fps）→ cache `poseRect`，喺 resize／restart／換角色／render 挂點更新嗰陣先 re-read（`render()` 333-338 本來就每幀設 poseRect 位置，喺嗰度順手 cache rect 一次）
   - ⚠️ **敵方彈完全唔郁**：照舊 `cellXY`——`round-06.mjs:73/91` 斷言 `.proj.enemy` 像素，改咗即紅
   - ⚠️ 由 rect 算之後冇 clamp 問題（muzzle[0]=0.895 < 1 永遠喺圖內）→ col5 虫自動消失，**唔使另寫補償**
3. **玩家側其餘視覺**（對齊**角色矩形中心**，唔係槍口）：
   | 視覺 | 改法 |
   |---|---|
   | 傷害數字 `fx()` | 簽名係 `fx(text, c, r, color)`（game.js:529）→ **dy 加第 5 位**，用 `|| 0` 兜底（金魚 P1-1：加第 4 位會令 `color \|\| "#fff"` 接到數字、顏色靜默壞）。玩家受傷 call（:1172 附近）傳 dy＝角色矩形中心Y − 格中心Y；**敵側所有 call 唔傳** |
   | 爆炸核 `spawnBreak` | 加 optional `dy=0`；**玩家死亡 call**（hurtPlayer 內 :1179）傳；敵死 call（:1156）唔傳 |
   | 斬擊 `spawnSlash` | 全 repo **只有一個 call**（:1631 玩家 widesword，冇敵方斬擊）→ 直接減 dy，唔使 side 判斷。框高唔改（減 48px 後框底會浮離最底行——接受，報告列出實際偏差） |
   | 集氣粒子／ready 核環 `fxChargeEmit`(:946)、`fxChargeShowReady`(:961-966) | 由格中心 Y 改角色矩形中心 Y（金魚 P1-3：兩份 brief 都冇認領，**歸本單**——charge_unify 只刪 chg-ring，呢兩個新效果保留但要跟位） |
   | `spawnRing` | **唔准改**（金魚 P2：佢 X 其實偏右半格，但唔屬本單，記錄低） |
   | `spawnSpark` | **唔改**——只喺 `hurtEnemy` 出現（敵方命中） |
4. **cellH／rect 來源紀律**：需要格高用 layout `cellSize()`（clientW/6），**唔准用 3D 投影後嘅 rect 高**（每行投影高不同，會變逐行不同 dy）。

## 次序（金魚 P1-7）
**本單先做**（純加參數、加配置，刪嘢少）→ `charge_unify` 後做。本單不准刪任何檔內符號（`fx`／`spawnBreak`／`spawnSlash`／`spawnChargeBolt`／`#chg-ring` 一律留俾下一單）。

## 唔做咩
- 唔改 `cellXY`／`buildCellXYCache`／命中判定／傷害／`state()`／任何測試斷言值
- 唔改敵側任何嘢（彈、數字、爆炸、火花）
- 唔改立繪大小／掛點（方案 A 已否決）
- 唔掂 `ego/` 任何檔、唔掂 `spawnChargeBolt`／`#chg-ring`／`.cell.charge`（charge_unify 單）

## 成功點驗（交貨必附實際數字）
1. **量度 script 先 commit**（金魚 P0-2：冇 script 個驗收係空嘅）：`ego/_muzzle_probe.mjs` — 量「玩家彈 rect 中心 vs `poseRect+muzzle%`」，輸出改前/改後對比
   - 改前基線：c0 ≈ 22.3px、c5 ≈ 46.2px；改後 **全部 ≤5px**
2. `ego/run4.py` → **72/72 FAIL=[]**，特別 round-06（敵彈像素）必須同改前一致（逐幀對比一次）
3. 玩家受傷數字／玩家死亡爆炸核：同 elapsed（spawn 後 rAF+100ms±16ms、同 `_fxStack.n===1`、取 3 次中位數）量 rect，Y 較改前升 ≈角色矩形修正量（金魚 P1-5：`fx()` 自帶 48px 上飄動畫，唔鎖 elapsed 會量出 0 或 96）
4. 爆炸核量 **`.fxp-core`** rect 中心（金魚 P1-6：粒子有隨機 vy，量粒子會誤差幾十 px）
5. fps：`ego/_fps_*` 前後對比跌幅 ≤2%（金魚 P1-4 reflow 風險）
6. build 兩步 `[build] gate=OK` 且 build/index/server three_way sha 一致
7. 編碼：game.js **無 BOM、全 CRLF、bareLF=0**；Python 改檔顯式 `newline=""`（否則整檔改寫行尾）

## 附註
- 實測參考（1200×900）：格中心 r1 Y=213.22、槍口 Y=165.27、Δ=−47.94；390×844 Δ=−36.55
- 金魚 v2 其餘 P1 已吸收：P1-2（spawnSlash 假任務 → 已查證只有一個 call）、P1-8（fx dy 邊界 → **只傳傷害數字類**，狀態字「種子 -15」等一律唔傳，避免兩級高度）
