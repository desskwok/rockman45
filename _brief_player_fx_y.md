# Brief v2：玩家側特效 Y 校正 ＋ col5 出擊點 clamp 虫

## 目標（一句）
玩家側所有「跟格仔中心對位」嘅視覺整體升上槍口水平線（−0.62×格高），並修埋最右欄子彈被 clamp 走 X 偏移嘅虫。

## 背景（量度實證，2026-12-08）
- 角色立繪：腳貼格底、高 1.55×格高、`translate(-50%,-100%)`（style.css:897-903；掛點 game.js:333-338）
- 子彈出擊 Y＝格中心（`cellXY` game.js:495-516 `y = ri*cellH + cellH/2`；落點 `placeProj` 517-521）
- **恆定偏移 Δ = −0.624 × cellH**（實測 −47.94px @cellH 76.8；c0/c3/c5 × r0/r1/r2 × 兩個視口全部一致）
- col5 虫：`spawnProj` 傳 `c: player.c + 0.3`（game.js:1597）→ 5.3 被 `cellXY` clamp 返 5 → 最右欄玩家彈由角色中心出，比槍口後 46px（0.573 cellW）
- 命中判定 `stepProjs`（1678-1731）**只認 row，Y 完全唔參與**；X 用 `c` 帶寬 → 改 Y/補 X 全部係純視覺

## 要做

### 1. 玩家側 Y 校正（−0.62 × 格高）
決策：**只郁玩家側，敵側一個數都唔准改**（敵人立繪係 82% 格高置中，格中心啱）。

第一步先 grep 齊每個 function 嘅 call site 同佢有冇 side 資訊，然後按下面落：

| 視覺 | 位置 | 點改 |
|---|---|---|
| 玩家子彈 | `placeProj`（517-521） | `el.top` 對 `side==="p"` 減 `0.62*cellH`（cellH 用 `cellSize().h` 同一來源，唔好另立常數） |
| 傷害數字 | `fx()`（546 附近） | `fx()` 加 optional `dy=0` 參數，**玩家受傷嗰個 call site**（`hurtPlayer` 入面 `fx("-"+dmg, ...)` 1171 附近）傳 dy；敵人受傷 call site 唔傳。若 grep 發現仲有玩家側嘅 `fx()` call（燃燒／反傷／芯片）一併傳 |
| 斬擊 | `spawnSlash`（615 附近） | 先 grep 全部 call site 邊個係打玩家／喺玩家身上；玩家側嗰啲減 0.62×cellH（加 optional dy 參數，敵側 call site 唔傳） |
| 爆炸核 | `spawnBreak`（762 附近） | 加 optional `dy=0`；**玩家死亡爆炸**（`hurtPlayer` 入面，1176-1182 嗰個 call）傳 dy；敵人死亡嗰個 call（1155 附近）唔傳 |
| 衝擊環 `spawnRing` | 587 附近 | 量度話佢用格底（`q.y + h/2`）＝同腳對位、**本身正常 → 唔准改** |
| 集氣環 | 已喺集氣單（charge_unify）刪緊 | **唔使改**（改咗都白改） |
| 集氣炮槍口 | `spawnChargeBolt` 994 有手動 `q.y − 0.06h` | 喺 charge_unify 單入面成個函數刪／改，**呢單唔准掂** |

### 2. col5 出擊點 clamp 虫
`placeProj` 落點 X：當 `o.c > COLS-1`（玩家彈 `5.3`），補返被 clamp 走嘅量：
```
x += (o.c − clamp(o.c, 0, COLS-1)) × cellW
```
即係「未 clamp 嘅 c 應該喺邊就補返幾多格」。**只對玩家側做**（敵方彈 `c` 唔會 >COLS-1，加咗亦無效，但為免誤傷仍用同一條 `side==="p"` 條件包住）。
⚠️ `cellXY` 有 cache（`buildCellXYCache` 477-493 用格 rect）——**唔准改 cellXY 本身**（`round-06.mjs:73/91` 斷言 `.proj.enemy` 像素），補償寫喺 `placeProj` 內。

## 唔做咩
- 唔改 `cellXY`／`buildCellXYCache`／命中判定／傷害／`state()`／任何測試斷言值
- 唔改敵側任何視覺位置
- 唔改角色立繪大小／掛點（主人要大圖，方案 A 已否決）
- 唔掂 `spawnChargeBolt`、`#chg-ring`、`.cell.charge`（屬 charge_unify 單）
- 唔掂 `ego/` 任何檔

## 成功點驗（交貨必附實際數字）
- `ego/run4.py` → 72/72 FAIL=[]（特別留意 round-06 像素斷言——只准敵側唔變）
- 實機量度（ego-shim `getBoundingClientRect`，複製量度方法）：
  - 玩家彈 spawn 後 50ms：`Δ(槍口Y − 彈Y)` 由 −47.94 收到 **±5px 內**
  - col5 玩家彈：`Δ(槍口X − 彈X)` 由 +46.2 收到 **±5px 內**
  - 敵方彈 `style.top` 反推 row ＝ 改前相同（逐幀對比一次）
  - 玩家受傷數字、玩家死亡爆炸核：spawn 後 100ms Y 較改前升 ~48px（量 rect 對比）
- build 兩步 `gate=OK` 且 three_way sha 一致
- 編碼：game.js **無 BOM、全 CRLF、bareLF=0**

## 附註
- 量度參考值（1200×900，cellH 76.8）：格中心 Y r1 = 213.22、槍口 Y = 165.27、Δ = −47.94；390×844（cellH 59）Δ = −36.55
- 兩個常數都要喺報告列出實際取值同來源（`cellSize().h × 0.62`）
