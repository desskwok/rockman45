# brief v2: rockman45 玩家死亡爆炸（FX「C 兩樣都要」補完）— 已過金魚審

1. 目標：玩家 HP<=0 死亡嗰下播大爆炸，補齊主人揀嘅「C」——敵人側 A 命中火花（`spawnSpark` :1154）同 B 死亡爆炸（`spawnBreak` :1155）已由 fxpack 實裝，淨欠玩家側。
2. 位置：`hurtPlayer`（game.js:1160）入面，`hp<=0` 時喺 `checkEnd()`（:1176）**之前** fire-and-forget 播 FX。注意：`hurtPlayer` 內並冇 call `endGame`，`endGame` 由 `checkEnd`（:1283-1286）call——唔好寫「喺 endGame 之前」。
3. 【金魚查證成立】玩家死**只有 `hurtPlayer` 一個入口**：全檔 `player.hp` 只有 :1170 一個減血位；`:3762 setPlayerHp` 有 `Math.max(1,...)` 永遠唔會死；`:1964 performRetreat` 係 `gameOver=null` 唔算死。→ 只改 `hurtPlayer` 就 100% 覆蓋，**唔好去改 `setPlayerHp`**。
4. 【P0】**只 call `spawnBreak(player.c, player.r)`**。`spawnBreak` 內部已 call `fxBoomCore`（:762-763），**千祈唔准再 call 一次**——雙 core／6 火環／48 粒碎屑，`FX_MAX.boom=36`（:768）會即時 retire 最舊 12 粒，爆炸反而更短更弱，而且兩個中心點計法唔同會見到分裂。
5. 【P0】加 `sfx("boom")`，但 **`sfx("phit")`（:1172）必須原樣保留**——`ego/vu-batchA-check.mjs:40-44` assert `3_phit`，寫成 if/else 一定紅。boom 係額外加，唔係替換。
6. 加 `kickShake(14)`（同敵人死 boss 級規格）。白閃／`spawnRing`／`spawnSpark`／`hitstop` **明確唔要**（敵人死先有，玩家死唔加，保持對稱但唔過量）。
7. 【P0】**爆炸必須喺 `#overlay`（z20，rgba(5,7,11,.82)）之上可見**：`.fxp` z6／`.fxp-core` z7／`.fxp-ring` z6 全部會被 82% 黑罩蓋住 → 「見到爆炸」永遠驗唔到。做法由你揀（例如玩家死嘅節點提 z-index 至 21，或掛獨立 container append 到 overlay 層），但兩個紅線：**唔准 gate／延遲 endGame**（overlay 出現時間零延遲）、**唔准改全局 `.fxp` z-index**（會影響敵人側現有效果）。
8. 爆炸條件寫 `player.hp <= 0 && enemy.hp > 0`——同幀雙方死時 `checkEnd` 係 win 優先（:1283-1286），畫面出 YOU WIN，玩家唔應該爆一輪大爆炸。
9. 【金魚查證成立】**唔准加「已爆過」flag**：`hurtPlayer` 第一行 `if (gameOver) return`（:1161）＋ `checkEnd` 同步設 `gameOver`，天然擋同幀多發致命傷疊爆。加 flag 係多餘狀態。
10. 【P0】檔案＋build 兩步（只跑一步 = 測試綠但部署檔係舊 code）：改 `prototype/src/game.js`（必要時 `src/style.css`）→ `python prototype/_rebuild.py`（更新 manifest bytes/sha＋`index.html`）→ `python prototype/build.py`（原子寫 `build/index.html`，gate=OK three_way=True）。注意 manifest 個 hash 係 **sha256** 唔係 sha1。
11. 唔做咩：唔加 canvas、唔開 `@keyframes`、唔改敵人側（`spawnSpark`/`spawnBreak`/`fxBoomCore` 原樣）、唔掂 `hurtPlayer` 開頭 shield 分支、唔加新粒子 cat、唔加 `prefers-reduced-motion` 分支（同敵人側一致，刻意唔做）、`fx("-"+dmg)` 已存在（:1171）**唔好重複加**。
12. 限制：**唔准改任何測試斷言、唔准掂 `ego/round-*.mjs`／`vu-batchA-check.mjs`／`bB-check.mjs`**；**唔准加 `__t.state()` 任何 field**（round-06 `9_isolate` :117-122 做全量 `JSON.stringify` 比對，隨時間變嘅欄位會 flaky）。若要計數 hook，放 `__t` 方法（例如 `__t.fxBoomN()`），**唔准入 `state()`**。
13. 【已接受，唔改】`fxBoomCore` 節點係 `setTimeout(remove, 520~700)` 自移除、唔入 `fxClearAll` → 輸咗即刻撳「再戰」，新局頭 ~600ms 可能見到上場殘影。接受（改嘅話會動 `FX_MAX` 行為，唔值）。
14. 驗收（全部必過）：
    ① `python run4.py` **72/72 全綠**（round-06~11）。
    ② 玩家死路徑現有 3 個測試必過：`round-10` `7_lose_keep`（killPlayer + 300ms + `gameOver==="lose"`）、`vu-batchA-check` `3_phit`（80ms 窗口）、`bB-check:84`。新 FX 必須 **80ms 內完成 append 且零 exception**（呢啲測試之後有 `__errs` 檢查，拋錯會連環紅）。
    ③ 實機：玩家死見到爆炸（overlay 之上）＋震屏＋boom 音效，lose overlay 仍然即時出。
    ④ 斷言式驗「hp>0 零爆炸」：受擊而 `hp>0` 後 100ms，死亡特效節點數 `=== 0`；死後 100ms `> 0`（560ms 內查）。節點選擇自己揀（`.fxp-core` 或你新增嘅專屬 class）。
    ⑤ grep 證明 `__t.state` 出嚟嘅欄位清單同改前一致。
    ⑥ 敵人側零改變：同參數下 `spawnSpark`/`spawnBreak` 行為一致。
15. 挑刺準備：交貨前會有獨立子 AI 只讀 diff 挑「邊一行＋乜情況出事＋點重現」，你嘅實裝要經得起呢關。
